// Package bloom provides storage interfaces and implementations for Bloom domain types.
package bloom

import (
	"context"
	"sync"
	"time"
)

// Store defines the persistence interface for Bloom data.
type Store interface {
	// Vision Boards
	CreateVisionBoard(ctx context.Context, board *VisionBoard) error
	GetVisionBoard(ctx context.Context, id string) (*VisionBoard, error)
	ListVisionBoards(ctx context.Context, userID string) ([]*VisionBoard, error)
	UpdateVisionBoard(ctx context.Context, board *VisionBoard) error
	DeleteVisionBoard(ctx context.Context, id string) error

	// Affirmations
	CreateAffirmation(ctx context.Context, a *Affirmation) error
	GetAffirmation(ctx context.Context, id string) (*Affirmation, error)
	ListAffirmations(ctx context.Context, userID string, activeOnly bool) ([]*Affirmation, error)
	UpdateAffirmation(ctx context.Context, a *Affirmation) error
	DeleteAffirmation(ctx context.Context, id string) error

	// Gratitude Entries
	CreateGratitudeEntry(ctx context.Context, e *GratitudeEntry) error
	GetGratitudeEntry(ctx context.Context, id string) (*GratitudeEntry, error)
	ListGratitudeEntries(ctx context.Context, userID string, limit, offset int) ([]*GratitudeEntry, error)
	DeleteGratitudeEntry(ctx context.Context, id string) error

	// Dream Goals
	CreateDreamGoal(ctx context.Context, g *DreamGoal) error
	GetDreamGoal(ctx context.Context, id string) (*DreamGoal, error)
	ListDreamGoals(ctx context.Context, userID string, status GoalStatus) ([]*DreamGoal, error)
	UpdateDreamGoal(ctx context.Context, g *DreamGoal) error
	DeleteDreamGoal(ctx context.Context, id string) error

	// User Preferences
	GetUserPreferences(ctx context.Context, userID string) (*UserPreferences, error)
	UpsertUserPreferences(ctx context.Context, p *UserPreferences) error
}

// InMemoryStore is a thread-safe in-memory implementation of Store.
// Suitable for development and testing.
type InMemoryStore struct {
	mu               sync.RWMutex
	visionBoards     map[string]*VisionBoard
	affirmations     map[string]*Affirmation
	gratitudeEntries map[string]*GratitudeEntry
	dreamGoals       map[string]*DreamGoal
	userPrefs        map[string]*UserPreferences
}

// NewInMemoryStore creates a new in-memory store.
func NewInMemoryStore() *InMemoryStore {
	return &InMemoryStore{
		visionBoards:     make(map[string]*VisionBoard),
		affirmations:     make(map[string]*Affirmation),
		gratitudeEntries: make(map[string]*GratitudeEntry),
		dreamGoals:       make(map[string]*DreamGoal),
		userPrefs:        make(map[string]*UserPreferences),
	}
}

// Vision Board methods

func (s *InMemoryStore) CreateVisionBoard(ctx context.Context, board *VisionBoard) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.visionBoards[board.ID] = board
	return nil
}

func (s *InMemoryStore) GetVisionBoard(ctx context.Context, id string) (*VisionBoard, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	board, ok := s.visionBoards[id]
	if !ok {
		return nil, ErrNotFound
	}
	return board, nil
}

func (s *InMemoryStore) ListVisionBoards(ctx context.Context, userID string) ([]*VisionBoard, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var boards []*VisionBoard
	for _, b := range s.visionBoards {
		if b.UserID == userID {
			boards = append(boards, b)
		}
	}
	return boards, nil
}

func (s *InMemoryStore) UpdateVisionBoard(ctx context.Context, board *VisionBoard) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.visionBoards[board.ID]; !ok {
		return ErrNotFound
	}
	board.UpdatedAt = time.Now()
	s.visionBoards[board.ID] = board
	return nil
}

func (s *InMemoryStore) DeleteVisionBoard(ctx context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.visionBoards[id]; !ok {
		return ErrNotFound
	}
	delete(s.visionBoards, id)
	return nil
}

// Affirmation methods

func (s *InMemoryStore) CreateAffirmation(ctx context.Context, a *Affirmation) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.affirmations[a.ID] = a
	return nil
}

func (s *InMemoryStore) GetAffirmation(ctx context.Context, id string) (*Affirmation, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	a, ok := s.affirmations[id]
	if !ok {
		return nil, ErrNotFound
	}
	return a, nil
}

