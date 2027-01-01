import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Page from '../components/Page';
import { useGratitude, useSyncStatus } from '../hooks/useIndexedDB';
import { useCamera, useHaptics } from '../hooks/useCapacitor';
import { staggerContainer, staggerItem } from '../components/Animations';

interface GratitudeEntry {
  id: string;
  userId: string;
  text: string;
  mood?: string;
  mediaUrls?: string[];
  date: string;
  createdAt: string;
  updatedAt: string;
}

const MOODS = ['joyful', 'peaceful', 'grateful', 'hopeful', 'inspired', 'blessed'];

const moodEmojis: Record<string, string> = {
  joyful: '😊',
  peaceful: '😌',
  grateful: '🙏',
  hopeful: '🌱',
  inspired: '✨',
  blessed: '💫',
};

export default function Gratitude() {
  const { entries, loading, error, create, update, remove } = useGratitude();
  const { status } = useSyncStatus();
  const { pickPhoto } = useCamera();
  const { impact } = useHaptics();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<GratitudeEntry | null>(null);
  const [formData, setFormData] = useState({
    text: '',
    mood: 'grateful',
    mediaUrls: '' as string,
    date: new Date().toISOString().split('T')[0],
  });

  function newEntry() {
    setEditing(null);
    setFormData({
      text: '',
      mood: 'grateful',
      mediaUrls: '',
      date: new Date().toISOString().split('T')[0],
    });
    setShowForm(true);
  }

  function editEntry(e: GratitudeEntry) {
    setEditing(e);
    setFormData({
      text: e.text,
      mood: e.mood || 'grateful',
      mediaUrls: e.mediaUrls?.join(', ') || '',
      date: e.date,
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditing(null);
    setFormData({
      text: '',
      mood: 'grateful',
      mediaUrls: '',
      date: new Date().toISOString().split('T')[0],
    });
  }

  async function saveEntry() {
    if (!formData.text.trim()) return;
    const now = new Date().toISOString();
    const data = {
      ...formData,
      userId: 'local-user',
      mediaUrls: formData.mediaUrls.split(',').map(t => t.trim()).filter(Boolean),
      createdAt: editing?.createdAt || now,
      updatedAt: now,
    };
    if (editing) {
      await update({ ...data, id: editing.id });
    } else {
      await create(data);
    }
    cancelForm();
  }

  async function deleteEntry(id: string) {
    if (!confirm('Delete this gratitude entry?')) return;
    await remove(id);
  }

  if (loading) {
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
    <Page
      title="Gratitude Journal"
      subtitle="What are you grateful for today?"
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
          <div className="card" role="dialog" aria-labelledby="gratitude-form-title" aria-modal="true">
            <div className="card-header flex items-center justify-between">
              <h3 id="gratitude-form-title" className="font-medium">{editing ? 'Edit Entry' : 'New Gratitude Entry'}</h3>
              <button onClick={cancelForm} className="btn-secondary text-sm" aria-label="Cancel">Cancel</button>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label htmlFor="gratitude-text" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">What are you grateful for?</label>
                <textarea
                  id="gratitude-text"
                  value={formData.text}
                  onChange={(e) => setFormData({ ...formData, text: e.target.value })}
                  rows={4}
                  className="input w-full"
                  placeholder="I'm grateful for the sunshine this morning, my supportive friends, and the opportunity to grow..."
                  required
                  aria-describedby="gratitude-text-hint"
                />
                <span id="gratitude-text-hint" className="sr-only">Enter your gratitude text</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="gratitude-mood" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Mood</label>
                  <select
                    id="gratitude-mood"
                    value={formData.mood}
                    onChange={(e) => setFormData({ ...formData, mood: e.target.value })}
                    className="input w-full"
                  >
                    {MOODS.map((m) => (
                      <option key={m} value={m}>{moodEmojis[m]} {m.charAt(0).toUpperCase() + m.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="gratitude-date" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Date</label>
                  <input
                    id="gratitude-date"
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="input w-full"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="gratitude-media" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Media URLs (comma-separated)</label>
                <div className="flex gap-2">
                  <input
                    id="gratitude-media"
                    type="text"
                    value={formData.mediaUrls}
                    onChange={(e) => setFormData({ ...formData, mediaUrls: e.target.value })}
                    className="input w-full flex-1"
                    placeholder="https://example.com/photo1.jpg, https://example.com/voice-note.mp3"
                    aria-describedby="media-hint"
                  />
                  <button
                    type="button"
                    onClick={async () => {
                      const photo = await pickPhoto();
                      if (photo) {
                        const newUrl = photo;
                        setFormData(prev => ({
                          ...prev,
                          mediaUrls: prev.mediaUrls ? `${prev.mediaUrls}, ${newUrl}` : newUrl
                        }));
                      }
                    }}
                    className="btn-secondary"
                    aria-label="Add photo from camera or gallery"
                  >
                    📷 Add Photo
                  </button>
                </div>
                <p id="media-hint" className="text-xs text-google-400 dark:text-gray-500 mt-1">Photo links, voice note URLs, etc.</p>
              </div>
              <button
                onClick={async () => {
                  await impact('light');
                  await saveEntry();
                }}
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
          <AnimatePresence>
            <motion.div
              initial="initial"
              animate="animate"
              variants={staggerContainer}
              className="space-y-3"
            >
              {entries.map((entry) => (
                <motion.div
                  key={entry.id}
                  variants={staggerItem}
                  className="card hover:shadow-md transition-shadow"
                  whileHover={{ y: -2, boxShadow: '0 8px 16px rgba(0,0,0,0.1)' }}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <div className="card-body">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full bg-googleWarning-100 dark:bg-googleWarning-900 flex items-center justify-center text-2xl">
                        {moodEmojis[entry.mood || 'grateful'] || '🙏'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-google-800 dark:text-gray-100 mb-2">{entry.text}</p>
                        <div className="flex items-center gap-2 flex-wrap text-sm text-google-400 dark:text-gray-500">
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-googleWarning-100 dark:bg-googleWarning-900 text-googleWarning-800 dark:text-googleWarning-200">
                            {moodEmojis[entry.mood || 'grateful']} {entry.mood}
                          </span>
                          <span className="font-mono text-xs">
                            {new Date(entry.date).toLocaleDateString()}
                          </span>
                        </div>
                        {entry.mediaUrls && entry.mediaUrls.length > 0 && (
                          <div className="mt-2 flex gap-2">
                            {entry.mediaUrls.slice(0, 3).map((url, i) => (
                              <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="text-xs text-google-500 hover:underline">
                                📎 Media {i + 1}
                              </a>
                            ))}
                            {entry.mediaUrls.length > 3 && (
                              <span className="text-xs text-google-400">+{entry.mediaUrls.length - 3} more</span>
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
                </motion.div>
              ))}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </Page>
  );
}