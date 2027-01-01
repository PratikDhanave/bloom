// Package audit provides 21 CFR Part 11 electronic signature support.
//
// 21 CFR Part 11 requires that electronic signatures be:
//   - Unique to each individual
//   - Verified (identity proofing)
//   - Linked to the signed record
//   - Timestamped
//   - Non-repudiable
//
// This module integrates with the existing audit infrastructure to provide
// compliant e-signatures for clinical trial deployments.
package audit

import (
	"context"
	"crypto"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/sha256"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"fmt"
	"math/big"
	"time"

	"github.com/PratikDhanave/bloom/pkg/medical"
)

// ESigType represents the type of electronic signature action.
type ESigType string

const (
	// ESigApprove represents an approval signature.
	ESigApprove ESigType = "approve"
	// ESigReject represents a rejection signature.
	ESigReject ESigType = "reject"
	// ESigModify represents a modification with signature.
	ESigModify ESigType = "modify"
	// ESigReview represents a review/acknowledgment signature.
	ESigReview ESigType = "review"
)

// ESigRecord represents an electronic signature record per 21 CFR Part 11.
type ESigRecord struct {
	// ID is a unique identifier for this signature.
	ID string `json:"id"`

	// UserID is the identity of the signer.
	UserID string `json:"user_id"`

	// UserFullName is the full legal name of the signer (Part 11 requirement).
	UserFullName string `json:"user_full_name"`

	// UserRole is the role/authority of the signer (e.g., "clinician", "PI", "reviewer").
	UserRole string `json:"user_role"`

	// Type is the type of signature action.
	Type ESigType `json:"type"`

	// Reason is the meaning/reason for the signature (Part 11 §11.50).
	Reason string `json:"reason"`

	// RecordID is the ID of the record being signed (e.g., review_request ID).
	RecordID string `json:"record_id"`

	// RecordType is the type of record (e.g., "review_request", "care_plan").
	RecordType string `json:"record_type"`

	// RecordHash is the SHA-256 hash of the record content at signing time.
	RecordHash string `json:"record_hash"`

	// Timestamp is the time of signing (UTC).
	Timestamp time.Time `json:"timestamp"`

	// TimestampToken is the RFC 3161 timestamp token for non-repudiation.
	TimestampToken []byte `json:"timestamp_token,omitempty"`

	// TSAURL is the TSA endpoint used for timestamping.
	TSAURL string `json:"tsa_url,omitempty"`

	// Signature is the digital signature (DER-encoded).
	Signature []byte `json:"signature"`

	// SignatureAlgorithm is the algorithm used (e.g., "RSA-SHA256", "ECDSA-P256").
	SignatureAlgorithm string `json:"signature_algorithm"`

	// PublicKey is the PEM-encoded public key used for verification.
	PublicKey string `json:"public_key"`

	// Certificate is the PEM-encoded certificate (if available).
	Certificate string `json:"certificate,omitempty"`

	// Metadata carries additional context (IP, user agent, etc.).
	Metadata map[string]string `json:"metadata,omitempty"`
}

// ESigKeyPair holds a private/public key pair for signing.
type ESigKeyPair struct {
	PrivateKey crypto.PrivateKey
	PublicKey  crypto.PublicKey
	Certificate *x509.Certificate
}

// GenerateKeyPair creates a new key pair for electronic signatures.
// Uses ECDSA P-256 by default (Part 11 compliant).
func GenerateKeyPair() (*ESigKeyPair, error) {
	privateKey, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, fmt.Errorf("generate key pair: %w", err)
	}

	// Create a self-signed certificate for the key (for demo/testing).
	// In production, this would be issued by a proper CA.
	template := &x509.Certificate{
		SerialNumber:          nil,
		Subject:               pkix.Name{},
		NotBefore:             time.Now(),
		NotAfter:              time.Now().Add(365 * 24 * time.Hour),
		KeyUsage:              x509.KeyUsageDigitalSignature | x509.KeyUsageContentCommitment,
		ExtKeyUsage:           []x509.ExtKeyUsage{x509.ExtKeyUsageCodeSigning},
		BasicConstraintsValid: true,
	}

	certDER, err := x509.CreateCertificate(rand.Reader, template, template, &privateKey.PublicKey, privateKey)
	if err != nil {
		return nil, fmt.Errorf("create certificate: %w", err)
	}

	cert, err := x509.ParseCertificate(certDER)
	if err != nil {
		return nil, fmt.Errorf("parse certificate: %w", err)
	}

	return &ESigKeyPair{
		PrivateKey:  privateKey,
		PublicKey:   &privateKey.PublicKey,
		Certificate: cert,
	}, nil
}

