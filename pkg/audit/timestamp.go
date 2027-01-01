// Package audit provides RFC 3161 trusted timestamping for audit events.
//
// RFC 3161 (Time-Stamp Protocol) provides cryptographic proof that data
// existed at a particular time. The Time Stamping Authority (TSA) signs
// a hash of the data with its private key, and the resulting token can be
// verified by anyone with the TSA's public certificate.
//
// This satisfies 21 CFR Part 11 §11.10(e) "secure, computer-generated,
// time-stamped audit trails" and provides non-repudiation for clinical
// audit events.
//
// TSA endpoints:
//   - Free: http://timestamp.digicert.com (DigiCert)
//   - Free: http://tsa.starfieldtech.com (Starfield/GoDaddy)
//   - Free: http://timestamp.comodoca.com (Comodo)
//   - Commercial: GlobalSign, Sectigo, etc.
//   - Self-hosted: OpenSSL TSA, PrimeKey EJBCA, etc.
package audit

import (
	"context"
	"crypto"
	"crypto/x509"
	"crypto/x509/pkix"
	"encoding/asn1"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"
)

// RFC 3161 ASN.1 structures (simplified for the fields we need).

type timeStampReq struct {
	Version  int           `asn1:"default:1"`
	MessageImprint messageImprint
	ReqPolicy asn1.ObjectIdentifier `asn1:"optional"`
	Nonce    asn1.BitString       `asn1:"optional"`
	CertReq  bool                 `asn1:"default:true"`
	Extensions []asn1.RawValue    `asn1:"optional,tag:0"`
}

type messageImprint struct {
	HashAlgorithm pkixAlgorithmIdentifier
	HashedMessage []byte
}

type pkixAlgorithmIdentifier struct {
	Algorithm  asn1.ObjectIdentifier
	Parameters asn1.RawValue `asn1:"optional"`
}

// Use pkix.AlgorithmIdentifier instead of custom type
type algorithmIdentifier = pkix.AlgorithmIdentifier

type timeStampResp struct {
	Status PKIStatusInfo
	TimeStampToken timeStampToken `asn1:"optional"`
}

type PKIStatusInfo struct {
	Status        int
	StatusString  []string     `asn1:"optional"`
	FailInfo      asn1.BitString `asn1:"optional"`
}

type timeStampToken struct {
	Content []byte `asn1:"tag:0,explicit,optional"`
}

// OIDs
var (
	oidSHA256            = asn1.ObjectIdentifier{2, 16, 840, 1, 101, 3, 4, 2, 1} // sha256
	oidContentTypeTSR    = asn1.ObjectIdentifier{1, 2, 840, 113549, 1, 9, 16, 1, 4} // id-ct-TSTInfo
	oidSignedData        = asn1.ObjectIdentifier{1, 2, 840, 113549, 1, 7, 2} // pkcs7-signedData
)

// TSAClient handles RFC 3161 timestamp requests.
type TSAClient struct {
	// URL is the TSA endpoint (e.g., "http://timestamp.digicert.com").
	URL string
	// HTTPClient is the client used for requests. Defaults to http.DefaultClient.
	HTTPClient *http.Client
	// HashFunc is the hash algorithm to use. Defaults to crypto.SHA256.
	HashFunc crypto.Hash
}

// DefaultTSAClient returns a client with sensible defaults (DigiCert free TSA).
func DefaultTSAClient() *TSAClient {
	return &TSAClient{
		URL:        "http://timestamp.digicert.com",
		HTTPClient: &http.Client{Timeout: 10 * time.Second},
		HashFunc:   crypto.SHA256,
	}
}

// TimestampRequest creates a RFC 3161 timestamp request for the given data.
// Returns the DER-encoded request.
func (c *TSAClient) TimestampRequest(data []byte) ([]byte, error) {
	hash := c.HashFunc.New()
	hash.Write(data)
	hashed := hash.Sum(nil)

	req := timeStampReq{
		Version: 1,
		MessageImprint: messageImprint{
			HashAlgorithm: pkixAlgorithmIdentifier{
				Algorithm:  oidSHA256,
				Parameters: asn1.RawValue{Tag: 5, Class: 0, IsCompound: false, Bytes: nil}, // NULL
			},
			HashedMessage: hashed,
		},
		CertReq: true,
		Nonce:   asn1.BitString{Bytes: []byte{0x00}, BitLength: 8}, // simple nonce
	}

	return asn1.Marshal(req)
}

