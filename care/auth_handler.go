// Simplified authentication for local-first Bloom manifestation app.
// In local-first mode, we don't need complex JWT auth - the app runs on-device.
// JWT is kept only for potential future multi-user/API scenarios.
package main

import (
	"context"
	"encoding/json"
	"log"
	"net"
	"net/http"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/PratikDhanave/bloom/pkg/auth"
	"golang.org/x/time/rate"
)

// trustedProxyCIDRs holds CIDR ranges of trusted proxies.
// When empty (default), only RemoteAddr is used.
// Configure via BLOOM_TRUSTED_PROXY_CIDRS env var in production behind a reverse proxy.
var trustedProxyCIDRs []string

// initTrustedProxies parses the BLOOM_TRUSTED_PROXY_CIDRS environment variable.
func initTrustedProxies() {
	if cidrs := strings.TrimSpace(getEnv("BLOOM_TRUSTED_PROXY_CIDRS", "")); cidrs != "" {
		for _, cidr := range strings.Split(cidrs, ",") {
			cidr = strings.TrimSpace(cidr)
			if cidr != "" {
				trustedProxyCIDRs = append(trustedProxyCIDRs, cidr)
			}
		}
	}
}

// isTrustedProxy checks if the given IP is in the trusted proxy CIDR list.
func isTrustedProxy(ip string) bool {
	for _, cidr := range trustedProxyCIDRs {
		_, network, err := net.ParseCIDR(cidr)
		if err != nil {
			continue
		}
		if network.Contains(net.ParseIP(ip)) {
			return true
		}
	}
	return false
}

// getEnv gets an environment variable or returns a default.
func getEnv(key, defaultValue string) string {
	if value, ok := os.LookupEnv(key); ok {
		return value
	}
	return defaultValue
}

// contextKey is an unexported type for context keys in this package.
type contextKey int

const (
	// ctxUser is the context key used to store the authenticated *auth.User.
	ctxUser contextKey = iota
)

// tokenTTL is the lifetime of an issued credential token.
const tokenTTL = 8 * time.Hour

// publicRoutes lists path prefixes that do NOT require authentication.
var publicRoutes = []string{
	"POST /api/auth/login",
	"POST /api/auth/onboard",
	"GET /healthz",
	"GET /readyz",
}

// limiterEntry holds a rate limiter with last access time for TTL-based cleanup
type limiterEntry struct {
	limiter     *rate.Limiter
	lastAccess  time.Time
}

// rateLimiterMap holds per-IP rate limiters with TTL-based cleanup and LRU eviction
type rateLimiterMap struct {
	mu         sync.Mutex
	limiters   map[string]*limiterEntry
	limit      rate.Limit
	burst      int
	maxSize    int
	ttl        time.Duration
	stopCleanup chan struct{}
}

func newRateLimiterMap(limit rate.Limit, burst int, maxSize int, ttl time.Duration) *rateLimiterMap {
	rlm := &rateLimiterMap{
		limiters:   make(map[string]*limiterEntry),
		limit:      limit,
		burst:      burst,
		maxSize:    maxSize,
		ttl:        ttl,
		stopCleanup: make(chan struct{}),
	}

	// Start background cleanup goroutine
	go rlm.cleanupLoop()

	return rlm
}

func (rlm *rateLimiterMap) getLimiter(ip string) *rate.Limiter {
	rlm.mu.Lock()
	defer rlm.mu.Unlock()

	now := time.Now()

	if entry, ok := rlm.limiters[ip]; ok {
		// Update last access time
		entry.lastAccess = now
		return entry.limiter
	}

	// LRU eviction if at capacity (remove oldest entry)
	if len(rlm.limiters) >= rlm.maxSize {
		var oldestIP string
		var oldestTime time.Time
		first := true
		for k, v := range rlm.limiters {
			if first || v.lastAccess.Before(oldestTime) {
				oldestIP = k
				oldestTime = v.lastAccess
				first = false
			}
		}
		if oldestIP != "" {
			delete(rlm.limiters, oldestIP)
		}
	}

	limiter := rate.NewLimiter(rlm.limit, rlm.burst)
	rlm.limiters[ip] = &limiterEntry{
		limiter:    limiter,
		lastAccess: now,
	}
	return limiter
}

