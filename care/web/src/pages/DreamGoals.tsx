import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Page from '../components/Page';
import { useDreamGoals, useSyncStatus } from '../hooks/useIndexedDB';
import { useNotifications } from '../hooks/useNotifications';
import { useHaptics } from '../hooks/useCapacitor';

interface DreamGoalMilestone {
  id: string;
  goalId: string;
  title: string;
  description?: string;
  completed: boolean;
  targetDate?: string;
  completedAt?: string;
  position: number;
}

interface DreamGoal {
  id: string;
  userId: string;
  title: string;
  description: string;
  category: string;
  status: 'active' | 'paused' | 'completed' | 'archived';
  targetDate?: string;
  milestones: DreamGoalMilestone[];
  progress: number;
  createdAt: string;
  updatedAt: string;
}

const CATEGORIES = ['health', 'wealth', 'love', 'career', 'spiritual'];
const STATUSES: DreamGoal['status'][] = ['active', 'paused', 'completed', 'archived'];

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

export default function DreamGoals() {
  const { goals, loading, error, create, update, remove } = useDreamGoals();
  const { status } = useSyncStatus();
  const { notifyMilestone, notifyGoalComplete } = useNotifications();
  const { impact, notification } = useHaptics();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<DreamGoal | null>(null);
  const [expandedGoal, setExpandedGoal] = useState<string | null>(null);
  const [prevGoals, setPrevGoals] = useState<DreamGoal[]>([]);

  // Track goal/milestone changes for notifications
  useEffect(() => {
    if (prevGoals.length > 0) {
      // Check for newly completed milestones
      for (const goal of goals) {
        const prevGoal = prevGoals.find(g => g.id === goal.id);
        if (prevGoal) {
          // Check milestones
          for (const milestone of goal.milestones) {
            const prevMilestone = prevGoal.milestones.find(m => m.id === milestone.id);
            if (prevMilestone && !prevMilestone.completed && milestone.completed) {
              notifyMilestone(goal.title, milestone.title);
            }
          }
          // Check goal completion
          if (prevGoal.status !== 'completed' && goal.status === 'completed') {
            notifyGoalComplete(goal.title);
            // Trigger haptic celebration
            notification('success');
          }
        }
      }
    }
    setPrevGoals(goals);
  }, [goals, notifyMilestone, notifyGoalComplete]);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    category: 'health',
    status: 'active' as DreamGoal['status'],
    targetDate: '',
    milestones: [] as DreamGoalMilestone[],
  });
  const [milestoneTitle, setMilestoneTitle] = useState('');
  const [milestoneDescription, setMilestoneDescription] = useState('');
  const [milestoneDueDate, setMilestoneDueDate] = useState('');

  function newGoal() {
    setEditing(null);
    setFormData({ title: '', description: '', category: 'health', status: 'active', targetDate: '', milestones: [] });
    setMilestoneTitle('');
    setMilestoneDescription('');
    setMilestoneDueDate('');
    setShowForm(true);
  }

  function editGoal(g: DreamGoal) {
    setEditing(g);
    setFormData({
      title: g.title,
      description: g.description,
      category: g.category,
      status: g.status,
      targetDate: g.targetDate || '',
      milestones: [...g.milestones],
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditing(null);
    setFormData({ title: '', description: '', category: 'health', status: 'active', targetDate: '', milestones: [] });
    setMilestoneTitle('');
    setMilestoneDescription('');
    setMilestoneDueDate('');
  }

  function addMilestone() {
    if (!milestoneTitle.trim()) return;
    const now = Date.now();
    setFormData(prev => ({
      ...prev,
      milestones: [...prev.milestones, {
        id: `ms-${now}`,
        goalId: '',
        title: milestoneTitle,
        description: milestoneDescription,
        targetDate: milestoneDueDate || undefined,
        completed: false,
        position: prev.milestones.length,
      }],
    }));
    setMilestoneTitle('');
    setMilestoneDescription('');
    setMilestoneDueDate('');
  }

  function removeMilestone(index: number) {
    setFormData(prev => ({
      ...prev,
      milestones: prev.milestones.filter((_, i) => i !== index).map((m, i) => ({ ...m, position: i })),
    }));
  }

  async function saveGoal() {
    if (!formData.title.trim()) return;
    const now = new Date().toISOString();
    const completedMilestones = formData.milestones.filter(m => m.completed).length;
    const totalMilestones = formData.milestones.length;
    const progress = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0;

    const data = {
      ...formData,
      userId: 'local-user',
      category: formData.category,
      milestones: formData.milestones.map((m, i) => ({ ...m, position: i })),
      progress,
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

  async function deleteGoal(id: string) {
    if (!confirm('Delete this dream goal?')) return;
    await remove(id);
  }

  async function toggleMilestone(goal: DreamGoal, milestoneId: string) {
    const milestone = goal.milestones.find(m => m.id === milestoneId);
    if (!milestone) return;
    const now = new Date().toISOString();
    const wasCompleted = milestone.completed;
    const updatedMilestones = goal.milestones.map(m =>
      m.id === milestoneId
        ? { ...m, completed: !m.completed, completedAt: !m.completed ? now : undefined }
        : m
    );
    const completedCount = updatedMilestones.filter(m => m.completed).length;
    const progress = updatedMilestones.length > 0 ? (completedCount / updatedMilestones.length) * 100 : 0;

    // Haptic feedback
    if (!wasCompleted) {
      await impact('medium');
      await notification('success');
    } else {
      await impact('light');
    }

    update({ ...goal, category: goal.category, milestones: updatedMilestones, progress, updatedAt: now });
  }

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
    <Page
      title="Dream Goals"
      subtitle="Break down big dreams into achievable milestones"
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
          <div className="card" role="dialog" aria-labelledby="dream-goal-form-title" aria-modal="true">
            <div className="card-header flex items-center justify-between">
              <h3 id="dream-goal-form-title" className="font-medium">{editing ? 'Edit Dream Goal' : 'New Dream Goal'}</h3>
              <button onClick={cancelForm} className="btn-secondary text-sm" aria-label="Cancel">Cancel</button>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label htmlFor="goal-title" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Goal Title</label>
                <input
                  id="goal-title"
                  type="text"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  className="input w-full"
                  placeholder="Run a marathon, Buy a home, Start a business..."
                  required
                  aria-describedby="goal-title-hint"
                />
                <span id="goal-title-hint" className="sr-only">Enter your dream goal title</span>
              </div>
              <div>
                <label htmlFor="goal-description" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Description</label>
                <textarea
                  id="goal-description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="input w-full"
                  placeholder="Describe your dream in detail..."
                  aria-describedby="goal-description-hint"
                />
                <span id="goal-description-hint" className="sr-only">Enter your dream goal description</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="goal-category" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Category</label>
                  <select
                    id="goal-category"
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="input w-full"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{categoryIcons[c]} {c.charAt(0).toUpperCase() + c.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="goal-status" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Status</label>
                  <select
                    id="goal-status"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value as DreamGoal['status'] })}
                    className="input w-full"
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>{s.charAt(0).toUpperCase() + s.slice(1)}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="goal-target-date" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Target Date</label>
                  <input
                    id="goal-target-date"
                    type="date"
                    value={formData.targetDate}
                    onChange={(e) => setFormData({ ...formData, targetDate: e.target.value })}
                    className="input w-full"
                  />
                </div>
              </div>

              {/* Milestones */}
              <div>
                <h4 className="font-medium text-google-700 dark:text-gray-200 mb-3">Milestones</h4>
                <div className="space-y-3 mb-4">
                  {formData.milestones.map((m, i) => (
                    <div key={m.id} className="flex gap-2 p-3 bg-google-50 dark:bg-gray-800 rounded-lg">
                      <div className="flex-1">
                        <p className="font-medium text-google-800 dark:text-gray-100">{m.title}</p>
                        {m.description && <p className="text-sm text-google-500 dark:text-gray-400">{m.description}</p>}
                        {m.targetDate && <p className="text-xs text-google-400 dark:text-gray-500">Due: {m.targetDate}</p>}
                      </div>
                      <button
                        onClick={() => removeMilestone(i)}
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
                      className="input"
                    />
                    <input
                      type="text"
                      value={milestoneDescription}
                      onChange={(e) => setMilestoneDescription(e.target.value)}
                      placeholder="Description (optional)"
                      className="input"
                    />
                    <input
                      type="date"
                      value={milestoneDueDate}
                      onChange={(e) => setMilestoneDueDate(e.target.value)}
                      className="input"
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
          <AnimatePresence>
            <motion.div
              initial="initial"
              animate="animate"
              variants={{ initial: {}, animate: { transition: { staggerChildren: 0.05 } } }}
              className="space-y-4"
            >
              {goals.map((goal) => {
                const s = statusColors[goal.status];
                const catColor = categoryColors[goal.category] || '#4285f4';
                const completedMilestones = goal.milestones.filter(m => m.completed).length;
                const totalMilestones = goal.milestones.length;
                const progress = goal.progress || (totalMilestones > 0 ? (completedMilestones / totalMilestones) * 100 : 0);
                const isExpanded = expandedGoal === goal.id;

                return (
                  <motion.div
                    key={goal.id}
                    variants={{
                      initial: { opacity: 0, y: 20 },
                      animate: { opacity: 1, y: 0 },
                      exit: { opacity: 0, y: -20, height: 0, margin: 0, padding: 0, overflow: 'hidden' },
                    }}
                    className="card hover:shadow-md transition-shadow"
                    whileHover={{ y: -2, boxShadow: '0 8px 16px rgba(0,0,0,0.1)' }}
                  >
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
                            {goal.targetDate && (
                              <span className="flex items-center gap-1">📅 {goal.targetDate}</span>
                            )}
                            {totalMilestones > 0 && (
                              <span>{completedMilestones}/{totalMilestones} milestones</span>
                            )}
                          </div>
                          {totalMilestones > 0 && (
                            <div className="mt-2 w-full bg-google-100 dark:bg-gray-700 rounded-full h-2">
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${progress}%` }}
                                transition={{ type: 'spring', stiffness: 100, damping: 15, duration: 0.8 }}
                                className="h-2 rounded-full"
                                style={{ backgroundColor: catColor }}
                              ></motion.div>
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
                                onChange={() => toggleMilestone(goal, m.id)}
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
                                {m.targetDate && (
                                  <p className={`text-xs ${m.completed ? 'text-google-400 dark:text-gray-500' : 'text-google-500 dark:text-gray-400'}`}>
                                    Due: {m.targetDate}
                                  </p>
                                )}
                              </div>
                              <button
                                onClick={() => {
                                  const updatedMilestones = goal.milestones.filter(mil => mil.id !== m.id);
                                  const completedCount = updatedMilestones.filter(mil => mil.completed).length;
                                  const prog = updatedMilestones.length > 0 ? (completedCount / updatedMilestones.length) * 100 : 0;
                                  update({ ...goal, milestones: updatedMilestones, progress: prog, updatedAt: new Date().toISOString() });
                                }}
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
                  </motion.div>
                );
              })}
            </motion.div>
          </AnimatePresence>
        )}
      </div>
    </Page>
  );
}