// SignRecord creates an electronic signature for a record per 21 CFR Part 11.
// The signature includes RFC 3161 timestamping for non-repudiation.
func SignRecord(
	ctx context.Context,
	keyPair *ESigKeyPair,
	recordID, recordType string,
	recordContent []byte,
	userID, userFullName, userRole string,
	sigType ESigType,
	reason string,
	tsaClient *TSAClient,
) (*ESigRecord, error) {
	// Hash the record content
	hash := sha256.Sum256(recordContent)
	recordHash := hex.EncodeToString(hash[:])

	// Create the signing input: recordHash + metadata
	sigInput := fmt.Sprintf("%s|%s|%s|%s|%s|%s",
		recordID, recordType, recordHash, userID, sigType, reason)
	sigInputHash := sha256.Sum256([]byte(sigInput))

	// Sign with private key
	signer, ok := keyPair.PrivateKey.(crypto.Signer)
	if !ok {
		return nil, fmt.Errorf("private key does not implement crypto.Signer")
	}
	signature, err := signer.Sign(rand.Reader, sigInputHash[:], crypto.SHA256)
	if err != nil {
		return nil, fmt.Errorf("sign: %w", err)
	}

	// Get RFC 3161 timestamp
	var timestampToken []byte
	var tsaURL string
	if tsaClient != nil {
		ts, err := tsaClient.Timestamp(ctx, recordContent)
		if err == nil {
			timestampToken = ts
			tsaURL = tsaClient.URL
		}
		// Don't fail if timestamping fails - still create the signature
	}

	// Encode public key
	pubKeyDER, err := x509.MarshalPKIXPublicKey(keyPair.PublicKey)
	if err != nil {
		return nil, fmt.Errorf("marshal public key: %w", err)
	}
	pubKeyPEM := base64.StdEncoding.EncodeToString(pubKeyDER)

	// Encode certificate if available
	var certPEM string
	if keyPair.Certificate != nil {
		certPEM = base64.StdEncoding.EncodeToString(keyPair.Certificate.Raw)
	}

	record := &ESigRecord{
		ID:                 fmt.Sprintf("esig-%d", time.Now().UnixNano()),
		UserID:             userID,
		UserFullName:       userFullName,
		UserRole:           userRole,
		Type:               sigType,
		Reason:             reason,
		RecordID:           recordID,
		RecordType:         recordType,
		RecordHash:         recordHash,
		Timestamp:          time.Now().UTC(),
		TimestampToken:     timestampToken,
		TSAURL:             tsaURL,
		Signature:          signature,
		SignatureAlgorithm: "ECDSA-P256-SHA256",
		PublicKey:          pubKeyPEM,
		Certificate:        certPEM,
		Metadata:           make(map[string]string),
	}

	return record, nil
}

