// Package bloom provides core domain types for the Bloom manifestation app.
// This replaces the medical diagnostic types with manifestation-focused types.
package bloom

import (
	"time"

	"github.com/google/uuid"
)

// VisionBoard represents a user's manifestation vision board.
// It contains sections for different life areas.
type VisionBoard struct {
	ID          string       `json:"id"`
	UserID      string       `json:"user_id"`
	Name        string       `json:"name"`
	Sections    []Section    `json:"sections"`
	CreatedAt   time.Time    `json:"created_at"`
	UpdatedAt   time.Time    `json:"updated_at"`
}

// Section represents a thematic area on the vision board.
type Section struct {
	ID       string   `json:"id"`
	Title    string   `json:"title"`
	Color    string   `json:"color"` // Hex color for UI theming
	Items    []Item   `json:"items"`
	Position Position `json:"position"`
}

// Position defines x,y coordinates for drag-drop positioning.
type Position struct {
	X float64 `json:"x"`
	Y float64 `json:"y"`
	Z int     `json:"z"` // Layer order
}

// Item represents a single element on the vision board (image, text, affirmation).
type Item struct {
	ID        string       `json:"id"`
	Type      ItemType     `json:"type"`
	Content   string       `json:"content"`   // Text content or image URL
	Metadata  ItemMetadata `json:"metadata"`  // Type-specific data
	Position  Position     `json:"position"`
	CreatedAt time.Time    `json:"created_at"`
}

// ItemType enumerates the types of items on a vision board.
type ItemType string

const (
	ItemTypeImage       ItemType = "image"
	ItemTypeText        ItemType = "text"
	ItemTypeAffirmation ItemType = "affirmation"
	ItemTypeGoal        ItemType = "goal"
)

// ItemMetadata holds type-specific data for items.
type ItemMetadata struct {
	// For images
	ImageURL   string `json:"image_url,omitempty"`
	AltText    string `json:"alt_text,omitempty"`
	// For affirmations
	Category   string `json:"category,omitempty"`   // e.g., "health", "wealth", "love"
	Schedule   string `json:"schedule,omitempty"`   // Cron-like schedule
	// For goals
	TargetDate *time.Time `json:"target_date,omitempty"`
	Milestones []Milestone `json:"milestones,omitempty"`
}

// Milestone represents a step toward a dream goal.
type Milestone struct {
	ID          string     `json:"id"`
	Title       string     `json:"title"`
	Description string     `json:"description"`
	DueDate     *time.Time `json:"due_date,omitempty"`
	Completed   bool       `json:"completed"`
	CompletedAt *time.Time `json:"completed_at,omitempty"`
}