func (s *InMemoryStore) ListAffirmations(ctx context.Context, userID string, activeOnly bool) ([]*Affirmation, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var affs []*Affirmation
	for _, a := range s.affirmations {
		if a.UserID == userID && (!activeOnly || a.Active) {
			affs = append(affs, a)
		}
	}
	return affs, nil
}

func (s *InMemoryStore) UpdateAffirmation(ctx context.Context, a *Affirmation) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.affirmations[a.ID]; !ok {
		return ErrNotFound
	}
	a.UpdatedAt = time.Now()
	s.affirmations[a.ID] = a
	return nil
}

func (s *InMemoryStore) DeleteAffirmation(ctx context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.affirmations[id]; !ok {
		return ErrNotFound
	}
	delete(s.affirmations, id)
	return nil
}

// Gratitude Entry methods

func (s *InMemoryStore) CreateGratitudeEntry(ctx context.Context, e *GratitudeEntry) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.gratitudeEntries[e.ID] = e
	return nil
}

func (s *InMemoryStore) GetGratitudeEntry(ctx context.Context, id string) (*GratitudeEntry, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	e, ok := s.gratitudeEntries[id]
	if !ok {
		return nil, ErrNotFound
	}
	return e, nil
}

func (s *InMemoryStore) ListGratitudeEntries(ctx context.Context, userID string, limit, offset int) ([]*GratitudeEntry, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var entries []*GratitudeEntry
	for _, e := range s.gratitudeEntries {
		if e.UserID == userID {
			entries = append(entries, e)
		}
	}
	// Sort by created date descending (newest first)
	// Simple bubble sort for small datasets
	for i := 0; i < len(entries)-1; i++ {
		for j := i + 1; j < len(entries); j++ {
			if entries[i].CreatedAt.Before(entries[j].CreatedAt) {
				entries[i], entries[j] = entries[j], entries[i]
			}
		}
	}
	// Apply pagination
	start := offset
	if start >= len(entries) {
		return []*GratitudeEntry{}, nil
	}
	end := start + limit
	if end > len(entries) {
		end = len(entries)
	}
	return entries[start:end], nil
}

func (s *InMemoryStore) DeleteGratitudeEntry(ctx context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.gratitudeEntries[id]; !ok {
		return ErrNotFound
	}
	delete(s.gratitudeEntries, id)
	return nil
}

// Dream Goal methods

func (s *InMemoryStore) CreateDreamGoal(ctx context.Context, g *DreamGoal) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.dreamGoals[g.ID] = g
	return nil
}

func (s *InMemoryStore) GetDreamGoal(ctx context.Context, id string) (*DreamGoal, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	g, ok := s.dreamGoals[id]
	if !ok {
		return nil, ErrNotFound
	}
	return g, nil
}

func (s *InMemoryStore) ListDreamGoals(ctx context.Context, userID string, status GoalStatus) ([]*DreamGoal, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	var goals []*DreamGoal
	for _, g := range s.dreamGoals {
		if g.UserID == userID && (status == "" || g.Status == status) {
			goals = append(goals, g)
		}
	}
	return goals, nil
}

func (s *InMemoryStore) UpdateDreamGoal(ctx context.Context, g *DreamGoal) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.dreamGoals[g.ID]; !ok {
		return ErrNotFound
	}
	g.UpdatedAt = time.Now()
	s.dreamGoals[g.ID] = g
	return nil
}

func (s *InMemoryStore) DeleteDreamGoal(ctx context.Context, id string) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	if _, ok := s.dreamGoals[id]; !ok {
		return ErrNotFound
	}
	delete(s.dreamGoals, id)
	return nil
}

// User Preferences methods

func (s *InMemoryStore) GetUserPreferences(ctx context.Context, userID string) (*UserPreferences, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()
	p, ok := s.userPrefs[userID]
	if !ok {
		return nil, ErrNotFound
	}
	return p, nil
}

func (s *InMemoryStore) UpsertUserPreferences(ctx context.Context, p *UserPreferences) error {
	s.mu.Lock()
	defer s.mu.Unlock()
	s.userPrefs[p.UserID] = p
	return nil
}

// ErrNotFound is returned when a requested entity is not found.
var ErrNotFound = &NotFoundError{}

type NotFoundError struct{}

func (e *NotFoundError) Error() string { return "not found" }

func IsNotFound(err error) bool {
	_, ok := err.(*NotFoundError)
	return ok
}