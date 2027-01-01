# Bloom Manifestation App - 20 Phase Transformation Plan

## Current State
- Backend API endpoints exist for all 4 domains (Vision Boards, Affirmations, Gratitude, Dream Goals)
- Vision Board frontend page exists and integrated in routing
- Bloom domain types and in-memory store implemented
- Google color palette defined in tailwind.config.js (but neutral colors still use "bodhyanga" namespace)
- ~209 `bodhyanga-*` color references need migration across frontend
- Medical agents still registered in care/main.go
- BODHYANGA_* environment variables still used
- maf submodule go.mod replace directives point to bodhyanga

---

## Phase 1: Brand & Configuration Migration
- [x] Update go.mod module name from bodhyanga to bloom
- [x] Update all import paths from github.com/PratikDhanave/bodhyanga to github.com/PratikDhanave/bloom
- [x] Rename BODHYANGA_* env vars to BLOOM_* in care/main.go
- [x] Update CLAUDE.md to reflect Bloom manifestation app
- [x] Update README.md for Bloom

## Phase 2: Complete Google Palette Migration (Frontend)
- [x] Rename `bodhyanga` color namespace to `google` in tailwind.config.js (neutral scale)
- [x] Replace all ~209 `bodhyanga-*` color references with `google-*` equivalents
- [x] Update Layout.tsx localStorage key from `bodhyanga-dark` to `bloom-dark`
- [x] Update VisionBoard.tsx hardcoded colors to use Tailwind tokens
- [x] Verify dark mode works correctly with new palette

## Phase 3: Remove Medical Agents & Code
- [x] Remove medical agent registrations from care/main.go (IntakeAgent, RPMMonitorAgent, DiagnosticSupervisor, etc.)
- [x] Remove medical-specific API endpoints (/patients, /cdm, /tcm, /panel, /pre_visit, /inbox, /refill, /priorauth, /adt, /hl7, /rpm, /fhir)
- [x] Remove medical imports from care/main.go
- [x] Keep only Bloom API endpoints + health/readyz/metrics + auth + SPA serving

## Phase 4: Fix maf Submodule
- [x] Update maf/go.mod replace directives to point to bloom module
- [x] Verify maf builds with bloom module

## Phase 5: Create Affirmations Frontend Page
- [x] Create /src/pages/Affirmations.tsx with full CRUD UI
- [x] Add route /affirmations in App.tsx
- [x] Add navigation link in Layout.tsx
- [x] Include category filtering, scheduling, active/inactive toggle

## Phase 6: Create Gratitude Journal Frontend Page
- [x] Create /src/pages/Gratitude.tsx with full CRUD UI
- [x] Add route /gratitude in App.tsx
- [x] Add navigation link in Layout.tsx
- [x] Include mood tags, media upload placeholder, pagination

## Phase 7: Create Dream Goals Frontend Page
- [x] Create /src/pages/DreamGoals.tsx with full CRUD UI
- [x] Add route /dream-goals in App.tsx
- [x] Add navigation link in Layout.tsx
- [x] Include status tracking (active/paused/completed/archived), milestones, target dates

## Phase 8: Create User Preferences/Settings Page
- [x] Create /src/pages/Settings.tsx
- [x] Add route /settings in App.tsx
- [x] Add navigation link in Layout.tsx
- [x] Theme toggle, notification preferences, reminder time, language

## Phase 9: Enhanced Vision Board Features
- [x] Add drag-and-drop item reordering within sections (via @dnd-kit)
- [x] Add image upload (local file → base64 or placeholder)
- [x] Add section management (add/remove/reorder sections)
- [x] Connect to real API (remove mock fallback)
- [x] Add board save/load persistence

## Phase 10: Local-First Persistence (SQLite)
- [x] Add SQLite database via modernc.org/sqlite
- [x] Implement Store interface with SQLite backend
- [x] Add database migrations (schema in initSchema)
- [x] Configure BLOOM_DB_DSN environment variable
- [x] Update care/main.go to use SQLite store when DSN set

## Phase 11: IndexedDB Frontend Persistence (Offline-First)
- [x] Add idb library for IndexedDB
- [x] Create local sync layer for all 4 domains
- [x] Implement optimistic UI updates
- [x] Add sync status indicators
- [x] Handle conflict resolution

## Phase 12: Authentication & User Management
- [x] Simplify auth for single-user local-first app
- [x] Remove JWT complexity (keep for API if needed)
- [x] Add user onboarding flow
- [x] Store user preferences locally

## Phase 13: Daily Reminders & Notifications
- [x] Implement browser notification API
- [x] Add service worker for background reminders
- [x] Schedule daily affirmations from user preferences
- [x] Gratitude journal evening reminder
- [x] Dream goal milestone notifications

## Phase 14: Data Export/Import
- [x] Export all data as JSON
- [x] Import from JSON backup (with validation)
- [x] Export vision board as image (html2canvas)
- [x] Print-friendly views (vision board)

## Phase 15: Mobile App Wrapper (Capacitor)
- [x] Add Capacitor to web project
- [x] Configure iOS/Android projects
- [x] Add native plugins (camera for gratitude photos, haptics, filesystem)
- [x] Build and test on device/emulator

## Phase 16: Polish & Animations
- [x] Add Framer Motion for page transitions
- [x] Micro-interactions (button hover, card lift, loading states)
- [x] Staggered list animations
- [x] Vision board item drag animations
- [x] Confetti on goal completion

## Phase 17: Accessibility Audit
- [x] Semantic HTML audit
- [x] Keyboard navigation for all interactive elements
- [x] ARIA labels and roles
- [x] Color contrast verification (WCAG AA)
- [x] Screen reader testing

## Phase 18: Performance Optimization
- [x] Code splitting by route
- [x] Lazy load heavy components
- [x] Virtualize long lists (gratitude, affirmations)
- [x] Optimize bundle size
- [x] Add PWA manifest and service worker

## Phase 19: Testing & Quality
- [ ] Unit tests for store (Go)
- [ ] Component tests (Vitest)
- [ ] E2E tests (Playwright) for critical flows
- [ ] Visual regression tests
- [ ] CI/CD pipeline

## Phase 20: Release Preparation
- [ ] Version bump and changelog
- [ ] Build production binaries
- [ ] Create GitHub release
- [ ] Deploy to hosting (Vercel/Netlify for web, TestFlight/Play Console for mobile)
- [ ] Documentation and user guide

---

## Priority Order
1-4: Foundation (brand, palette, cleanup, build)
5-8: Core Feature Pages
9: Enhanced Vision Board
10-11: Persistence
12-13: User Experience
14-15: Export/Mobile
16-18: Polish
19-20: Quality & Release