import { useState, useEffect } from 'react';
import Page from '../components/Page';
import { getToken } from '../hooks/useAuth';

interface GratitudeEntry {
  id: string;
  user_id: string;
  text: string;
  tags: string[];
  mood: string;
  media_urls: string[];
  created_at: string;
}

const MOODS = ['joyful', 'peaceful', 'grateful', 'hopeful', 'inspired', 'blessed'];

export default function Gratitude() {
  const [entries, setEntries] = useState<GratitudeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<GratitudeEntry | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const PAGE_SIZE = 20;
  const [formData, setFormData] = useState({
    text: '',
    tags: '' as string,
    mood: 'grateful',
    media_urls: '' as string,
  });

  useEffect(() => {
    loadEntries(true);
  }, []);

  async function loadEntries(reset = false) {
    try {
      setLoading(true);
      const token = getToken();
      const offset = reset ? 0 : page * PAGE_SIZE;
      const res = await fetch(`/api/gratitude?limit=${PAGE_SIZE}&offset=${offset}`, {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        if (reset) {
          setEntries(data);
          setPage(0);
        } else {
          setEntries(prev => [...prev, ...data]);
          setPage(prev => prev + 1);
        }
        setHasMore(data.length === PAGE_SIZE);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load gratitude entries');
    } finally {
      setLoading(false);
    }
  }

  async function saveEntry() {
    try {
      const token = getToken();
      const url = editing ? `/api/gratitude/${editing.id}` : '/api/gratitude';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({
          ...formData,
          tags: formData.tags.split(',').map(t => t.trim()).filter(Boolean),
          media_urls: formData.media_urls.split(',').map(t => t.trim()).filter(Boolean),
        }),
      });
      if (res.ok) {
        await loadEntries(true);
        cancelForm();
      } else {
        setError('Failed to save entry');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save entry');
    }
  }

  async function deleteEntry(id: string) {
    if (!confirm('Delete this gratitude entry?')) return;
    try {
      const token = getToken();
      const res = await fetch(`/api/gratitude/${id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setEntries(prev => prev.filter(e => e.id !== id));
      } else {
        setError('Failed to delete entry');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete entry');
    }
  }

  function editEntry(e: GratitudeEntry) {
    setEditing(e);
    setFormData({
      text: e.text,
      tags: e.tags.join(', '),
      mood: e.mood,
      media_urls: e.media_urls.join(', '),
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditing(null);
    setFormData({ text: '', tags: '', mood: 'grateful', media_urls: '' });
  }

  function newEntry() {
    setEditing(null);
    setFormData({ text: '', tags: '', mood: 'grateful', media_urls: '' });
    setShowForm(true);
  }

  const moodEmojis: Record<string, string> = {
    joyful: '😊',
    peaceful: '😌',
    grateful: '🙏',
    hopeful: '🌱',
    inspired: '✨',
    blessed: '💫',
  };

  if (loading && entries.length === 0) {
    return (
      <Page title="Gratitude Journal" subtitle="Cultivate appreciation daily">
        <div className="card">
          <div className="card-body text-center py-8">
            <div className="inline-block animate-pulse text-sm text-google-400 dark:text-gray-500">
              Loading gratitudes…
            </div>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Gratitude Journal" subtitle="What are you grateful for today?">
      <div className="space-y-6">
        {error && (
          <div className="card border-googleDanger-200 bg-googleDanger-50">
            <div className="card-body">
              <p className="text-sm font-medium text-googleDanger-800">{error}</p>
            </div>
          </div>
        )}
        {/* Add/Edit Form */}
        {showForm && (
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-medium">{editing ? 'Edit Entry' : 'New Gratitude Entry'}</h3>
              <button onClick={cancelForm} className="btn-secondary text-sm">Cancel</button>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label className="block text-sm font-medium text-google-700 mb-1">What are you grateful for?</label>
                <textarea
                  value={formData.text}
                  onChange={(e) => setFormData({ ...formData, text: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  placeholder="I'm grateful for the sunshine this morning, my supportive friends, and the opportunity to grow..."
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-google-700 mb-1">Mood</label>
                  <select
                    value={formData.mood}
                    onChange={(e) => setFormData({ ...formData, mood: e.target.value })}
                    className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  >
                    {MOODS.map((m) => (
                      <option key={m} value={m}>{moodEmojis[m]} {m.charAt(0).toUpperCase() + m.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-google-700 mb-1">Tags (comma-separated)</label>
                  <input
                    type="text"
                    value={formData.tags}
                    onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                    className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                    placeholder="family, health, nature"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-google-700 mb-1">Media URLs (comma-separated)</label>
                <input
                  type="text"
                  value={formData.media_urls}
                  onChange={(e) => setFormData({ ...formData, media_urls: e.target.value })}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  placeholder="https://example.com/photo1.jpg, https://example.com/voice-note.mp3"
                />
                <p className="text-xs text-google-400 mt-1">Photo links, voice note URLs, etc.</p>
              </div>
              <button
                onClick={saveEntry}
                className="btn-primary w-full sm:w-auto"
              >
                {editing ? 'Save Changes' : 'Save Entry'}
              </button>
            </div>
          </div>
        )}

        {!showForm && (
          <button onClick={newEntry} className="btn-primary">
            + Add Entry
          </button>
        )}

        {/* Entries List */}
        {entries.length === 0 && !showForm && (
          <div className="card">
            <div className="card-body text-center py-12">
              <span className="text-6xl block mb-4">🙏</span>
              <h3 className="font-medium text-google-800 dark:text-gray-100 mb-2">No gratitude entries yet</h3>
              <p className="text-google-400 dark:text-gray-500 mb-4">Start your gratitude practice today. Even small things count.</p>
              <button onClick={newEntry} className="btn-primary">Write First Entry</button>
            </div>
          </div>
        )}

        {entries.length > 0 && (
          <div className="space-y-3">
            {entries.map((entry) => (
              <div
                key={entry.id}
                className="card hover:shadow-md transition-shadow"
              >
                <div className="card-body">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full bg-googleWarning-100 dark:bg-googleWarning-900 flex items-center justify-center text-2xl">
                      {moodEmojis[entry.mood] || '🙏'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-google-800 dark:text-gray-100 mb-2">{entry.text}</p>
                      <div className="flex items-center gap-2 flex-wrap text-sm text-google-400 dark:text-gray-500">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-googleWarning-100 dark:bg-googleWarning-900 text-googleWarning-800 dark:text-googleWarning-200">
                          {moodEmojis[entry.mood]} {entry.mood}
                        </span>
                        {entry.tags.map((tag) => (
                          <span key={tag} className="px-2 py-0.5 rounded-full text-xs bg-google-100 dark:bg-gray-700 text-google-600 dark:text-gray-300">
                            #{tag}
                          </span>
                        ))}
                        <span className="font-mono text-xs">
                          {new Date(entry.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      {entry.media_urls.length > 0 && (
                        <div className="mt-2 flex gap-2">
                          {entry.media_urls.slice(0, 3).map((url, i) => (
                            <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-google-500 hover:underline">
                              📎 Media {i + 1}
                            </a>
                          ))}
                          {entry.media_urls.length > 3 && (
                            <span className="text-xs text-google-400">+{entry.media_urls.length - 3} more</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => editEntry(entry)}
                        className="btn-secondary text-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteEntry(entry.id)}
                        className="btn-secondary text-sm text-googleDanger-600 hover:bg-googleDanger-50"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {hasMore && entries.length > 0 && (
          <div className="text-center">
            <button
              onClick={() => loadEntries(false)}
              disabled={loading}
              className="btn-secondary"
            >
              {loading ? 'Loading...' : 'Load More'}
            </button>
          </div>
        )}
      </div>
    </Page>
  );
}