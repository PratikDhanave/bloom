import { useState, useEffect } from 'react';
import Page from '../components/Page';
import { getToken } from '../hooks/useAuth';

interface Milestone {
  id: string;
  title: string;
  description: string;
  due_date?: string;
  completed: boolean;
  completed_at?: string;
}

interface DreamGoal {
  id: string;
  user_id: string;
  title: string;
  description: string;
  category: string;
  status: 'active' | 'paused' | 'completed' | 'archived';
  target_date?: string;
  milestones: Milestone[];
  created_at: string;
  updated_at: string;
  completed_at?: string;
}

const CATEGORIES = ['health', 'wealth', 'love', 'career', 'spiritual'];
const STATUSES: DreamGoal['status'][] = ['active', 'paused', 'completed', 'archived'];

export default function DreamGoals() {
  const [goals, setGoals] = useState<DreamGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DreamGoal | null>(null);
  const [expandedGoal, setExpandedGoal] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'health',
    status: 'active' as DreamGoal['status'],
    target_date: '',
    milestones: [] as Milestone[],
  });
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDescription, setMilestoneDescription] = useState('');
  const [milestoneDueDate, setMilestoneDueDate] = useState('');

  useEffect(() => {
    loadGoals();
  }, []);

  async function loadGoals() {
    try {
      setLoading(true);
      const token = getToken();
      const res = await fetch('/api/dream-goals', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const data = await res.json();
        setGoals(data);
      } else {
        setGoals([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dream goals');
    } finally {
      setLoading(false);
    }
  }

  async function saveGoal() {
    try {
      const token = getToken();
      const url = editing ? `/api/dream-goals/${editing.id}` : '/api/dream-goals';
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
        await loadGoals();
        cancelForm();
      } else {
        setError('Failed to save goal');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save goal');
    }
  }

  async function deleteGoal(id: string) {
    if (!confirm('Delete this dream goal?')) return;
    try {
      const token = getToken();
      const res = await fetch(`/api/dream-goals/${id}`, {
        method: 'DELETE',
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        setGoals(prev => prev.filter(g => g.id !== id));
      } else {
        setError('Failed to delete goal');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete goal');
    }
  }

  function editGoal(g: DreamGoal) {
    setEditing(g);
    setFormData({
      title: g.title,
      description: g.description,
      category: g.category,
      status: g.status,
      target_date: g.target_date ? g.target_date.split('T')[0] : '',
      milestones: [...g.milestones],
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditing(null);
    setFormData({ title: '', description: '', category: 'health', status: 'active', target_date: '', milestones: [] });
    setMilestoneTitle('');
    setMilestoneDescription('');
    setMilestoneDueDate('');
  }

  function newGoal() {
    setEditing(null);
    setFormData({ title: '', description: '', category: 'health', status: 'active', target_date: '', milestones: [] });
    setMilestoneTitle('');
    setMilestoneDescription('');
    setMilestoneDueDate('');
    setShowForm(true);
  }

  function addMilestone() {
    if (!milestoneTitle.trim()) return;
    setFormData(prev => ({
      ...prev,
      milestones: [...prev.milestones, {
        id: crypto.randomUUID(),
        title: milestoneTitle,
        description: milestoneDescription,
        due_date: milestoneDueDate || undefined,
        completed: false,
      }],
    }));
    setMilestoneTitle('');
    setMilestoneDescription('');
    setMilestoneDueDate('');
  }

  function toggleMilestone(goalId: string, milestoneId: string) {
    setGoals(prev => prev.map(g => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        milestones: g.milestones.map(m => {
          if (m.id !== milestoneId) return m;
          return {
            ...m,
            completed: !m.completed,
            completed_at: !m.completed ? new Date().toISOString() : undefined,
          };
        }),
      };
    }));
  }

  function removeMilestone(goalId: string, milestoneId: string) {
    setGoals(prev => prev.map(g => {
      if (g.id !== goalId) return g;
      return {
        ...g,
        milestones: g.milestones.filter(m => m.id !== milestoneId),
      };
    }));
  }

  const categoryIcons: Record<string, string> = {
    health: '💚',
    wealth: '💰',
    love: '❤️',
    career: '💼',
    spiritual: '🕊️',
  };

  const statusColors: Record<string, { bg: string; text: string; dot: string }> = {
    active: { bg: 'bg-google-100 dark:bg-google-900', text: 'text-google-800 dark:text-google-200', dot: 'bg-google-500' },
    paused: { bg: 'bg-googleWarning-100 dark:bg-googleWarning-900', text: 'text-googleWarning-800 dark:text-googleWarning-200', dot: 'bg-googleWarning-500' },
    completed: { bg: 'bg-googleSuccess-100 dark:bg-googleSuccess-900', text: 'text-googleSuccess-800 dark:text-googleSuccess-200', dot: 'bg-googleSuccess-500' },
    archived: { bg: 'bg-google-100 dark:bg-gray-700', text: 'text-google-400 dark:text-gray-400', dot: 'bg-google-400' },
  };

  const categoryColors: Record<string, string> = {
    health: '#4caf50',
    wealth: '#ffab00',
    love: '#f44336',
    career: '#4285f4',
    spiritual: '#9c27b0',
  };

  if (loading) {
    return (
      <Page title="Dream Goals" subtitle="Turn dreams into reality">
        <div className="card">
          <div className="card-body text-center py-8">
            <div className="inline-block animate-pulse text-sm text-google-400 dark:text-gray-500">
              Loading dream goals…
            </div>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Dream Goals" subtitle="Break down big dreams into achievable milestones">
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
              <h3 className="font-medium">{editing ? 'Edit Dream Goal' : 'New Dream Goal'}</h3>
              <button onClick={cancelForm} className="btn-secondary text-sm">Cancel</button>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label className="block text-sm font-medium text-google-700 mb-1">Goal Title</label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  placeholder="Run a marathon, Buy a home, Start a business..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-google-700 mb-1">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  placeholder="Describe your dream in detail..."
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  <label className="block text-sm font-medium text-google-700 mb-1">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as DreamGoal['status'] })}
                    className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-google-700 mb-1">Target Date</label>
                  <input
                    type="date"
                    value={formData.target_date}
                    onChange={(e) => setFormData({ ...formData, target_date: e.target.value })}
                    className="w-full px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                  />
                </div>
              </div>

              {/* Milestones */}
              <div>
                <h4 className="font-medium text-google-700 mb-3">Milestones</h4>
                <div className="space-y-3 mb-4">
                  {formData.milestones.map((m, i) => (
                    <div key={m.id} className="flex gap-2 p-3 bg-google-50 dark:bg-gray-800 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-google-800 dark:text-gray-100">{m.title}</p>
                        {m.description && <p className="text-sm text-google-500 dark:text-gray-400">{m.description}</p>}
                        {m.due_date && <p className="text-xs text-google-400 dark:text-gray-500">Due: {m.due_date}</p>}
                      </div>
                      <button
                        onClick={() => {
                          const newMilestones = [...formData.milestones];
                          newMilestones.splice(i, 1);
                          setFormData({ ...formData, milestones: newMilestones });
                        }}
                        className="btn-secondary text-sm self-start"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="space-y-2 p-3 border border-dashed border-google-300 dark:border-gray-600 rounded-lg">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <input
                      type="text"
                      value={milestoneTitle}
                      onChange={(e) => setMilestoneTitle(e.target.value)}
                      placeholder="Milestone title"
                      className="px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                    />
                    <input
                      type="text"
                      value={milestoneDescription}
                      onChange={(e) => setMilestoneDescription(e.target.value)}
                      placeholder="Description (optional)"
                      className="px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                    />
                    <input
                      type="date"
                      value={milestoneDueDate}
                      onChange={(e) => setMilestoneDueDate(e.target.value)}
                      className="px-3 py-2 border border-google-300 rounded-md text-google-800 dark:bg-gray-800 dark:border-gray-600 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-google-500"
                    />
                  </div>
                  <button type="button" onClick={addMilestone} className="btn-secondary text-sm">
                    + Add Milestone
                  </button>
                </div>
              </div>

              <button
                onClick={saveGoal}
                className="btn-primary w-full sm:w-auto"
              >
                {editing ? 'Save Changes' : 'Create Dream Goal'}
              </button>
            </div>
          </div>
        )}

        {!showForm && (
          <button onClick={newGoal} className="btn-primary">
            + Add Dream Goal
          </button>
        )}

        {/* Goals List */}
        {goals.length === 0 && !showForm && (
          <div className="card">
            <div className="card-body text-center py-12">
              <span className="text-6xl block mb-4">🎯</span>
              <h3 className="font-medium text-google-800 dark:text-gray-100 mb-2">No dream goals yet</h3>
              <p className="text-google-400 dark:text-gray-500 mb-4">Dream big, start small. Create your first dream goal today.</p>
              <button onClick={newGoal} className="btn-primary">Create Dream Goal</button>
            </div>
          </div>
        )}

        {goals.length > 0 && (
          <div className="space-y-4">
            {goals.map((goal) => {
              const s = statusColors[goal.status];
              const catColor = categoryColors[goal.category] || '#4285f4';
              const completedMilestones = goal.milestones.filter(m => m.completed).length;
              const totalMilestones = goal.milestones.length;
              const progress = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0;
              const isExpanded = expandedGoal === goal.id;

              return (
                <div key={goal.id} className="card hover:shadow-md transition-shadow">
                  <div className="card-body">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-14 h-14 rounded-2xl flex items-center justify-center text-3xl"
                        style={{ backgroundColor: `${catColor}20` }}>
                        {categoryIcons[goal.category] || '🎯'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-2">
                          <h3 className="font-semibold text-google-800 dark:text-gray-100">{goal.title}</h3>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${s.bg} ${s.text}`}>
                            {goal.status.charAt(0).toUpperCase() + goal.status.slice(1)}
                          </span>
                        </div>
                        {goal.description && (
                          <p className="text-google-600 dark:text-gray-400 mb-2 line-clamp-2">{goal.description}</p>
                        )}
                        <div className="flex items-center gap-4 text-sm text-google-400 dark:text-gray-500">
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: catColor }}></span>
                            {goal.category}
                          </span>
                          {goal.target_date && (
                            <span className="flex items-center gap-1">📅 {goal.target_date}</span>
                          )}
                          {totalMilestones > 0 && (
                            <span>{completedMilestones}/{totalMilestones} milestones</span>
                          )}
                        </div>
                        {totalMilestones > 0 && (
                          <div className="mt-2 w-full bg-google-100 dark:bg-gray-700 rounded-full h-2">
                            <div
                              className="h-2 rounded-full transition-all duration-300"
                              style={{
                                width: `${progress}%`,
                                backgroundColor: catColor,
                              }}
                            ></div>
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-2">
                        <button
                          onClick={() => setExpandedGoal(isExpanded ? null : goal.id)}
                          className="btn-secondary text-sm"
                        >
                          {isExpanded ? 'Collapse' : 'Expand'}
                        </button>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => editGoal(goal)}
                            className="btn-secondary text-sm"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteGoal(goal.id)}
                            className="btn-secondary text-sm text-googleDanger-600 hover:bg-googleDanger-50"
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expanded Milestones */}
                    {isExpanded && goal.milestones.length > 0 && (
                      <div className="mt-4 pt-4 border-t border-google-200 dark:border-gray-700 space-y-2">
                        {goal.milestones.map((m) => (
                          <div
                            key={m.id}
                            className="flex items-center gap-3 p-3 bg-google-50 dark:bg-gray-800 rounded-lg"
                          >
                            <input
                              type="checkbox"
                              checked={m.completed}
                              onChange={() => toggleMilestone(goal.id, m.id)}
                              className="h-5 w-5 text-google-500 border-google-300 rounded focus:ring-google-500 cursor-pointer"
                            />
                            <div className="flex-1 min-w-0">
                              <p className={`font-medium ${m.completed ? 'line-through text-google-400 dark:text-gray-500' : 'text-google-800 dark:text-gray-100'}`}>
                                {m.title}
                              </p>
                              {m.description && (
                                <p className={`text-sm ${m.completed ? 'text-google-400 dark:text-gray-500' : 'text-google-500 dark:text-gray-400'}`}>
                                  {m.description}
                                </p>
                              )}
                              {m.due_date && (
                                <p className={`text-xs ${m.completed ? 'text-google-400 dark:text-gray-500' : 'text-google-500 dark:text-gray-400'}`}>
                                  Due: {m.due_date}
                                </p>
                              )}
                            </div>
                            <button
                              onClick={() => removeMilestone(goal.id, m.id)}
                              className="btn-secondary text-sm text-googleDanger-600 hover:bg-googleDanger-50"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                        {goal.milestones.length === 0 && (
                          <p className="text-sm text-google-400 dark:text-gray-500 text-center py-4">
                            No milestones yet. Edit goal to add some.
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Page>
  );
}