// cleanupLoop periodically removes stale limiters
func (rlm *rateLimiterMap) cleanupLoop() {
	ticker := time.NewTicker(rlm.ttl / 2) // Run cleanup at half TTL interval
	defer ticker.Stop()

	for {
		select {
		case <-ticker.C:
			rlm.cleanupStale()
		case <-rlm.stopCleanup:
			return
		}
	}
}

// cleanupStale removes entries that haven't been accessed within TTL
func (rlm *rateLimiterMap) cleanupStale() {
	rlm.mu.Lock()
	defer rlm.mu.Unlock()

	now := time.Now()
	cutoff := now.Add(-rlm.ttl)

	for ip, entry := range rlm.limiters {
		if entry.lastAccess.Before(cutoff) {
			delete(rlm.limiters, ip)
		}
	}
}

// Stop stops the cleanup goroutine
func (rlm *rateLimiterMap) Stop() {
	close(rlm.stopCleanup)
}

// Per-endpoint rate limiter maps
var (
	loginLimiters    = newRateLimiterMap(rate.Every(time.Minute/5), 5, 10000, 24*time.Hour)    // 5 per minute, 24h TTL
	onboardLimiters  = newRateLimiterMap(rate.Every(time.Hour/3), 3, 10000, 24*time.Hour)       // 3 per hour, 24h TTL
	refreshLimiters  = newRateLimiterMap(rate.Every(time.Minute/10), 10, 10000, 24*time.Hour)   // 10 per minute, 24h TTL
)

// authMiddleware returns an HTTP middleware that validates Bearer tokens on
// all /api/* routes except those in publicRoutes. In local-first mode
// (when BLOOM_LOCAL_FIRST=true), it creates a default local user.
func authMiddleware(store *auth.CredentialStore, secret string, localFirst bool) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			// Only gate /api/* paths.
			if !strings.HasPrefix(r.URL.Path, "/api/") {
				next.ServeHTTP(w, r)
				return
			}

			// Check whether this specific method+path is public.
			routeKey := r.Method + " " + r.URL.Path
			for _, pub := range publicRoutes {
				if strings.EqualFold(routeKey, pub) {
					next.ServeHTTP(w, r)
					return
				}
			}

			// In local-first mode, create/use a default local user
			if localFirst {
				// SECURITY: Log warning for every request in local-first mode
				log.Printf("[WARN] Local-first mode active - binding to localhost only recommended. Request: %s %s", r.Method, r.URL.Path)

				localUser := &auth.User{
					ID:    "local-user",
					Email: "local@bloom.app",
					Role:  "user",
				}
				ctx := context.WithValue(r.Context(), ctxUser, localUser)
				next.ServeHTTP(w, r.WithContext(ctx))
				return
			}

			// Accept the token from Authorization: Bearer <token>, or — for
			// EventSource/WebSocket clients that cannot set request headers —
			// from an ?access_token=<token> query parameter.
			var rawToken string
			if authHeader := r.Header.Get("Authorization"); strings.HasPrefix(authHeader, "Bearer ") {
				rawToken = strings.TrimPrefix(authHeader, "Bearer ")
			} else {
				rawToken = r.URL.Query().Get("access_token")
			}
			if rawToken == "" {
				http.Error(w, "authorization required", http.StatusUnauthorized)
				return
			}
			u, err := store.ValidateToken(rawToken, secret)
			if err != nil {
				http.Error(w, "invalid or expired token", http.StatusUnauthorized)
				return
			}

			ctx := context.WithValue(r.Context(), ctxUser, u)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}

// rateLimitMiddleware applies rate limiting based on client IP
func rateLimitMiddleware(limiters *rateLimiterMap, next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		ip := getClientIP(r)
		limiter := limiters.getLimiter(ip)
		if !limiter.Allow() {
			http.Error(w, "rate limit exceeded", http.StatusTooManyRequests)
			return
		}
		next(w, r)
	}
}

