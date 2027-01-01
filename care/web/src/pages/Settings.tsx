import { useState, useEffect } from 'react';
import Page from '../components/Page';
import { getToken } from '../hooks/useAuth';
import { useDarkMode } from '../hooks/useDarkMode';

interface UserPreferences {
  user_id: string;
  theme: 'light' | 'dark' | 'system';
  notification_enabled: boolean;
  daily_reminder_time: string;
  language: string;
  first_day_of_week: number;
}

export default function Settings() {
  const { dark, toggle } = useDarkMode();
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    loadPrefs();
  }, []);

  async function loadPrefs() {
    try {
      setLoading(true);
      const token = getToken();
      const res = await fetch('/api/preferences', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setPrefs(data);
      } else {
        // Default preferences
        setPrefs({
          user_id: 'user-1',
          theme: 'system',
          notification_enabled: true,
          daily_reminder_time: '07:00',
          language: 'en',
          first_day_of_week: 0,
        });
      }
    } catch (err) {
      console.error('Failed to load preferences:', err);
    } finally {
      setLoading(false);
    }
  }

  async function savePrefs() {
    try {
      setSaving(true);
      const token = getToken();
      const res = await fetch('/api/preferences', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(prefs),
      });
      if (res.ok) {
        setMessage({ type: 'success', text: 'Settings saved successfully!' });
        setTimeout(() => setMessage(null), 3000);
      } else {
        setMessage({ type: 'error', text: 'Failed to save settings' });
      }
    } catch (err) {
      setMessage({ type: 'error', text: 'Failed to save settings' });
    } finally {
      setSaving(false);
    }
  }

  function handleThemeChange(theme: 'light' | 'dark' | 'system') {
    setPrefs(prev => prev ? { ...prev, theme } : null);
    if (theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      if (!dark) toggle();
    } else if (dark) {
      toggle();
    }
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
    <Page title="Settings" subtitle="Customize your Bloom experience">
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
                  checked={prefs?.notification_enabled ?? true}
                  onChange={(e) => setPrefs(prev => prev ? { ...prev, notification_enabled: e.target.checked } : null)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-google-200 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-google-300 dark:peer-focus:ring-google-800 rounded-full peer dark:bg-gray-600 peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all dark:border-gray-600 peer-checked:bg-google-500"></div>
              </label>
            </div>
            {prefs?.notification_enabled && (
              <div>
                <label className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">Daily Reminder Time</label>
                <input
                  type="time"
                  value={prefs?.daily_reminder_time || '07:00'}
                  onChange={(e) => setPrefs(prev => prev ? { ...prev, daily_reminder_time: e.target.value } : null)}
                  className="w-full max-w-xs px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                />
                <p className="text-xs text-google-400 mt-1">Time for daily affirmation and gratitude reminders</p>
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
                  onChange={(e) => setPrefs(prev => prev ? { ...prev, language: e.target.value } : null)}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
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
              <div>
                <label className="block text-sm font-medium text-google-700 dark:text-gray-300 mb-1">First Day of Week</label>
                <select
                  value={prefs?.first_day_of_week ?? 0}
                  onChange={(e) => setPrefs(prev => prev ? { ...prev, first_day_of_week: parseInt(e.target.value) } : null)}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                >
                  <option value={0}>Sunday</option>
                  <option value={1}>Monday</option>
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
              Your data is stored locally on your device. Use the options below to export or import your data.
            </p>
            <div className="flex flex-wrap gap-3">
              <button className="btn-secondary" onClick={exportData}>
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
      </div>
    </Page>
  );
}

function exportData() {
  const token = getToken();
  fetch('/api/vision-boards', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} })
    .then(r => r.json())
    .then(visionBoards => {
      return fetch('/api/affirmations', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} })
        .then(r => r.json())
        .then(affirmations => {
          return fetch('/api/gratitude?limit=1000', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} })
            .then(r => r.json())
            .then(gratitude => {
              return fetch('/api/dream-goals', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} })
                .then(r => r.json())
                .then(dreamGoals => {
                  return fetch('/api/preferences', { headers: token ? { 'Authorization': `Bearer ${token}` } : {} })
                    .then(r => r.json())
                    .then(preferences => {
                      const data = {
                        visionBoards,
                        affirmations,
                        gratitude,
                        dreamGoals,
                        preferences,
                        exportedAt: new Date().toISOString(),
                        version: '0.1.0',
                      };
                      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `bloom-backup-${new Date().toISOString().split('T')[0]}.json`;
                      a.click();
                      URL.revokeObjectURL(url);
                    });
                });
            });
        });
    })
    .catch(err => console.error('Export failed:', err));
}

function handleImport(e: React.ChangeEvent<HTMLInputElement>) {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = async (event) => {
    try {
      const data = JSON.parse(event.target?.result as string);
      const token = getToken();
      // Import vision boards
      if (data.visionBoards) {
        for (const board of data.visionBoards) {
          await fetch('/api/vision-boards', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
            body: JSON.stringify(board),
          });
        }
      }
      // Import affirmations
      if (data.affirmations) {
        for (const a of data.affirmations) {
          await fetch('/api/affirmations', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
            body: JSON.stringify(a),
          });
        }
      }
      // Import gratitude
      if (data.gratitude) {
        for (const g of data.gratitude) {
          await fetch('/api/gratitude', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
            body: JSON.stringify(g),
          });
        }
      }
      // Import dream goals
      if (data.dreamGoals) {
        for (const g of data.dreamGoals) {
          await fetch('/api/dream-goals', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
            body: JSON.stringify(g),
          });
        }
      }
      // Import preferences
      if (data.preferences) {
        await fetch('/api/preferences', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...(token ? { 'Authorization': `Bearer ${token}` } : {}) },
          body: JSON.stringify(data.preferences),
        });
      }
      alert('Import successful! Please refresh the page.');
      window.location.reload();
    } catch (err) {
      alert('Import failed: ' + (err instanceof Error ? err.message : 'Invalid file'));
    }
  };
  reader.readAsText(file);
  e.target.value = '';
}