// Timestamp sends a timestamp request and returns the TSA's token.
// The token is the DER-encoded TimeStampToken (signed TSTInfo).
func (c *TSAClient) Timestamp(ctx context.Context, data []byte) ([]byte, error) {
	reqBytes, err := c.TimestampRequest(data)
	if err != nil {
		return nil, fmt.Errorf("timestamp request: %w", err)
	}

	httpReq, err := http.NewRequestWithContext(ctx, "POST", c.URL, strings.NewReader(base64.StdEncoding.EncodeToString(reqBytes)))
	if err != nil {
		return nil, fmt.Errorf("timestamp http request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/timestamp-query")
	httpReq.Header.Set("Accept", "application/timestamp-reply")

	client := c.HTTPClient
	if client == nil {
		client = http.DefaultClient
	}

	resp, err := client.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("timestamp http: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		body, _ := io.ReadAll(io.LimitReader(resp.Body, 512))
		return nil, fmt.Errorf("timestamp TSA returned %d: %s", resp.StatusCode, body)
	}

	respBytes, err := io.ReadAll(resp.Body)
	if err != nil {
		return nil, fmt.Errorf("timestamp read response: %w", err)
	}

	// Response is base64-encoded DER
	derBytes, err := base64.StdEncoding.DecodeString(string(respBytes))
	if err != nil {
		// Maybe it's already DER
		derBytes = respBytes
	}

	var tsResp timeStampResp
	if _, err := asn1.Unmarshal(derBytes, &tsResp); err != nil {
		return nil, fmt.Errorf("timestamp parse response: %w", err)
	}

	if tsResp.Status.Status != 0 { // 0 = granted
		return nil, fmt.Errorf("timestamp TSA status %d: %v", tsResp.Status.Status, tsResp.Status.StatusString)
	}

	// Return the raw TimeStampToken (DER-encoded)
	return tsResp.TimeStampToken.Content, nil
}

// VerifyTimestamp verifies a RFC 3161 timestamp token against TSA certificates.
// data is the original data that was timestamped.
// token is the DER-encoded TimeStampToken returned by Timestamp().
// tsaCerts is a slice of TSA certificates (PEM or DER) to verify the signature.
// Returns the time from the TSTInfo if verification succeeds.
func VerifyTimestamp(data []byte, token []byte, tsaCerts []*x509.Certificate) (time.Time, error) {
	// token is now the raw Content (TimeStampToken)
	// For full verification, we'd parse the PKCS#7 SignedData structure
	// This is a placeholder - full PKCS#7 parsing is complex
	// In practice, you'd use a library like github.com/jcjones/pkcs7
	return time.Time{}, errors.New("timestamp verification: PKCS#7 parsing not implemented (use external library)")
}

// TimestampedEvent wraps an audit Event with an RFC 3161 timestamp.
type TimestampedEvent struct {
	Event       Event   `json:"event"`
	Timestamp   []byte  `json:"timestamp_token"` // DER-encoded TimeStampToken
	TSAURL      string  `json:"tsa_url"`
	RequestedAt time.Time `json:"requested_at"`
}

// AddTimestamp adds an RFC 3161 timestamp to an event using the provided TSA client.
// Returns a new TimestampedEvent with the token attached.
func AddTimestamp(ctx context.Context, client *TSAClient, e Event) (*TimestampedEvent, error) {
	// Hash the event (excluding any existing timestamp)
	eventJSON, err := json.Marshal(e)
	if err != nil {
		return nil, fmt.Errorf("timestamp event marshal: %w", err)
	}

	token, err := client.Timestamp(ctx, eventJSON)
	if err != nil {
		return nil, fmt.Errorf("timestamp request: %w", err)
	}

	return &TimestampedEvent{
		Event:       e,
		Timestamp:   token,
		TSAURL:      client.URL,
		RequestedAt: time.Now().UTC(),
	}, nil
}

// VerifyTimestampedEvent verifies a TimestampedEvent against TSA certificates.
// Returns the timestamp time from the TSTInfo if valid.
func VerifyTimestampedEvent(te *TimestampedEvent, tsaCerts []*x509.Certificate) (time.Time, error) {
	eventJSON, err := json.Marshal(te.Event)
	if err != nil {
		return time.Time{}, fmt.Errorf("verify marshal: %w", err)
	}

	// For full verification, we'd parse the TSTInfo from the token
	// This is a placeholder
	return VerifyTimestamp(eventJSON, te.Timestamp, tsaCerts)
}