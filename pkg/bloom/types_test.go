// Package bloom provides core domain types for the Bloom manifestation app.
package bloom

import (
	"context"
	"testing"
	"time"
)

func TestNewVisionBoard(t *testing.T) {
	userID := "user-123"
	name := "My 2025 Vision"

	board := NewVisionBoard(userID, name)

	if board.ID == "" {
		t.Error("VisionBoard should have an ID")
	}
	if board.UserID != userID {
		t.Errorf("VisionBoard UserID = %q, want %q", board.UserID, userID)
	}
	if board.Name != name {
		t.Errorf("VisionBoard Name = %q, want %q", board.Name, name)
	}
	if len(board.Sections) != 5 {
		t.Errorf("VisionBoard should have 5 default sections, got %d", len(board.Sections))
	}
	if board.CreatedAt.IsZero() {
		t.Error("VisionBoard CreatedAt should be set")
	}
	if board.UpdatedAt.IsZero() {
		t.Error("VisionBoard UpdatedAt should be set")
	}
}

func TestDefaultSections(t *testing.T) {
	sections := defaultSections()

	if len(sections) != 5 {
		t.Errorf("Expected 5 default sections, got %d", len(sections))
	}

	expectedTitles := []string{
		"Health & Wellness",
		"Wealth & Abundance",
		"Love & Relationships",
		"Career & Purpose",
		"Spirituality & Growth",
	}

	for i, section := range sections {
		if section.Title != expectedTitles[i] {
			t.Errorf("Section %d title = %q, want %q", i, section.Title, expectedTitles[i])
		}
		if section.Color == "" {
			t.Errorf("Section %d should have a color", i)
		}
		if section.Items == nil {
			t.Errorf("Section %d Items should be initialized", i)
		}
	}
}

func TestNewAffirmation(t *testing.T) {
	userID := "user-123"
	text := "I am abundant and prosperous"
	category := "wealth"
	schedule := "0 7 * * *"

	aff := NewAffirmation(userID, text, category, schedule)

	if aff.ID == "" {
		t.Error("Affirmation should have an ID")
	}
	if aff.UserID != userID {
		t.Errorf("Affirmation UserID = %q, want %q", aff.UserID, userID)
	}
	if aff.Text != text {
		t.Errorf("Affirmation Text = %q, want %q", aff.Text, text)
	}
	if aff.Category != category {
		t.Errorf("Affirmation Category = %q, want %q", aff.Category, category)
	}
	if aff.Schedule != schedule {
		t.Errorf("Affirmation Schedule = %q, want %q", aff.Schedule, schedule)
	}
	if !aff.Active {
		t.Error("Affirmation should be active by default")
	}
	if aff.CreatedAt.IsZero() {
		t.Error("Affirmation CreatedAt should be set")
	}
	if aff.UpdatedAt.IsZero() {
		t.Error("Affirmation UpdatedAt should be set")
	}
}

func TestNewGratitudeEntry(t *testing.T) {
	userID := "user-123"
	text := "I'm grateful for my health"
	tags := []string{"health", "morning"}

	entry := NewGratitudeEntry(userID, text, tags)

	if entry.ID == "" {
		t.Error("GratitudeEntry should have an ID")
	}
	if entry.UserID != userID {
		t.Errorf("GratitudeEntry UserID = %q, want %q", entry.UserID, userID)
	}
	if entry.Text != text {
		t.Errorf("GratitudeEntry Text = %q, want %q", entry.Text, text)
	}
	if len(entry.Tags) != len(tags) {
		t.Errorf("GratitudeEntry Tags length = %d, want %d", len(entry.Tags), len(tags))
	}
	for i, tag := range tags {
		if entry.Tags[i] != tag {
			t.Errorf("GratitudeEntry Tags[%d] = %q, want %q", i, entry.Tags[i], tag)
		}
	}
	if entry.CreatedAt.IsZero() {
		t.Error("GratitudeEntry CreatedAt should be set")
	}
}

