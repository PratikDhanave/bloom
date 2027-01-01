import { useState } from 'react';
import Page from '../components/Page';
import { usePreferences, useSyncStatus } from '../hooks/useIndexedDB';
import { useDarkMode } from '../hooks/useDarkMode';

export default function Settings() {
  const { dark, toggle } = useDarkMode();
  const { prefs, loading, update } = usePreferences();
  const { status } = useSyncStatus();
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

  function handleNotificationChange(enabled: boolean) {
    update({ notificationsEnabled: enabled });
  }

  function handleReminderTimeChange(time: string) {
    update({ reminderTime: time });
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
        const data = JSON.parse(event.target?.result as string);
        const db = await (await import('../lib/indexeddb')).getDB();

        // Import all data
        if (data.visionBoards) {
          for (const board of data.visionBoards) {
            await db.put('visionBoards', board);
          }
        }
        if (data.affirmations) {
          for (const a of data.affirmations) {
            await db.put('affirmations', a);
          }
        }
        if (data.gratitude) {
          for (const g of data.gratitude) {
            await db.put('gratitude', g);
          }
        }
        if (data.dreamGoals) {
          for (const g of data.dreamGoals) {
            await db.put('dreamGoals', g);
          }
        }
        if (data.preferences) {
          for (const p of data.preferences) {
            await db.put('preferences', p);
          }
        }

        setMessage({ type: 'success', text: 'Import successful! Please refresh the page.' });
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
          <div className={`p-4 rounded-lg ${message.type === 'success' ? 'bg-googleSuccess-50 border border-googleSuccess-200 text-googleSuccess-800' : 'bg-googleDanger-50 border border-googleDanger-200 text-googleDanger-800'}`}>
            {message.text}
          </div>
        )}

        {/* Appearance */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Appearance</h3>
          </div>
          <div className="card-body space-y-4">
            <div>
              <label className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-2">Theme</label>
              <div className="grid grid-cols-3 gap-3">
                {(['light', 'dark', 'system'] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => handleThemeChange(t)}
                    className={`p-4 rounded-lg border-2 transition-all text-center ${
                      prefs?.theme === t
                        ? 'border-google-500 bg-google-50 dark:bg-google-900'
                        : 'border-google-200 dark:border-gray-600 hover:border-google-300 dark:hover:border-gray-500'
                    }`}
                  >
                    <div className="text-2xl mb-1">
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
        </div>

        {/* Notifications */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Notifications</h3>
          </div>
          <div className="card-body space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-medium text-google-800 dark:text-gray-100">Push Notifications</p>
                <p className="text-sm text-google-400 dark:text-gray-500">Receive daily reminders and milestone alerts</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs?.notificationsEnabled ?? true}
                  onChange={(e) => handleNotificationChange(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-google-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-google-300 dark:peer-focus:ring-google-800 rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-google-500"></div>
              </label>
            </div>
            {prefs?.notificationsEnabled && (
              <div>
                <label className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">Daily Reminder Time</label>
                <input
                  type="time"
                  value={prefs?.reminderTime || '07:00'}
                  onChange={(e) => handleReminderTimeChange(e.target.value)}
                  className="input w-full max-w-xs"
                />
                <p className="text-xs text-google-400 dark:text-gray-500 mt-1">Time for daily affirmation and gratitude reminders</p>
              </div>
            )}
          </div>
        </div>

        {/* Language & Regional */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Language & Regional</h3>
          </div>
          <div className="card-body space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">Language</label>
                <select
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
        </div>

        {/* Data Management */}
        <div className="card">
          <div className="card-header">
            <h3 className="font-medium text-google-800 dark:text-gray-100">Data Management</h3>
          </div>
          <div className="card-body space-y-4">
            <p className="text-sm text-google-600 dark:text-gray-400">
              Your data is stored locally on your device (IndexedDB). Use the options below to export or import your data.
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="btn-secondary" onClick={exportAllData}>
                📤 Export All Data
              </button>
              <button className="btn-secondary" onClick={() => document.getElementById('import-file')?.click()}>
                📥 Import Data
              </button>
              <input
                id="import-file"
                type="file"
                accept=".json"
                className="hidden"
                onChange={handleImport}
              />
            </div>
          </div>
        </div>

        {/* About */}
        <div className="card">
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
        </div>

        {/* Save Button */}
        <div className="text-center">
          <button
            onClick={savePrefs}
            disabled={saving}
            className="btn-primary w-full sm:w-auto"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>

        {/* Export Modal */}
        {showExportModal && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-md max-h-[80vh] overflow-auto">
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
            </div>
          </div>
        )}
      </div>
    </Page>
  );
}