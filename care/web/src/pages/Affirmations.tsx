import { useState, useEffect } from 'react';
import Page from '../components/Page';
import { getToken } from '../hooks/useAuth';

interface Affirmation {
  id: string;
  user_id: string;
  text: string;
  category: string;
  schedule: string;
  active: boolean;
  created_at: string;
  updated_at: string;
}

const CATEGORIES = ['health', 'wealth', 'love', 'career', 'spiritual'];

export default function Affirmations() {
  const [affirmations, setAffirmations] = useState<Affirmation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Affirmation | null>(null);
  const [formData, setFormData] = useState({
    text: '',
    category: 'health',
    schedule: '0 7 * * *',
    active: true,
  });

  useEffect(() => {
    loadAffirmations();
  }, []);

  async function loadAffirmations() {
    try {
      setLoading(true);
      const token = getToken();
      const res = await fetch('/api/affirmations', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setAffirmations(data);
      } else {
        setAffirmations([]);
      }
    } catch {
      // Ignore errors, keep empty list
    } finally {
      setLoading(false);
    }
  }

  async function saveAffirmation() {
    try {
      const token = getToken();
      const url = editing ? `/api/affirmations/${editing.id}` : '/api/affirmations';
      const method = editing ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(formData),
      });
      if (res.ok) {
        await loadAffirmations();
        cancelForm();
      } else {
        setError('Failed to save affirmation');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save affirmation');
    }
  }

  async function deleteAffirmation(id: string) {
    if (!confirm('Delete this affirmation?')) return;
    try {
      const token = getToken();
      const res = await fetch(`/api/affirmations/${id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        await loadAffirmations();
      } else {
        setError('Failed to delete affirmation');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete affirmation');
    }
  }

  function editAffirmation(a: Affirmation) {
    setEditing(a);
    setFormData({
      text: a.text,
      category: a.category,
      schedule: a.schedule,
      active: a.active,
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditing(null);
    setFormData({ text: '', category: 'health', schedule: '0 7 * * *', active: true });
  }

  function newAffirmation() {
    setEditing(null);
    setFormData({ text: '', category: 'health', schedule: '0 7 * * *', active: true });
    setShowForm(true);
  }

  const categoryIcons: Record<string, string> = {
    health: '💚',
    wealth: '💰',
    love: '❤️',
    career: '💼',
    spiritual: '🕊️',
  };

  if (loading) {
    return (
      <Page title="Affirmations" subtitle="Daily positive affirmations">
        <div className="card">
          <div className="card-body text-center py-8">
            <div className="inline-block animate-pulse text-sm text-google-400 dark:text-gray-500">
              Loading affirmations…
            </div>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Affirmations" subtitle="Program your mind for success">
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
              <h3 className="font-medium">{editing ? 'Edit Affirmation' : 'New Affirmation'}</h3>
              <button onClick={cancelForm} className="btn-secondary text-sm">Cancel</button>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label className="block text-sm font-medium text-google-700 mb-1">Affirmation Text</label>
                <textarea
                  value={formData.text}
                  onChange={(e) => setFormData({ ...formData, text: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  placeholder="I am abundant in every area of my life..."
                  required
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-google-700 mb-1">Category</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{categoryIcons[c]} {c.charAt(0).toUpperCase() + c.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-google-700 mb-1">Schedule (Cron)</label>
                  <input
                    type="text"
                    value={formData.schedule}
                    onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                    className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                    placeholder="0 7 * * *"
                  />
                  <p className="text-xs text-google-400 mt-1">e.g., 0 7 * * * = 7:00 AM daily</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="active"
                  checked={formData.active}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                  className="h-4 w-4 text-google-500 border-google-300 rounded focus:ring-google-500"
                />
                <label htmlFor="active" className="text-sm text-google-700">Active</label>
              </div>
              <button
                onClick={saveAffirmation}
                className="btn-primary w-full sm:w-auto"
              >
                {editing ? 'Save Changes' : 'Create Affirmation'}
              </button>
            </div>
          </div>
        )}

        {!showForm && (
          <button onClick={newAffirmation} className="btn-primary">
            + Add Affirmation
          </button>
        )}

        {/* Affirmations List */}
        {affirmations.length === 0 && !showForm && (
          <div className="card">
            <div className="card-body text-center py-12">
              <span className="text-6xl block mb-4">✨</span>
              <h3 className="font-medium text-google-800 dark:text-gray-100 mb-2">No affirmations yet</h3>
              <p className="text-google-400 dark:text-gray-500 mb-4">Create your first affirmation to start programming your mind for success.</p>
              <button onClick={newAffirmation} className="btn-primary">Create Affirmation</button>
            </div>
          </div>
        )}

        {affirmations.length > 0 && (
          <div className="space-y-3">
            {affirmations.map((a) => (
              <div
                key={a.id}
                className="card hover:shadow-md transition-shadow"
              >
                <div className="card-body">
                  <div className="flex items-start gap-4">
                    <div className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-2xl"
                      style={{ backgroundColor: `${a.category === 'spiritual' ? '#9c27b0' : a.category === 'health' ? '#4caf50' : a.category === 'wealth' ? '#ffab00' : a.category === 'love' ? '#f44336' : '#4285f4'}20` }}>
                      {categoryIcons[a.category] || '✨'}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-google-800 dark:text-gray-100 mb-2">{a.text}</p>
                      <div className="flex items-center gap-3 text-sm text-google-400 dark:text-gray-500">
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                          style={{
                            backgroundColor: `${a.category === 'spiritual' ? '#9c27b0' : a.category === 'health' ? '#4caf50' : a.category === 'wealth' ? '#ffab00' : a.category === 'love' ? '#f44336' : '#4285f4'}20`,
                            color: a.category === 'spiritual' ? '#9c27b0' : a.category === 'health' ? '#4caf50' : a.category === 'wealth' ? '#ffab00' : a.category === 'love' ? '#f44336' : '#4285f4',
                          }}>
                          {categoryIcons[a.category]} {a.category}
                        </span>
                        <span className="font-mono">{a.schedule}</span>
                        <span className={a.active ? 'text-googleSuccess-600' : 'text-google-400'}>
                          {a.active ? '● Active' : '○ Inactive'}
                        </span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => editAffirmation(a)}
                        className="btn-secondary text-sm"
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteAffirmation(a.id)}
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
      </div>
    </Page>
  );
}