// Affirmation represents a daily affirmation entry.
type Affirmation struct {
	ID        string    `json:"id"`
	UserID    string    `json:"user_id"`
	Text      string    `json:"text"`
	Category  string    `json:"category"` // health, wealth, love, career, spiritual
	Schedule  string    `json:"schedule"` // e.g., "0 7 * * *" for 7am daily
	Active    bool      `json:"active"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

// GratitudeEntry represents a single gratitude journal entry.
type GratitudeEntry struct {
	ID        string    `json:"id"`
	UserID    string    `json:"user_id"`
	Text      string    `json:"text"`
	Tags      []string  `json:"tags,omitempty"`
	Mood      string    `json:"mood,omitempty"` // e.g., "joyful", "peaceful", "grateful"
	MediaURLs []string  `json:"media_urls,omitempty"` // Photos, voice notes
	CreatedAt time.Time `json:"created_at"`
}

// DreamGoal represents a long-term manifestation goal.
type DreamGoal struct {
	ID          string     `json:"id"`
	UserID      string     `json:"user_id"`
	Title       string     `json:"title"`
	Description string     `json:"description"`
	Category    string     `json:"category"` // health, wealth, love, career, spiritual
	Status      GoalStatus `json:"status"`
	TargetDate  *time.Time `json:"target_date,omitempty"`
	Milestones  []Milestone `json:"milestones"`
	CreatedAt   time.Time  `json:"created_at"`
	UpdatedAt   time.Time  `json:"updated_at"`
	CompletedAt *time.Time `json:"completed_at,omitempty"`
}

// GoalStatus represents the lifecycle of a dream goal.
type GoalStatus string

const (
	GoalStatusActive    GoalStatus = "active"
	GoalStatusPaused    GoalStatus = "paused"
	GoalStatusCompleted GoalStatus = "completed"
	GoalStatusArchived  GoalStatus = "archived"
)

// UserPreferences stores user settings for the app.
type UserPreferences struct {
	UserID              string `json:"user_id"`
	Theme               string `json:"theme"` // "light", "dark", "system"
	NotificationEnabled bool   `json:"notification_enabled"`
	DailyReminderTime   string `json:"daily_reminder_time"` // HH:MM format
	Language            string `json:"language"`            // e.g., "en", "es"
	FirstDayOfWeek      int    `json:"first_day_of_week"`   // 0=Sunday, 1=Monday
}

// NewVisionBoard creates a new vision board with default sections.
func NewVisionBoard(userID, name string) *VisionBoard {
	now := time.Now()
	return &VisionBoard{
		ID:        uuid.New().String(),
		UserID:    userID,
		Name:      name,
		Sections:  defaultSections(),
		CreatedAt: now,
		UpdatedAt: now,
	}
}

// defaultSections returns the standard vision board sections.
func defaultSections() []Section {
	return []Section{
		{
			ID:    uuid.New().String(),
			Title: "Health & Wellness",
			Color: "#4caf50", // Green
			Items: []Item{},
			Position: Position{X: 0, Y: 0, Z: 0},
		},
		{
			ID:    uuid.New().String(),
			Title: "Wealth & Abundance",
			Color: "#ffab00", // Amber
			Items: []Item{},
			Position: Position{X: 400, Y: 0, Z: 0},
		},
		{
			ID:    uuid.New().String(),
			Title: "Love & Relationships",
			Color: "#f44336", // Red
			Items: []Item{},
			Position: Position{X: 800, Y: 0, Z: 0},
		},
		{
			ID:    uuid.New().String(),
			Title: "Career & Purpose",
			Color: "#4285f4", // Blue
			Items: []Item{},
			Position: Position{X: 0, Y: 300, Z: 0},
		},
		{
			ID:    uuid.New().String(),
			Title: "Spirituality & Growth",
			Color: "#9c27b0", // Purple
			Items: []Item{},
			Position: Position{X: 400, Y: 300, Z: 0},
		},
	}
}

// NewAffirmation creates a new affirmation.
func NewAffirmation(userID, text, category, schedule string) *Affirmation {
	now := time.Now()
	return &Affirmation{
		ID:        uuid.New().String(),
		UserID:    userID,
		Text:      text,
		Category:  category,
		Schedule:  schedule,
		Active:    true,
		CreatedAt: now,
		UpdatedAt: now,
	}
}

// NewGratitudeEntry creates a new gratitude entry.
func NewGratitudeEntry(userID, text string, tags []string) *GratitudeEntry {
	return &GratitudeEntry{
		ID:        uuid.New().String(),
		UserID:    userID,
		Text:      text,
		Tags:      tags,
		CreatedAt: time.Now(),
	}
}

// NewDreamGoal creates a new dream goal.
func NewDreamGoal(userID, title, description, category string) *DreamGoal {
	now := time.Now()
	return &DreamGoal{
		ID:          uuid.New().String(),
		UserID:      userID,
		Title:       title,
		Description: description,
		Category:    category,
		Status:      GoalStatusActive,
		Milestones:  []Milestone{},
		CreatedAt:   now,
		UpdatedAt:   now,
	}
}