// getClientIP extracts the client IP from the request
// NOTE: Only trust X-Forwarded-For/X-Real-IP when behind a known trusted proxy.
// For local-first mode, this should only bind to localhost anyway.
func getClientIP(r *http.Request) string {
	// If behind a trusted proxy, use X-Forwarded-For or X-Real-IP
	if len(trustedProxyCIDRs) > 0 {
		clientIP, _, err := net.SplitHostPort(r.RemoteAddr)
		if err != nil {
			clientIP = r.RemoteAddr
		}

		// Only trust proxy headers if the immediate client is a trusted proxy
		if isTrustedProxy(clientIP) {
			// X-Forwarded-For: client, proxy1, proxy2
			if xff := r.Header.Get("X-Forwarded-For"); xff != "" {
				ips := strings.Split(xff, ",")
				// The first IP is the original client
				return strings.TrimSpace(ips[0])
			}
			// X-Real-IP is set by some proxies (e.g., nginx)
			if xri := r.Header.Get("X-Real-IP"); xri != "" {
				return strings.TrimSpace(xri)
			}
		}
		// Not a trusted proxy or no proxy headers - use direct client IP
		return clientIP
	}

	// No trusted proxies configured - use RemoteAddr directly
	ip, _, err := net.SplitHostPort(r.RemoteAddr)
	if err != nil {
		return r.RemoteAddr
	}
	return ip
}

// userFromContext extracts the authenticated *auth.User from ctx. Returns nil
// when the context carries no user (e.g. unauthenticated route).
func userFromContext(ctx context.Context) *auth.User {
	u, _ := ctx.Value(ctxUser).(*auth.User)
	return u
}

// authServer holds the credential store + JWT secret and exposes the three
// /api/auth/* handlers.
type authServer struct {
	store     *auth.CredentialStore
	secret    string
	localFirst bool
}

// mountAuth registers the auth endpoints on mux.
func (a *authServer) mountAuth(mux *http.ServeMux) {
	// Apply rate limiting to auth endpoints
	mux.HandleFunc("POST /api/auth/login", rateLimitMiddleware(loginLimiters, a.login))
	mux.HandleFunc("POST /api/auth/onboard", rateLimitMiddleware(onboardLimiters, a.onboard))
	mux.HandleFunc("POST /api/auth/refresh", rateLimitMiddleware(refreshLimiters, a.refresh))
	mux.HandleFunc("GET /api/auth/me", a.me)
	mux.HandleFunc("POST /api/auth/stream-ticket", a.streamTicket)
}

