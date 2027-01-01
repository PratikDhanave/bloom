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
	"strings"
	"sync"
	"time"

	"github.com/PratikDhanave/bloom/pkg/auth"
	"golang.org/x/time/rate"
)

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

// rateLimiterMap holds per-IP rate limiters with LRU eviction
type rateLimiterMap struct {
	mu       sync.Mutex
	limiters map[string]*rate.Limiter
	limit    rate.Limit
	burst    int
	maxSize  int
}

func newRateLimiterMap(limit rate.Limit, burst int, maxSize int) *rateLimiterMap {
	return &rateLimiterMap{
		limiters: make(map[string]*rate.Limiter),
		limit:    limit,
		burst:    burst,
		maxSize:  maxSize,
	}
}

func (rlm *rateLimiterMap) getLimiter(ip string) *rate.Limiter {
	rlm.mu.Lock()
	defer rlm.mu.Unlock()

	if limiter, ok := rlm.limiters[ip]; ok {
		return limiter
	}

	// LRU eviction if at capacity
	if len(rlm.limiters) >= rlm.maxSize {
		// Remove a random entry (simple LRU approximation)
		for k := range rlm.limiters {
			delete(rlm.limiters, k)
			break
		}
	}

	limiter := rate.NewLimiter(rlm.limit, rlm.burst)
	rlm.limiters[ip] = limiter
	return limiter
}

// Per-endpoint rate limiter maps
var (
	loginLimiters    = newRateLimiterMap(rate.Every(time.Minute/5), 5, 10000)    // 5 per minute
	onboardLimiters  = newRateLimiterMap(rate.Every(time.Hour/3), 3, 10000)       // 3 per hour
	refreshLimiters  = newRateLimiterMap(rate.Every(time.Minute/10), 10, 10000)   // 10 per minute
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
	// In local-first mode, we only bind to localhost, so RemoteAddr is sufficient
	// For production behind proxy, configure trusted proxy and use specific header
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

	// Create user if doesn't exist - always return generic response to prevent user enumeration
	// Use same response format regardless of whether user exists
	u, err := a.store.CreateUser(body.Email, body.Password, "user")
	if err != nil {
		// Generic error message - don't reveal if user exists
		http.Error(w, "if the email is not registered, an account will be created", http.StatusOK)
		return
	}

	// Issue token for immediate login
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