func TestNewDreamGoal(t *testing.T) {
	userID := "user-123"
	title := "Run a marathon"
	description := "Complete a full marathon by end of year"
	category := "health"

	goal := NewDreamGoal(userID, title, description, category)

	if goal.ID == "" {
		t.Error("DreamGoal should have an ID")
	}
	if goal.UserID != userID {
		t.Errorf("DreamGoal UserID = %q, want %q", goal.UserID, userID)
	}
	if goal.Title != title {
		t.Errorf("DreamGoal Title = %q, want %q", goal.Title, title)
	}
	if goal.Description != description {
		t.Errorf("DreamGoal Description = %q, want %q", goal.Description, description)
	}
	if goal.Category != category {
		t.Errorf("DreamGoal Category = %q, want %q", goal.Category, category)
	}
	if goal.Status != GoalStatusActive {
		t.Errorf("DreamGoal Status = %q, want %q", goal.Status, GoalStatusActive)
	}
	if goal.Milestones == nil {
		t.Error("DreamGoal Milestones should be initialized")
	}
	if goal.CreatedAt.IsZero() {
		t.Error("DreamGoal CreatedAt should be set")
	}
	if goal.UpdatedAt.IsZero() {
		t.Error("DreamGoal UpdatedAt should be set")
	}
	if goal.CompletedAt != nil {
		t.Error("DreamGoal CompletedAt should be nil for new goal")
	}
}

func TestInMemoryStore_VisionBoard(t *testing.T) {
	store := NewInMemoryStore()
	ctx := context.Background()

	board := NewVisionBoard("user-1", "Test Board")

	// Create
	if err := store.CreateVisionBoard(ctx, board); err != nil {
		t.Fatalf("CreateVisionBoard failed: %v", err)
	}

	// Get
	got, err := store.GetVisionBoard(ctx, board.ID)
	if err != nil {
		t.Fatalf("GetVisionBoard failed: %v", err)
	}
	if got.ID != board.ID {
		t.Errorf("Got board ID = %q, want %q", got.ID, board.ID)
	}

	// List
	boards, err := store.ListVisionBoards(ctx, "user-1")
	if err != nil {
		t.Fatalf("ListVisionBoards failed: %v", err)
	}
	if len(boards) != 1 {
		t.Errorf("Expected 1 board, got %d", len(boards))
	}

	// Update
	board.Name = "Updated Name"
	if err := store.UpdateVisionBoard(ctx, board); err != nil {
		t.Fatalf("UpdateVisionBoard failed: %v", err)
	}
	got, err = store.GetVisionBoard(ctx, board.ID)
	if err != nil {
		t.Fatalf("GetVisionBoard after update failed: %v", err)
	}
	if got.Name != "Updated Name" {
		t.Errorf("Board name not updated: %q", got.Name)
	}

	// Delete
	if err := store.DeleteVisionBoard(ctx, board.ID); err != nil {
		t.Fatalf("DeleteVisionBoard failed: %v", err)
	}
	_, err = store.GetVisionBoard(ctx, board.ID)
	if !IsNotFound(err) {
		t.Errorf("Expected NotFound error after delete, got %v", err)
	}
}

func TestInMemoryStore_Affirmation(t *testing.T) {
	store := NewInMemoryStore()
	ctx := context.Background()

	aff := NewAffirmation("user-1", "Test affirmation", "health", "0 7 * * *")

	// Create
	if err := store.CreateAffirmation(ctx, aff); err != nil {
		t.Fatalf("CreateAffirmation failed: %v", err)
	}

	// List active only
	affs, err := store.ListAffirmations(ctx, "user-1", true)
	if err != nil {
		t.Fatalf("ListAffirmations failed: %v", err)
	}
	if len(affs) != 1 {
		t.Errorf("Expected 1 active affirmation, got %d", len(affs))
	}

	// Deactivate and list
	aff.Active = false
	if err := store.UpdateAffirmation(ctx, aff); err != nil {
		t.Fatalf("UpdateAffirmation failed: %v", err)
	}
	affs, err = store.ListAffirmations(ctx, "user-1", true)
	if err != nil {
		t.Fatalf("ListAffirmations failed: %v", err)
	}
	if len(affs) != 0 {
		t.Errorf("Expected 0 active affirmations after deactivation, got %d", len(affs))
	}

	// List all (including inactive)
	affs, err = store.ListAffirmations(ctx, "user-1", false)
	if err != nil {
		t.Fatalf("ListAffirmations failed: %v", err)
	}
	if len(affs) != 1 {
		t.Errorf("Expected 1 total affirmation, got %d", len(affs))
	}
}

