// Command care starts the Bloom manifestation app HTTP API.
package main

import (
	"encoding/json"
	"flag"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"

	"github.com/PratikDhanave/bloom/pkg/auth"
	"github.com/PratikDhanave/bloom/pkg/bloom"
	"github.com/PratikDhanave/bloom/pkg/observability"
)

func main() {
	addr := flag.String("addr", ":8088", "HTTP listen address")
	flag.Parse()

	logger := observability.NewStdLogger()

	// Local-first mode: run without auth for single-user on-device use
	localFirst := isLocalFirst()

	// SECURITY: In local-first mode, warn if binding to non-localhost
	if localFirst && !isLocalhostBinding(*addr) {
		log.Printf("[WARN] SECURITY: Local-first mode enabled but binding to non-localhost address (%s). This exposes the API to network.", *addr)
		log.Printf("[WARN] SECURITY: For local-first mode, use --addr=127.0.0.1:8088 or set BLOOM_LOCAL_FIRST_CONFIRM=yes to acknowledge")
	}

	// Bloom store: use SQLite if BLOOM_DB_DSN is set, otherwise in-memory
	var bloomStore bloom.Store
	if dsn := os.Getenv("BLOOM_DB_DSN"); dsn != "" {
		sqliteStore, err := bloom.NewSQLiteStore(dsn)
		if err != nil {
			log.Fatalf("failed to initialize SQLite store: %v", err)
		}
		bloomStore = sqliteStore
		logger.Printf("Bloom using SQLite store: %s", dsn)
	} else {
		bloomStore = bloom.NewInMemoryStore()
		logger.Printf("Bloom using in-memory store (set BLOOM_DB_DSN for SQLite persistence)")
	}

	mux := http.NewServeMux()

	// Kubernetes liveness + readiness probes.
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, map[string]string{"status": "ready"})
	})

	// Prometheus scrape endpoint.
	mux.Handle("GET /metrics", observability.PrometheusHandler())

	// Helper to get user ID from context (falls back to local-user)
	getUserID := func(r *http.Request) string {
		if u := userFromContext(r.Context()); u != nil {
			return u.ID
		}
		return "local-user"
	}

	// Vision Board API endpoints
	mux.HandleFunc("/api/vision-boards", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := getUserID(r)
		switch r.Method {
		case http.MethodGet:
			boards, err := bloomStore.ListVisionBoards(ctx, userID)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, boards)
		case http.MethodPost:
			var board bloom.VisionBoard
			if err := json.NewDecoder(r.Body).Decode(&board); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			board.UserID = userID
			if board.ID == "" {
				board = *bloom.NewVisionBoard(board.UserID, board.Name)
			}
			if err := bloomStore.CreateVisionBoard(ctx, &board); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, board)
		}
	})
	mux.HandleFunc("/api/vision-boards/{id}", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		id := r.PathValue("id")
		switch r.Method {
		case http.MethodGet:
			board, err := bloomStore.GetVisionBoard(ctx, id)
			if err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, board)
		case http.MethodPut:
			var board bloom.VisionBoard
			if err := json.NewDecoder(r.Body).Decode(&board); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			board.ID = id
			board.UserID = getUserID(r)
			if err := bloomStore.UpdateVisionBoard(ctx, &board); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, board)
		case http.MethodDelete:
			if err := bloomStore.DeleteVisionBoard(ctx, id); err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, map[string]string{"status": "deleted"})
		}
	})

	// Affirmations API
	mux.HandleFunc("/api/affirmations", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := getUserID(r)
		switch r.Method {
		case http.MethodGet:
			activeOnly := r.URL.Query().Get("active") == "true"
			affs, err := bloomStore.ListAffirmations(ctx, userID, activeOnly)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, affs)
		case http.MethodPost:
			var a bloom.Affirmation
			if err := json.NewDecoder(r.Body).Decode(&a); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			a.UserID = userID
			if a.ID == "" {
				a = *bloom.NewAffirmation(a.UserID, a.Text, a.Category, a.Schedule)
			}
			if err := bloomStore.CreateAffirmation(ctx, &a); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, a)
		}
	})
	mux.HandleFunc("/api/affirmations/{id}", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		id := r.PathValue("id")
		userID := getUserID(r)
		switch r.Method {
		case http.MethodGet:
			a, err := bloomStore.GetAffirmation(ctx, id)
			if err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, a)
		case http.MethodPut:
			var a bloom.Affirmation
			if err := json.NewDecoder(r.Body).Decode(&a); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			a.ID = id
			a.UserID = userID
			if err := bloomStore.UpdateAffirmation(ctx, &a); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, a)
		case http.MethodDelete:
			if err := bloomStore.DeleteAffirmation(ctx, id); err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, map[string]string{"status": "deleted"})
		}
	})

	// Gratitude Entries API
	mux.HandleFunc("/api/gratitude", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := getUserID(r)
		switch r.Method {
		case http.MethodGet:
			limit := 50
			offset := 0
			if v := r.URL.Query().Get("limit"); v != "" {
				fmt.Sscanf(v, "%d", &limit)
			}
			if v := r.URL.Query().Get("offset"); v != "" {
				fmt.Sscanf(v, "%d", &offset)
			}
			entries, err := bloomStore.ListGratitudeEntries(ctx, userID, limit, offset)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, entries)
		case http.MethodPost:
			var e bloom.GratitudeEntry
			if err := json.NewDecoder(r.Body).Decode(&e); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			e.UserID = userID
			if e.ID == "" {
				e = *bloom.NewGratitudeEntry(e.UserID, e.Text, e.Tags)
			}
			if err := bloomStore.CreateGratitudeEntry(ctx, &e); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, e)
		}
	})
	mux.HandleFunc("/api/gratitude/{id}", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		id := r.PathValue("id")
		switch r.Method {
		case http.MethodGet:
			e, err := bloomStore.GetGratitudeEntry(ctx, id)
			if err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, e)
		case http.MethodDelete:
			if err := bloomStore.DeleteGratitudeEntry(ctx, id); err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, map[string]string{"status": "deleted"})
		}
	})

	// Dream Goals API
	mux.HandleFunc("/api/dream-goals", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := getUserID(r)
		switch r.Method {
		case http.MethodGet:
			status := bloom.GoalStatus(r.URL.Query().Get("status"))
			goals, err := bloomStore.ListDreamGoals(ctx, userID, status)
			if err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, goals)
		case http.MethodPost:
			var g bloom.DreamGoal
			if err := json.NewDecoder(r.Body).Decode(&g); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			g.UserID = userID
			if g.ID == "" {
				g = *bloom.NewDreamGoal(g.UserID, g.Title, g.Description, g.Category)
			}
			if err := bloomStore.CreateDreamGoal(ctx, &g); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, g)
		}
	})
	mux.HandleFunc("/api/dream-goals/{id}", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		id := r.PathValue("id")
		switch r.Method {
		case http.MethodGet:
			g, err := bloomStore.GetDreamGoal(ctx, id)
			if err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, g)
		case http.MethodPut:
			var g bloom.DreamGoal
			if err := json.NewDecoder(r.Body).Decode(&g); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			g.ID = id
			g.UserID = getUserID(r)
			if err := bloomStore.UpdateDreamGoal(ctx, &g); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, g)
		case http.MethodDelete:
			if err := bloomStore.DeleteDreamGoal(ctx, id); err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, map[string]string{"status": "deleted"})
		}
	})

	// User Preferences API
	mux.HandleFunc("/api/preferences", func(w http.ResponseWriter, r *http.Request) {
		ctx := r.Context()
		userID := getUserID(r)
		switch r.Method {
		case http.MethodGet:
			prefs, err := bloomStore.GetUserPreferences(ctx, userID)
			if err != nil {
				http.Error(w, "not found", http.StatusNotFound)
				return
			}
			writeJSON(w, prefs)
		case http.MethodPut:
			var prefs bloom.UserPreferences
			if err := json.NewDecoder(r.Body).Decode(&prefs); err != nil {
				http.Error(w, err.Error(), http.StatusBadRequest)
				return
			}
			prefs.UserID = userID
			if err := bloomStore.UpsertUserPreferences(ctx, &prefs); err != nil {
				http.Error(w, err.Error(), http.StatusInternalServerError)
				return
			}
			writeJSON(w, prefs)
		}
	})

	// Initialize trusted proxy configuration
	initTrustedProxies()

	// Auth setup: in local-first mode, use simplified auth; otherwise use JWT
	authStore := auth.NewCredentialStore()
	authSecret := auth.JWTSecret()

	if localFirst {
		log.Printf("[care] Running in LOCAL-FIRST mode (BLOOM_LOCAL_FIRST=true) — simplified auth enabled")
		// In local-first mode, we don't seed demo users; the local user is auto-created
	} else if demoUsersEnabled() {
		_ = authStore.AddUser("user@bloom.app", "bloom123", auth.RoleClinician)
		log.Printf("[care] ⚠️  SECURITY: seeded demo login user@bloom.app with a well-known password. This is a research/demo build — set BLOOM_DEMO_USERS=0 for any non-demo deployment (and wire your own credential store).")
	} else {
		log.Printf("[care] BLOOM_DEMO_USERS disabled — no demo credentials seeded; the console has no login until you add users.")
	}

	(&authServer{store: authStore, secret: authSecret, localFirst: localFirst}).mountAuth(mux)

	// /api/* routes + SSE + go:embed SPA for the Bloom console.
	if h, ok := spaHandler(); ok {
		mux.Handle("/ui/", h)
		mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
			if r.URL.Path == "/" {
				http.Redirect(w, r, "/ui/", http.StatusFound)
				return
			}
			http.NotFound(w, r)
		})
		logger.Printf("Bloom console (SPA) served at /ui/")
	} else {
		logger.Printf("Bloom console NOT embedded — run `npm run build` in cmd/care/web/")
	}

	// Wrap the mux with:
	//   1. Prometheus HTTP middleware — records bloom_http_* metrics for every
	//      request (always active, no build tag required).
	//   2. OTel HTTP trace handler — adds an OTel span per request (active only
	//      when built with -tags otel AND NewOTLPLLMExporter was called above
	//      to set the global TracerProvider).
	handler := observability.TraceHandler(
		observability.PromMiddleware(
			authMiddleware(authStore, authSecret, localFirst)(mux),
		),
		"bloom-care",
	)

	logger.Printf("Bloom HTTP API listening on %s", *addr)
	if err := http.ListenAndServe(*addr, handler); err != nil {
		log.Fatal(err)
	}
}