// onboard handles POST /api/auth/onboard - creates the initial user for local-first mode.
func (a *authServer) onboard(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Name     string `json:"name"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "bad request body", http.StatusBadRequest)
		return
	}
	if body.Email == "" || body.Password == "" {
		http.Error(w, "email and password required", http.StatusBadRequest)
		return
	}

	// In local-first mode, disable onboard (single-user only)
	if a.localFirst {
		http.Error(w, "onboard not available in local-first mode", http.StatusForbidden)
		return
	}

	// Try to create user
	u, err := a.store.CreateUser(body.Email, body.Password, "user")
	if err != nil {
		// Check if it's a duplicate user error
		if strings.Contains(strings.ToLower(err.Error()), "duplicate") ||
		   strings.Contains(strings.ToLower(err.Error()), "already exists") ||
		   strings.Contains(strings.ToLower(err.Error()), "unique constraint") {
			// User exists - verify credentials and log them in (same response as new user)
			u, err = a.store.Verify(body.Email, body.Password)
			if err != nil {
				// Invalid password for existing user - same generic response
				http.Error(w, "if the email is not registered, an account will be created", http.StatusOK)
				return
			}
			// Valid credentials for existing user - issue token
			tok, err := a.store.IssueToken(u, a.secret, tokenTTL)
			if err != nil {
				http.Error(w, "token issuance failed", http.StatusInternalServerError)
				return
			}
			writeJSON(w, map[string]any{
				"token":      tok,
				"expires_at": time.Now().Add(tokenTTL).UTC().Format(time.RFC3339),
				"role":       u.Role,
				"user": map[string]any{
					"id":    u.ID,
					"email": u.Email,
					"role":  u.Role,
				},
			})
			return
		}
		// Other error - return generic response
		http.Error(w, "if the email is not registered, an account will be created", http.StatusOK)
		return
	}

	// Issue token for immediate login (new user)
	tok, err := a.store.IssueToken(u, a.secret, tokenTTL)
	if err != nil {
		http.Error(w, "token issuance failed", http.StatusInternalServerError)
		return
	}

	writeJSON(w, map[string]any{
		"token":      tok,
		"expires_at": time.Now().Add(tokenTTL).UTC().Format(time.RFC3339),
		"role":       u.Role,
		"user": map[string]any{
			"id":    u.ID,
			"email": u.Email,
			"role":  u.Role,
		},
	})
}

// login handles POST /api/auth/login.
func (a *authServer) login(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "bad request body", http.StatusBadRequest)
		return
	}

	// In local-first mode, only accept credentials for the specific local user
	if a.localFirst {
		if body.Email != "local@bloom.app" {
			http.Error(w, "invalid credentials", http.StatusUnauthorized)
			return
		}
		localUser := &auth.User{
			ID:    "local-user",
			Email: "local@bloom.app",
			Role:  "user",
		}
		tok, err := a.store.IssueToken(localUser, a.secret, tokenTTL)
		if err != nil {
			http.Error(w, "token issuance failed", http.StatusInternalServerError)
			return
		}
		writeJSON(w, map[string]any{
			"token":      tok,
			"expires_at": time.Now().Add(tokenTTL).UTC().Format(time.RFC3339),
			"role":       localUser.Role,
		})
		return
	}

	u, err := a.store.Verify(body.Email, body.Password)
	if err != nil {
		http.Error(w, "invalid credentials", http.StatusUnauthorized)
		return
	}
	tok, err := a.store.IssueToken(u, a.secret, tokenTTL)
	if err != nil {
		http.Error(w, "token issuance failed", http.StatusInternalServerError)
		return
	}
	writeJSON(w, map[string]any{
		"token":      tok,
		"expires_at": time.Now().Add(tokenTTL).UTC().Format(time.RFC3339),
		"role":       u.Role,
	})
}

// refresh handles POST /api/auth/refresh.
func (a *authServer) refresh(w http.ResponseWriter, r *http.Request) {
	var body struct {
		Token string `json:"token"`
	}
	if err := json.NewDecoder(r.Body).Decode(&body); err != nil {
		http.Error(w, "bad request body", http.StatusBadRequest)
		return
	}
	u, err := a.store.ValidateToken(body.Token, a.secret)
	if err != nil {
		http.Error(w, "invalid or expired token", http.StatusUnauthorized)
		return
	}
	tok, err := a.store.IssueToken(u, a.secret, tokenTTL)
	if err != nil {
		http.Error(w, "token issuance failed", http.StatusInternalServerError)
		return
	}
	writeJSON(w, map[string]any{
		"token":      tok,
		"expires_at": time.Now().Add(tokenTTL).UTC().Format(time.RFC3339),
	})
}

// me handles GET /api/auth/me.
func (a *authServer) me(w http.ResponseWriter, r *http.Request) {
	u := userFromContext(r.Context())
	if u == nil {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	writeJSON(w, map[string]any{
		"id":    u.ID,
		"email": u.Email,
		"role":  u.Role,
	})
}

// streamTokenTTL bounds how long a stream ticket is valid.
const streamTokenTTL = 60 * time.Second

// streamTicket issues a short-lived (60s) token for EventSource/WebSocket streams.
func (a *authServer) streamTicket(w http.ResponseWriter, r *http.Request) {
	u := userFromContext(r.Context())
	if u == nil {
		http.Error(w, "unauthorized", http.StatusUnauthorized)
		return
	}
	tok, err := a.store.IssueToken(u, a.secret, streamTokenTTL)
	if err != nil {
		http.Error(w, "token issuance failed", http.StatusInternalServerError)
		return
	}
	writeJSON(w, map[string]any{"token": tok, "expires_in": int(streamTokenTTL.Seconds())})
}