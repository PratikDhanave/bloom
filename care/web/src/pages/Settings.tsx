import { useState } from 'react';
import { motion } from 'framer-motion';
import Page from '../components/Page';
import { usePreferences, useSyncStatus } from '../hooks/useIndexedDB';
import { useDarkMode } from '../hooks/useDarkMode';
import { useNotifications } from '../hooks/useNotifications';
import { getCurrentUser } from '../hooks/useAuth';
import { staggerContainer, staggerItem } from '../components/Animations';

// Validation schemas for import data (matching IndexedDB types)
interface ImportVisionBoard {
  id: string;
  userId: string;
  title: string;
  description: string;  // Required in DB schema
  sections: Array<{
    id: string;
    title: string;
    color: string;  // Required in DB schema
    position: number;  // Required in DB schema
    items: Array<{
      id: string;
      sectionId: string;  // Required in DB schema
      type: 'text' | 'image' | 'goal' | 'affirmation';  // DB has 4 types
      content: string;
      position: number;  // Required in DB schema
      style?: Record<string, string>;
      createdAt: string;
      updatedAt: string;
    }>;
    createdAt: string;
    updatedAt: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

interface ImportAffirmation {
  id: string;
  userId: string;
  text: string;
  category: string;
  active: boolean;  // DB uses 'active', not 'isActive'
  schedule?: string;
  createdAt: string;
  updatedAt: string;
}

interface ImportGratitudeEntry {
  id: string;
  userId: string;
  text: string;
  date: string;
  mood?: string;
  mediaUrls?: string[];
  createdAt: string;
  updatedAt: string;
}

interface ImportDreamGoal {
  id: string;
  userId: string;
  title: string;
  description: string;  // Required in DB schema
  category: string;  // Required in DB schema
  targetDate?: string;
  status: 'active' | 'paused' | 'completed' | 'archived';  // DB status values
  milestones: Array<{
    id: string;
    goalId: string;  // Required in DB schema
    title: string;
    description?: string;
    completed: boolean;
    targetDate?: string;
    completedAt?: string;
    position: number;  // Required in DB schema
  }>;
  progress: number;
  createdAt: string;
  updatedAt: string;
}

interface ImportPreferences {
  userId: string;
  theme: 'light' | 'dark' | 'system';
  notificationsEnabled: boolean;
  reminderTime: string;
  language: string;
  createdAt: string;
  updatedAt: string;
}

interface ImportData {
  visionBoards?: ImportVisionBoard[];
  affirmations?: ImportAffirmation[];
  gratitude?: ImportGratitudeEntry[];
  dreamGoals?: ImportDreamGoal[];
  preferences?: ImportPreferences[];
  exportedAt?: string;
  version?: string;
}

function getCurrentUserId(): string {
  const user = getCurrentUser();
  return user?.email || 'local-user';
}

function validateAndSanitizeVisionBoard(board: any, userId: string): ImportVisionBoard | null {
  if (!board || typeof board !== 'object') return null;
  if (!board.id || !board.userId || !board.title || !Array.isArray(board.sections)) return null;
  if (board.userId !== userId) return null; // Only import user's own data

  const sanitizedSections = board.sections
    .filter((s: any) => s && s.id && s.title && typeof s.position === 'number' && Array.isArray(s.items))
    .map((s: any) => ({
      id: s.id,
      title: s.title,
      color: typeof s.color === 'string' ? s.color : '#4285f4',
      position: s.position,
      items: s.items
        .filter((i: any) => i && i.id && i.sectionId && i.type && i.content && typeof i.position === 'number')
        .map((i: any) => ({
          id: i.id,
          sectionId: i.sectionId,
          type: ['text', 'image', 'goal', 'affirmation'].includes(i.type) ? i.type : 'text',
          content: i.content,
          position: i.position,
          style: i.style && typeof i.style === 'object' ? i.style : undefined,
          createdAt: i.createdAt || new Date().toISOString(),
          updatedAt: i.updatedAt || new Date().toISOString(),
        }))
        .filter((i: any) => i.content && i.sectionId && i.position !== undefined), // Must have required fields
      createdAt: s.createdAt || new Date().toISOString(),
      updatedAt: s.updatedAt || new Date().toISOString(),
    }))
    .filter((s: any) => s.items.length > 0); // Must have at least one valid item

  if (sanitizedSections.length === 0) return null; // Must have at least one valid section

  return {
    id: board.id,
    userId: userId,
    title: board.title,
    description: typeof board.description === 'string' ? board.description : '',
    sections: sanitizedSections,
    createdAt: board.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function validateAndSanitizeAffirmation(aff: any, userId: string): ImportAffirmation | null {
  if (!aff || typeof aff !== 'object') return null;
  if (!aff.id || !aff.userId || !aff.text || !aff.category || typeof aff.active !== 'boolean') return null;
  if (aff.userId !== userId) return null;

  return {
    id: aff.id,
    userId: userId,
    text: aff.text,
    category: aff.category,
    active: aff.active,
    schedule: typeof aff.schedule === 'string' ? aff.schedule : undefined,
    createdAt: aff.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function validateAndSanitizeGratitude(entry: any, userId: string): ImportGratitudeEntry | null {
  if (!entry || typeof entry !== 'object') return null;
  if (!entry.id || !entry.userId || !entry.text || !entry.date) return null;
  if (entry.userId !== userId) return null;

  // Validate date format
  const date = new Date(entry.date);
  if (isNaN(date.getTime())) return null;

  return {
    id: entry.id,
    userId: userId,
    text: entry.text,
    date: entry.date,
    mood: typeof entry.mood === 'string' ? entry.mood : undefined,
    mediaUrls: Array.isArray(entry.mediaUrls) ? entry.mediaUrls.filter((u: any) => typeof u === 'string') : undefined,
    createdAt: entry.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function validateAndSanitizeDreamGoal(goal: any, userId: string): ImportDreamGoal | null {
  if (!goal || typeof goal !== 'object') return null;
  if (!goal.id || !goal.userId || !goal.title || !goal.status || typeof goal.progress !== 'number') return null;
  if (goal.userId !== userId) return null;
  if (!['active', 'paused', 'completed', 'archived'].includes(goal.status)) return null;

  const sanitizedMilestones = Array.isArray(goal.milestones)
    ? goal.milestones
        .filter((m: any) => m && m.id && m.goalId && m.title && typeof m.completed === 'boolean' && typeof m.position === 'number')
        .map((m: any) => ({
          id: m.id,
          goalId: m.goalId,
          title: m.title,
          description: typeof m.description === 'string' ? m.description : undefined,
          completed: m.completed,
          targetDate: typeof m.targetDate === 'string' ? m.targetDate : undefined,
          completedAt: typeof m.completedAt === 'string' ? m.completedAt : undefined,
          position: m.position,
        }))
    : [];

  return {
    id: goal.id,
    userId: userId,
    title: goal.title,
    description: typeof goal.description === 'string' ? goal.description : '',
    category: typeof goal.category === 'string' ? goal.category : '',
    targetDate: typeof goal.targetDate === 'string' ? goal.targetDate : undefined,
    status: goal.status,
    milestones: sanitizedMilestones,
    progress: Math.max(0, Math.min(100, goal.progress)),
    createdAt: goal.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

function validateAndSanitizePreferences(prefs: any, userId: string): ImportPreferences | null {
  if (!prefs || typeof prefs !== 'object') return null;
  if (!prefs.userId || prefs.userId !== userId) return null;
  if (!['light', 'dark', 'system'].includes(prefs.theme)) return null;
  if (typeof prefs.notificationsEnabled !== 'boolean') return null;
  if (!prefs.reminderTime || !prefs.language) return null;

  return {
    userId: userId,
    theme: prefs.theme,
    notificationsEnabled: prefs.notificationsEnabled,
    reminderTime: prefs.reminderTime,
    language: prefs.language,
    createdAt: prefs.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export default function Settings() {
  const { dark, toggle } = useDarkMode();
  const { prefs, loading, update } = usePreferences();
  const { status } = useSyncStatus();
  const { permission, supported, enabled, reminders, requestPermission, setEnabled, updateReminders, testNotification } = useNotifications();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [exportData, setExportData] = useState<string>('');

  function handleThemeChange(theme: 'light' | 'dark' | 'system') {
    update({ theme });
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      if (!dark) toggle();
    } else if (dark) {
      toggle();
    }
  }

  async function savePrefs() {
    try {
      setSaving(true);
      await update(prefs!);
      setMessage({ type: 'success', text: 'Settings saved successfully!' });
      setTimeout(() => setMessage(null), 3000);
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  }

  function handleLanguageChange(language: string) {
    update({ language });
  }

  async function exportAllData() {
    try {
      // Get all data from IndexedDB
      const db = await (await import('../lib/indexeddb')).getDB();
      const [visionBoards, affirmations, gratitude, dreamGoals, preferences] = await Promise.all([
        db.getAll('visionBoards'),
        db.getAll('affirmations'),
        db.getAll('gratitude'),
        db.getAll('dreamGoals'),
        db.getAll('preferences'),
      ]);

      const data = {
        visionBoards,
        affirmations,
        gratitude,
        dreamGoals,
        preferences,
        exportedAt: new Date().toISOString(),
        version: '0.1.0',
      };
      const json = JSON.stringify(data, null, 2);
      setExportData(json);
      setShowExportModal(true);
    } catch (err) {
      setMessage({ type: 'error', text: 'Export failed: ' + (err instanceof Error ? err.message : 'Unknown error') });
    }
  }

  function downloadExport() {
    const blob = new Blob([exportData], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bloom-backup-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setShowExportModal(false);
  }

  function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const rawData = JSON.parse(event.target?.result as string);
        const db = await (await import('../lib/indexeddb')).getDB();
        const userId = getCurrentUserId();

        // Validate and sanitize all imported data
        const validatedData: ImportData = {
          visionBoards: [],
          affirmations: [],
          gratitude: [],
          dreamGoals: [],
          preferences: [],
        };

        let importedCount = 0;
        let skippedCount = 0;

        if (Array.isArray(rawData.visionBoards)) {
          for (const board of rawData.visionBoards) {
            const validated = validateAndSanitizeVisionBoard(board, userId);
            if (validated) {
              validatedData.visionBoards!.push(validated);
              importedCount++;
            } else {
              skippedCount++;
            }
          }
        }

        if (Array.isArray(rawData.affirmations)) {
          for (const aff of rawData.affirmations) {
            const validated = validateAndSanitizeAffirmation(aff, userId);
            if (validated) {
              validatedData.affirmations!.push(validated);
              importedCount++;
            } else {
              skippedCount++;
            }
          }
        }

        if (Array.isArray(rawData.gratitude)) {
          for (const entry of rawData.gratitude) {
            const validated = validateAndSanitizeGratitude(entry, userId);
            if (validated) {
              validatedData.gratitude!.push(validated);
              importedCount++;
            } else {
              skippedCount++;
            }
          }
        }

        if (Array.isArray(rawData.dreamGoals)) {
          for (const goal of rawData.dreamGoals) {
            const validated = validateAndSanitizeDreamGoal(goal, userId);
            if (validated) {
              validatedData.dreamGoals!.push(validated);
              importedCount++;
            } else {
              skippedCount++;
            }
          }
        }

        if (Array.isArray(rawData.preferences)) {
          for (const pref of rawData.preferences) {
            const validated = validateAndSanitizePreferences(pref, userId);
            if (validated) {
              validatedData.preferences!.push(validated);
              importedCount++;
            } else {
              skippedCount++;
            }
          }
        }

        // Import validated data
        if (validatedData.visionBoards!.length > 0) {
          for (const board of validatedData.visionBoards!) {
            await db.put('visionBoards', board);
          }
        }
        if (validatedData.affirmations!.length > 0) {
          for (const aff of validatedData.affirmations!) {
            await db.put('affirmations', aff);
          }
        }
        if (validatedData.gratitude!.length > 0) {
          for (const entry of validatedData.gratitude!) {
            await db.put('gratitude', entry);
          }
        }
        if (validatedData.dreamGoals!.length > 0) {
          for (const goal of validatedData.dreamGoals!) {
            await db.put('dreamGoals', goal);
          }
        }
        if (validatedData.preferences!.length > 0) {
          for (const pref of validatedData.preferences!) {
            await db.put('preferences', pref);
          }
        }

        const msg = skippedCount > 0
          ? `Import successful! ${importedCount} items imported, ${skippedCount} invalid items skipped. Please refresh the page.`
          : `Import successful! ${importedCount} items imported. Please refresh the page.`;
        setMessage({ type: 'success', text: msg });
        setTimeout(() => window.location.reload(), 2000);
      } catch (err) {
        setMessage({ type: 'error', text: 'Import failed: ' + (err instanceof Error ? err.message : 'Invalid file') });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  }

  if (loading) {
    return (
      <Page title="Settings" subtitle="Customize your Bloom experience">
        <div className="card">
          <div className="card-body text-center py-8">
            <div className="inline-block animate-pulse text-sm text-google-400 dark:text-gray-500">
              Loading settings…
            </div>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page
      title="Settings"
      subtitle="Customize your Bloom experience"
      actions={
        <div className="flex items-center gap-2">
          <span className={`text-xs px-2 py-1 rounded-full ${
            status.isOnline ? 'bg-googleSuccess-100 text-googleSuccess-700' : 'bg-googleDanger-100 text-googleDanger-700'
          }`}>
            {status.isOnline ? 'Online' : 'Offline'}
          </span>
          {status.pendingCount > 0 && (
            <span className="text-xs px-2 py-1 rounded-full bg-googleWarning-100 text-googleWarning-700">
              {status.pendingCount} pending
            </span>
          )}
        </div>
      }
    >
      <div className="space-y-6 max-w-2xl">
        {message && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.2 }}
            className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-googleSuccess-50 border border-googleSuccess-200 text-googleSuccess-800' : 'bg-googleDanger-50 border border-googleDanger-200 text-googleDanger-800'}`}
          >
            {message.text}
          </motion.div>
        )}

        <motion.div
          variants={staggerContainer}
          initial="initial"
          animate="animate"
          className="space-y-6 max-w-2xl"
        >
          {/* Appearance */}
          <motion.div variants={staggerItem} className="card">
            <div className="card-header">
              <h3 className="font-medium text-google-800 dark:text-gray-100">Appearance</h3>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-2" id="theme-label">Theme</label>
                <div role="radiogroup" aria-labelledby="theme-label" className="grid grid-cols-3 gap-3">
                  {(['light', 'dark', 'system'] as const).map((t) => (
                    <button
                      key={t}
                      role="radio"
                      aria-checked={prefs?.theme === t}
                      onClick={() => handleThemeChange(t)}
                      className={`p-4 rounded-lg border-2 transition-all text-center ${
                        prefs?.theme === t
                          ? 'border-google-500 bg-google-50 dark:bg-google-900'
                          : 'border-google-200 dark:border-gray-600 hover:border-google-300 dark:hover:border-gray-500'
                      }`}
                    >
                      <div className="text-2xl mb-1" aria-hidden="true">
                        {t === 'light' ? '☀️' : t === 'dark' ? '🌙' : '💻'}
                      </div>
                      <div className="font-medium text-google-800 dark:text-gray-100 capitalize">{t}</div>
                      <div className="text-xs text-google-400 dark:text-gray-500 mt-1">
                        {t === 'light' ? 'Always light' : t === 'dark' ? 'Always dark' : 'Match system'}
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>

        {/* Notifications */}
        <motion.div variants={staggerItem} className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Notifications</h3>
          </div>
          <div className="card-body space-y-4">
            {!supported && (
              <div className="p-4 rounded-lg bg-googleWarning-50 border border-googleWarning-200 text-googleWarning-800 text-sm">
                Push notifications are not supported in this browser.
              </div>
            )}
            {supported && (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-medium text-google-800 dark:text-gray-100">Push Notifications</p>
                    <p className="text-sm text-google-400 dark:text-gray-500">Receive daily reminders and milestone alerts</p>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={enabled}
                      onChange={(e) => setEnabled(e.target.checked)}
                      disabled={permission === 'denied'}
                      className="sr-only peer"
                    />
                    <div className={`w-11 h-6 rounded-full peer transition-all ${
                      enabled
                        ? 'bg-google-500'
                        : permission === 'denied'
                        ? 'bg-google-200 dark:bg-gray-600 opacity-50'
                        : 'bg-google-200 dark:bg-gray-600'
                    } peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-google-300 dark:peer-focus:ring-google-800 peer dark:border-gray-600 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border after:rounded-full after:h-5 after:w-5 after:transition-all`}>
                    </div>
                  </label>
                </div>

                {permission === 'default' && (
                  <div className="flex items-center gap-2">
                    <span className="text-sm text-google-600 dark:text-gray-400">Permission needed to show notifications</span>
                    <button onClick={requestPermission} className="btn-primary text-sm">
                      Enable Notifications
                    </button>
                  </div>
                )}

                {permission === 'denied' && (
                  <div className="p-3 rounded-lg bg-googleDanger-50 border border-googleDanger-200">
                    <p className="text-sm text-googleDanger-700">
                      Notifications are blocked. Please enable them in your browser settings.
                    </p>
                  </div>
                )}

                {permission === 'granted' && enabled && (
                  <div className="space-y-4 pt-2 border-t border-google-200 dark:border-gray-600">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="affirmation-time" className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">Morning Affirmation</label>
                        <input
                          id="affirmation-time"
                          type="time"
                          value={reminders.affirmationTime}
                          onChange={(e) => updateReminders({ affirmationTime: e.target.value })}
                          className="input w-full max-w-xs"
                        />
                        <p className="text-xs text-google-400 dark:text-gray-500 mt-1">Start your day with positivity</p>
                      </div>
                      <div>
                        <label htmlFor="gratitude-time" className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">Evening Gratitude</label>
                        <input
                          id="gratitude-time"
                          type="time"
                          value={reminders.gratitudeTime}
                          onChange={(e) => updateReminders({ gratitudeTime: e.target.value })}
                          className="input w-full max-w-xs"
                        />
                        <p className="text-xs text-google-400 dark:text-gray-500 mt-1">Reflect on your day</p>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={testNotification} className="btn-secondary text-sm">
                        Test Notification
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </motion.div>

        {/* Language & Regional */}
        <motion.div variants={staggerItem} className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Language & Regional</h3>
          </div>
          <div className="card-body space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="language-select" className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">Language</label>
                <select
                  id="language-select"
                  value={prefs?.language || 'en'}
                  onChange={(e) => handleLanguageChange(e.target.value)}
                  className="input w-full"
                >
                  <option value="en">English</option>
                  <option value="es">Español</option>
                  <option value="fr">Français</option>
                  <option value="de">Deutsch</option>
                  <option value="zh">中文</option>
                  <option value="ja">日本語</option>
                  <option value="ko">한국어</option>
                </select>
              </div>
            </div>
          </div>
        </motion.div>

        {/* Data Management */}
        <motion.div variants={staggerItem} className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Data Management</h3>
          </div>
          <div className="card-body space-y-4">
            <p className="text-sm text-google-600 dark:text-gray-400">
              Your data is stored locally on your device (IndexedDB). Use the options below to export or import your data.
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="btn-secondary" onClick={exportAllData} aria-label="Export all data as JSON file">
                📤 Export All Data
              </button>
              <button className="btn-secondary" onClick={() => document.getElementById('import-file')?.click()} aria-label="Import data from JSON file">
                📥 Import Data
              </button>
              <input
                id="import-file"
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImport}
                aria-label="Select JSON file to import"
              />
            </div>
          </div>
        </motion.div>

        {/* About */}
        <motion.div variants={staggerItem} className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">About</h3>
          </div>
          <div className="card-body space-y-2 text-sm text-google-600 dark:text-gray-400">
            <p>Bloom v0.1.0 — Manifestation App</p>
            <p>Built with Go, React, TypeScript, and Tailwind CSS</p>
            <p className="text-center mt-4">
              <span className="text-google-500">Made with love as a gift 💝</span>
            </p>
          </div>
        </motion.div>

        {/* Save Button */}
        <motion.div variants={staggerItem} className="text-center">
          <motion.button
            onClick={savePrefs}
            disabled={saving}
            className="btn-primary w-full sm:w-auto"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </motion.button>
        </motion.div>

        {/* Export Modal */}
        {showExportModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-md max-h-[80vh] overflow-auto"
            >
              <h3 className="text-lg font-medium mb-4">Export Complete</h3>
              <p className="text-sm text-google-600 dark:text-gray-400 mb-4">
                Your data has been exported. Click below to download the JSON file.
              </p>
              <textarea
                value={exportData}
                readOnly
                rows={10}
                className="w-full px-3 py-2 border border-google-300 dark:border-gray-600 rounded-md text-sm font-mono bg-google-50 dark:bg-gray-900 text-google-800 dark:text-gray-100 mb-4"
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowExportModal(false)} className="btn-secondary">
                  Close
                </button>
                <button onClick={downloadExport} className="btn-primary">
                  Download
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
        </motion.div>
      </div>
    </Page>
  );
}