func TestInMemoryStore_GratitudeEntry(t *testing.T) {
	store := NewInMemoryStore()
	ctx := context.Background()

	entry1 := NewGratitudeEntry("user-1", "First entry", []string{"tag1"})
	// Small delay to ensure different timestamps
	time.Sleep(1 * time.Millisecond)
	entry2 := NewGratitudeEntry("user-1", "Second entry", []string{"tag2"})

	if err := store.CreateGratitudeEntry(ctx, entry1); err != nil {
		t.Fatalf("CreateGratitudeEntry failed: %v", err)
	}
	if err := store.CreateGratitudeEntry(ctx, entry2); err != nil {
		t.Fatalf("CreateGratitudeEntry failed: %v", err)
	}

	// List should return newest first
	entries, err := store.ListGratitudeEntries(ctx, "user-1", 10, 0)
	if err != nil {
		t.Fatalf("ListGratitudeEntries failed: %v", err)
	}
	if len(entries) != 2 {
		t.Errorf("Expected 2 entries, got %d", len(entries))
	}
	// Newest first
	if entries[0].Text != "Second entry" {
		t.Errorf("Expected newest first, got %q", entries[0].Text)
	}
}

func TestInMemoryStore_DreamGoal(t *testing.T) {
	store := NewInMemoryStore()
	ctx := context.Background()

	goal := NewDreamGoal("user-1", "Test Goal", "Description", "health")

	if err := store.CreateDreamGoal(ctx, goal); err != nil {
		t.Fatalf("CreateDreamGoal failed: %v", err)
	}

	goals, err := store.ListDreamGoals(ctx, "user-1", GoalStatusActive)
	if err != nil {
		t.Fatalf("ListDreamGoals failed: %v", err)
	}
	if len(goals) != 1 {
		t.Errorf("Expected 1 active goal, got %d", len(goals))
	}

	// Filter by status
	goals, err = store.ListDreamGoals(ctx, "user-1", GoalStatusCompleted)
	if err != nil {
		t.Fatalf("ListDreamGoals failed: %v", err)
	}
	if len(goals) != 0 {
		t.Errorf("Expected 0 completed goals, got %d", len(goals))
	}

	// Update status
	goal.Status = GoalStatusCompleted
	if err := store.UpdateDreamGoal(ctx, goal); err != nil {
		t.Fatalf("UpdateDreamGoal failed: %v", err)
	}
	goals, err = store.ListDreamGoals(ctx, "user-1", GoalStatusCompleted)
	if err != nil {
		t.Fatalf("ListDreamGoals failed: %v", err)
	}
	if len(goals) != 1 {
		t.Errorf("Expected 1 completed goal after update, got %d", len(goals))
	}
}

func TestInMemoryStore_UserPreferences(t *testing.T) {
	store := NewInMemoryStore()
	ctx := context.Background()

	prefs := &UserPreferences{
		UserID:              "user-1",
		Theme:               "dark",
		NotificationEnabled: true,
		DailyReminderTime:   "07:00",
		Language:            "en",
		FirstDayOfWeek:      1,
	}

	if err := store.UpsertUserPreferences(ctx, prefs); err != nil {
		t.Fatalf("UpsertUserPreferences failed: %v", err)
	}

	got, err := store.GetUserPreferences(ctx, "user-1")
	if err != nil {
		t.Fatalf("GetUserPreferences failed: %v", err)
	}
	if got.Theme != "dark" {
		t.Errorf("Theme = %q, want %q", got.Theme, "dark")
	}
	if !got.NotificationEnabled {
		t.Error("NotificationEnabled should be true")
	}
}

func TestIsNotFound(t *testing.T) {
	store := NewInMemoryStore()
	ctx := context.Background()

	_, err := store.GetVisionBoard(ctx, "nonexistent")
	if !IsNotFound(err) {
		t.Errorf("Expected IsNotFound to return true for NotFoundError")
	}

	err = nil
	if IsNotFound(err) {
		t.Errorf("Expected IsNotFound to return false for nil error")
	}
}