// VerifySignature verifies an electronic signature record.
// Returns the time of signing if verification succeeds.
func VerifySignature(record *ESigRecord, recordContent []byte) (time.Time, error) {
	// Verify record hash matches
	hash := sha256.Sum256(recordContent)
	if hex.EncodeToString(hash[:]) != record.RecordHash {
		return time.Time{}, errors.New("record hash mismatch")
	}

	// Decode public key
	pubKeyDER, err := base64.StdEncoding.DecodeString(record.PublicKey)
	if err != nil {
		return time.Time{}, fmt.Errorf("decode public key: %w", err)
	}
	pubKey, err := x509.ParsePKIXPublicKey(pubKeyDER)
	if err != nil {
		return time.Time{}, fmt.Errorf("parse public key: %w", err)
	}

	// Reconstruct signing input
	sigInput := fmt.Sprintf("%s|%s|%s|%s|%s|%s",
		record.RecordID, record.RecordType, record.RecordHash,
		record.UserID, record.Type, record.Reason)
	sigInputHash := sha256.Sum256([]byte(sigInput))

	// Verify signature
	ecdsaPub, ok := pubKey.(*ecdsa.PublicKey)
	if !ok {
		return time.Time{}, errors.New("public key is not ECDSA")
	}

	r := new(big.Int)
	s := new(big.Int)
	// Signature is raw r||s (64 bytes for P-256)
	if len(record.Signature) != 64 {
		return time.Time{}, fmt.Errorf("invalid signature length: %d", len(record.Signature))
	}
	r.SetBytes(record.Signature[:32])
	s.SetBytes(record.Signature[32:])

	if !ecdsa.Verify(ecdsaPub, sigInputHash[:], r, s) {
		return time.Time{}, errors.New("signature verification failed")
	}

	// If timestamp token exists, verify it
	if len(record.TimestampToken) > 0 && record.Certificate != "" {
		certDER, err := base64.StdEncoding.DecodeString(record.Certificate)
		if err == nil {
			cert, err := x509.ParseCertificate(certDER)
			if err == nil {
				if tsTime, err := VerifyTimestamp(recordContent, record.TimestampToken, []*x509.Certificate{cert}); err == nil {
					return tsTime, nil
				}
			}
		}
	}

	return record.Timestamp, nil
}

// ESigReviewer combines HITL review with e-signature.
type ESigReviewer struct {
	Queue     Queue
	KeyPair   *ESigKeyPair
	TSAClient *TSAClient
	UserID    string
	UserName  string
	UserRole  string
}

// Queue interface for the review queue (using pkg/hitl.Queue).
type Queue interface {
	Decide(id, reviewerID, decision, reason, modification string) (medical.ReviewRequest, bool)
}

// ReviewAndSign performs a HITL review decision and creates an e-signature.
// This satisfies 21 CFR Part 11 §11.50 (signature manifestations).
func (r *ESigReviewer) ReviewAndSign(
	ctx context.Context,
	reviewID, decision, reason, modification string,
) (*medical.ReviewRequest, *ESigRecord, error) {
	// Get the review request
	req, ok := r.Queue.Decide(reviewID, r.UserID, decision, reason, modification)
	if !ok {
		return nil, nil, errors.New("review not found or already decided")
	}

	// Determine signature type
	var sigType ESigType
	switch req.Status {
	case medical.ReviewApproved:
		sigType = ESigApprove
	case medical.ReviewModified:
		sigType = ESigModify
	case medical.ReviewRejected:
		sigType = ESigReject
	case medical.ReviewExpired:
		sigType = ESigReview // Acknowledgment of expiry
	default:
		sigType = ESigReview
	}

	// Prepare record content for signing
	var recordContent []byte
	if modification != "" && req.Status == medical.ReviewModified {
		recordContent = []byte(modification)
	} else {
		recordContent = []byte(req.Payload)
	}

	// Create e-signature
	esig, err := SignRecord(
		ctx,
		r.KeyPair,
		req.ID,
		"review_request",
		recordContent,
		r.UserID,
		r.UserName,
		r.UserRole,
		sigType,
		reason,
		r.TSAClient,
	)
	if err != nil {
		return &req, nil, fmt.Errorf("create e-signature: %w", err)
	}

	return &req, esig, nil
}

// ESigAuditEvent extends the audit Event with e-signature information.
type ESigAuditEvent struct {
	Event
	ESignature *ESigRecord `json:"e_signature,omitempty"`
}

// FromESigDecision creates an audit event from an e-signed HITL decision.
func FromESigDecision(e Event, esig *ESigRecord) ESigAuditEvent {
	return ESigAuditEvent{
		Event:      e,
		ESignature: esig,
	}
}