func envDefault(key, fallback string) string {
	if v := os.Getenv(key); v != "" {
		return v
	}
	return fallback
}

// demoUsersEnabled reports whether to seed the illustrative demo login. Bloom is
// a research/reference build, so this defaults to true (the console is usable
// out of the box). Set BLOOM_DEMO_USERS=0 (or false/no) to seed nothing — the
// correct posture for any non-demo deployment, which must wire its own
// credential store.
func demoUsersEnabled() bool {
	switch strings.ToLower(strings.TrimSpace(os.Getenv("BLOOM_DEMO_USERS"))) {
	case "0", "false", "no":
		return false
	default:
		return true
	}
}

// isLocalFirst reports whether Bloom is running in local-first mode.
// In this mode, auth is simplified and a default local user is used.
func isLocalFirst() bool {
	// Require explicit confirmation for local-first mode to prevent accidental enablement
	confirm := strings.ToLower(strings.TrimSpace(os.Getenv("BLOOM_LOCAL_FIRST_CONFIRM")))
	if confirm != "yes" && confirm != "true" && confirm != "1" {
		return false
	}

	switch strings.ToLower(strings.TrimSpace(os.Getenv("BLOOM_LOCAL_FIRST"))) {
	case "1", "true", "yes":
		return true
	default:
		return false
	}
}

// isLocalhostBinding checks if the address binds to localhost only
func isLocalhostBinding(addr string) bool {
	host, _, err := net.SplitHostPort(addr)
	if err != nil {
		// If no port, assume it's just a host
		host = addr
	}
	return host == "127.0.0.1" || host == "::1" || host == "localhost" || host == ""
}

func writeJSON(w http.ResponseWriter, v any) {
	w.Header().Set("Content-Type", "application/json")
	_ = json.NewEncoder(w).Encode(v)
}

// parseLimit converts the ?limit=N query parameter; returns an error on a
// bad value (non-numeric, zero, or negative) so the caller can fall back
// to the default rather than blowing up the request.
func parseLimit(v string) (int, error) {
	n, err := strconv.Atoi(v)
	if err != nil {
		return 0, err
	}
	if n <= 0 {
		return 0, fmt.Errorf("limit must be positive, got %d", n)
	}
	return n, nil
}