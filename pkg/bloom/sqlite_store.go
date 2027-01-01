// Package bloom provides storage interfaces and implementations for Bloom domain types.
package bloom

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"sync"
	"time"

	_ "modernc.org/sqlite"
)

// SQLiteStore is a SQLite-backed implementation of Store.
type SQLiteStore struct {
	db     *sql.DB
	mu     sync.Mutex
	inited bool
}

// NewSQLiteStore creates a new SQLite store with the given DSN.
// The DSN should be a file path like "bloom.db" or ":memory:" for in-memory.
func NewSQLiteStore(dsn string) (*SQLiteStore, error) {
	db, err := sql.Open("sqlite", dsn)
	if err != nil {
		return nil, fmt.Errorf("open sqlite: %w", err)
	}
	s := &SQLiteStore{db: db}
	if err := s.initSchema(); err != nil {
		return nil, fmt.Errorf("init schema: %w", err)
	}
	return s, nil
}

func (s *SQLiteStore) initSchema() error {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.inited {
		return nil
	}

	schema := `
	CREATE TABLE IF NOT EXISTS vision_boards (
		id TEXT PRIMARY KEY,
		user_id TEXT NOT NULL,
		name TEXT NOT NULL,
		sections TEXT NOT NULL, -- JSON
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS affirmations (
		id TEXT PRIMARY KEY,
		user_id TEXT NOT NULL,
		text TEXT NOT NULL,
		category TEXT,
		schedule TEXT,
		active INTEGER NOT NULL DEFAULT 1,
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS gratitude_entries (
		id TEXT PRIMARY KEY,
		user_id TEXT NOT NULL,
		text TEXT NOT NULL,
		mood TEXT,
		media_urls TEXT, -- JSON array
		created_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS dream_goals (
		id TEXT PRIMARY KEY,
		user_id TEXT NOT NULL,
		title TEXT NOT NULL,
		description TEXT,
		status TEXT NOT NULL,
		target_date TEXT,
		milestones TEXT, -- JSON
		created_at TEXT NOT NULL,
		updated_at TEXT NOT NULL
	);

	CREATE TABLE IF NOT EXISTS user_preferences (
		user_id TEXT PRIMARY KEY,
		theme TEXT NOT NULL DEFAULT 'system',
		notifications_enabled INTEGER NOT NULL DEFAULT 1,
		reminder_time TEXT NOT NULL DEFAULT '09:00',
		language TEXT NOT NULL DEFAULT 'en',
		updated_at TEXT NOT NULL
	);

	CREATE INDEX IF NOT EXISTS idx_vision_boards_user ON vision_boards(user_id);
	CREATE INDEX IF NOT EXISTS idx_affirmations_user ON affirmations(user_id);
	CREATE INDEX IF NOT EXISTS idx_gratitude_user ON gratitude_entries(user_id);
	CREATE INDEX IF NOT EXISTS idx_dream_goals_user ON dream_goals(user_id);
	`

	if _, err := s.db.Exec(schema); err != nil {
		return err
	}

	s.inited = true
	return nil
}

// Close closes the database connection.
func (s *SQLiteStore) Close() error {
	return s.db.Close()
}

// Vision Board methods

func (s *SQLiteStore) CreateVisionBoard(ctx context.Context, board *VisionBoard) error {
	sectionsJSON, err := json.Marshal(board.Sections)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(ctx,
		`INSERT INTO vision_boards (id, user_id, name, sections, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
		board.ID, board.UserID, board.Name, string(sectionsJSON), board.CreatedAt.Format(time.RFC3339), board.UpdatedAt.Format(time.RFC3339))
	return err
}

func (s *SQLiteStore) GetVisionBoard(ctx context.Context, id string) (*VisionBoard, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT id, user_id, name, sections, created_at, updated_at FROM vision_boards WHERE id = ?`, id)
	return s.scanVisionBoard(row)
}

func (s *SQLiteStore) ListVisionBoards(ctx context.Context, userID string) ([]*VisionBoard, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, user_id, name, sections, created_at, updated_at FROM vision_boards WHERE user_id = ?`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var boards []*VisionBoard
	for rows.Next() {
		board, err := s.scanVisionBoard(rows)
		if err != nil {
			return nil, err
		}
		boards = append(boards, board)
	}
	return boards, rows.Err()
}

func (s *SQLiteStore) UpdateVisionBoard(ctx context.Context, board *VisionBoard) error {
	sectionsJSON, err := json.Marshal(board.Sections)
	if err != nil {
		return err
	}
	board.UpdatedAt = time.Now()
	result, err := s.db.ExecContext(ctx,
		`UPDATE vision_boards SET user_id = ?, name = ?, sections = ?, updated_at = ? WHERE id = ?`,
		board.UserID, board.Name, string(sectionsJSON), board.UpdatedAt.Format(time.RFC3339), board.ID)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) DeleteVisionBoard(ctx context.Context, id string) error {
	result, err := s.db.ExecContext(ctx, `DELETE FROM vision_boards WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) scanVisionBoard(scanner interface{ Scan(...interface{}) error }) (*VisionBoard, error) {
	var board VisionBoard
	var sectionsJSON string
	var createdAt, updatedAt string
	if err := scanner.Scan(&board.ID, &board.UserID, &board.Name, &sectionsJSON, &createdAt, &updatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if err := json.Unmarshal([]byte(sectionsJSON), &board.Sections); err != nil {
		return nil, err
	}
	board.CreatedAt, _ = time.Parse(time.RFC3339, createdAt)
	board.UpdatedAt, _ = time.Parse(time.RFC3339, updatedAt)
	return &board, nil
}

// Affirmation methods

func (s *SQLiteStore) CreateAffirmation(ctx context.Context, a *Affirmation) error {
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO affirmations (id, user_id, text, category, schedule, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
		a.ID, a.UserID, a.Text, a.Category, a.Schedule, boolToInt(a.Active), a.CreatedAt.Format(time.RFC3339), a.UpdatedAt.Format(time.RFC3339))
	return err
}

func (s *SQLiteStore) GetAffirmation(ctx context.Context, id string) (*Affirmation, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT id, user_id, text, category, schedule, active, created_at, updated_at FROM affirmations WHERE id = ?`, id)
	return s.scanAffirmation(row)
}

func (s *SQLiteStore) ListAffirmations(ctx context.Context, userID string, activeOnly bool) ([]*Affirmation, error) {
	query := `SELECT id, user_id, text, category, schedule, active, created_at, updated_at FROM affirmations WHERE user_id = ?`
	args := []interface{}{userID}
	if activeOnly {
		query += ` AND active = 1`
	}
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var affs []*Affirmation
	for rows.Next() {
		aff, err := s.scanAffirmation(rows)
		if err != nil {
			return nil, err
		}
		affs = append(affs, aff)
	}
	return affs, rows.Err()
}

func (s *SQLiteStore) UpdateAffirmation(ctx context.Context, a *Affirmation) error {
	a.UpdatedAt = time.Now()
	result, err := s.db.ExecContext(ctx,
		`UPDATE affirmations SET user_id = ?, text = ?, category = ?, schedule = ?, active = ?, updated_at = ? WHERE id = ?`,
		a.UserID, a.Text, a.Category, a.Schedule, boolToInt(a.Active), a.UpdatedAt.Format(time.RFC3339), a.ID)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) DeleteAffirmation(ctx context.Context, id string) error {
	result, err := s.db.ExecContext(ctx, `DELETE FROM affirmations WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) scanAffirmation(scanner interface{ Scan(...interface{}) error }) (*Affirmation, error) {
	var a Affirmation
	var active int
	var createdAt, updatedAt string
	if err := scanner.Scan(&a.ID, &a.UserID, &a.Text, &a.Category, &a.Schedule, &active, &createdAt, &updatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	a.Active = active == 1
	a.CreatedAt, _ = time.Parse(time.RFC3339, createdAt)
	a.UpdatedAt, _ = time.Parse(time.RFC3339, updatedAt)
	return &a, nil
}

// Gratitude Entry methods

func (s *SQLiteStore) CreateGratitudeEntry(ctx context.Context, e *GratitudeEntry) error {
	mediaURLsJSON, err := json.Marshal(e.MediaURLs)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(ctx,
		`INSERT INTO gratitude_entries (id, user_id, text, mood, media_urls, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
		e.ID, e.UserID, e.Text, e.Mood, string(mediaURLsJSON), e.CreatedAt.Format(time.RFC3339))
	return err
}

func (s *SQLiteStore) GetGratitudeEntry(ctx context.Context, id string) (*GratitudeEntry, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT id, user_id, text, mood, media_urls, created_at FROM gratitude_entries WHERE id = ?`, id)
	return s.scanGratitudeEntry(row)
}

func (s *SQLiteStore) ListGratitudeEntries(ctx context.Context, userID string, limit, offset int) ([]*GratitudeEntry, error) {
	rows, err := s.db.QueryContext(ctx,
		`SELECT id, user_id, text, mood, media_urls, created_at FROM gratitude_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?`,
		userID, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var entries []*GratitudeEntry
	for rows.Next() {
		entry, err := s.scanGratitudeEntry(rows)
		if err != nil {
			return nil, err
		}
		entries = append(entries, entry)
	}
	return entries, rows.Err()
}

func (s *SQLiteStore) DeleteGratitudeEntry(ctx context.Context, id string) error {
	result, err := s.db.ExecContext(ctx, `DELETE FROM gratitude_entries WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) scanGratitudeEntry(scanner interface{ Scan(...interface{}) error }) (*GratitudeEntry, error) {
	var e GratitudeEntry
	var mediaURLsJSON string
	var createdAt string
	if err := scanner.Scan(&e.ID, &e.UserID, &e.Text, &e.Mood, &mediaURLsJSON, &createdAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if mediaURLsJSON != "" {
		json.Unmarshal([]byte(mediaURLsJSON), &e.MediaURLs)
	}
	e.CreatedAt, _ = time.Parse(time.RFC3339, createdAt)
	return &e, nil
}

// Dream Goal methods

func (s *SQLiteStore) CreateDreamGoal(ctx context.Context, g *DreamGoal) error {
	milestonesJSON, err := json.Marshal(g.Milestones)
	if err != nil {
		return err
	}
	_, err = s.db.ExecContext(ctx,
		`INSERT INTO dream_goals (id, user_id, title, description, status, target_date, milestones, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		g.ID, g.UserID, g.Title, g.Description, g.Status, g.TargetDate, string(milestonesJSON), g.CreatedAt.Format(time.RFC3339), g.UpdatedAt.Format(time.RFC3339))
	return err
}

func (s *SQLiteStore) GetDreamGoal(ctx context.Context, id string) (*DreamGoal, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT id, user_id, title, description, status, target_date, milestones, created_at, updated_at FROM dream_goals WHERE id = ?`, id)
	return s.scanDreamGoal(row)
}

func (s *SQLiteStore) ListDreamGoals(ctx context.Context, userID string, status GoalStatus) ([]*DreamGoal, error) {
	query := `SELECT id, user_id, title, description, status, target_date, milestones, created_at, updated_at FROM dream_goals WHERE user_id = ?`
	args := []interface{}{userID}
	if status != "" {
		query += ` AND status = ?`
		args = append(args, status)
	}
	rows, err := s.db.QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var goals []*DreamGoal
	for rows.Next() {
		goal, err := s.scanDreamGoal(rows)
		if err != nil {
			return nil, err
		}
		goals = append(goals, goal)
	}
	return goals, rows.Err()
}

func (s *SQLiteStore) UpdateDreamGoal(ctx context.Context, g *DreamGoal) error {
	milestonesJSON, err := json.Marshal(g.Milestones)
	if err != nil {
		return err
	}
	g.UpdatedAt = time.Now()
	result, err := s.db.ExecContext(ctx,
		`UPDATE dream_goals SET user_id = ?, title = ?, description = ?, status = ?, target_date = ?, milestones = ?, updated_at = ? WHERE id = ?`,
		g.UserID, g.Title, g.Description, g.Status, g.TargetDate, string(milestonesJSON), g.UpdatedAt.Format(time.RFC3339), g.ID)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) DeleteDreamGoal(ctx context.Context, id string) error {
	result, err := s.db.ExecContext(ctx, `DELETE FROM dream_goals WHERE id = ?`, id)
	if err != nil {
		return err
	}
	affected, _ := result.RowsAffected()
	if affected == 0 {
		return ErrNotFound
	}
	return nil
}

func (s *SQLiteStore) scanDreamGoal(scanner interface{ Scan(...interface{}) error }) (*DreamGoal, error) {
	var g DreamGoal
	var milestonesJSON string
	var targetDate sql.NullString
	var createdAt, updatedAt string
	if err := scanner.Scan(&g.ID, &g.UserID, &g.Title, &g.Description, &g.Status, &targetDate, &milestonesJSON, &createdAt, &updatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	if targetDate.Valid {
		t, _ := time.Parse(time.RFC3339, targetDate.String)
		g.TargetDate = &t
	}
	if milestonesJSON != "" {
		json.Unmarshal([]byte(milestonesJSON), &g.Milestones)
	}
	g.CreatedAt, _ = time.Parse(time.RFC3339, createdAt)
	g.UpdatedAt, _ = time.Parse(time.RFC3339, updatedAt)
	return &g, nil
}

// User Preferences methods

func (s *SQLiteStore) GetUserPreferences(ctx context.Context, userID string) (*UserPreferences, error) {
	row := s.db.QueryRowContext(ctx,
		`SELECT user_id, theme, notifications_enabled, reminder_time, language, updated_at FROM user_preferences WHERE user_id = ?`, userID)
	return s.scanUserPreferences(row)
}

func (s *SQLiteStore) UpsertUserPreferences(ctx context.Context, p *UserPreferences) error {
	_, err := s.db.ExecContext(ctx,
		`INSERT INTO user_preferences (user_id, theme, notifications_enabled, reminder_time, language, updated_at)
		 VALUES (?, ?, ?, ?, ?, ?)
		 ON CONFLICT(user_id) DO UPDATE SET
		 theme = excluded.theme,
		 notifications_enabled = excluded.notifications_enabled,
		 reminder_time = excluded.reminder_time,
		 language = excluded.language,
		 updated_at = excluded.updated_at`,
		p.UserID, p.Theme, boolToInt(p.NotificationEnabled), p.DailyReminderTime, p.Language, time.Now().Format(time.RFC3339))
	return err
}

func (s *SQLiteStore) scanUserPreferences(scanner interface{ Scan(...interface{}) error }) (*UserPreferences, error) {
	var p UserPreferences
	var notificationsEnabled int
	var updatedAt string
	if err := scanner.Scan(&p.UserID, &p.Theme, &notificationsEnabled, &p.DailyReminderTime, &p.Language, &updatedAt); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrNotFound
		}
		return nil, err
	}
	p.NotificationEnabled = notificationsEnabled == 1
	_ = updatedAt // ignore for now, not in type
	return &p, nil
}

func boolToInt(b bool) int {
	if b {
		return 1
	}
	return 0
}