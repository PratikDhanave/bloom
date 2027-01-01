import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Page from '../components/Page';
import { useAffirmations, useSyncStatus } from '../hooks/useIndexedDB';
import { staggerContainer, staggerItem } from '../components/Animations';

// Simple virtualized list component for performance
function VirtualizedList<T>({ items, renderItem, itemHeight = 120, containerHeight = 500 }: {
  items: T[];
  renderItem: (item: T, index: number) => React.ReactNode;
  itemHeight?: number;
  containerHeight?: number;
}) {
  const [scrollTop, setScrollTop] = useState(0);

  const visibleCount = Math.ceil(containerHeight / itemHeight) + 2;
  const startIndex = Math.max(0, Math.floor(scrollTop / itemHeight));
  const endIndex = Math.min(items.length, startIndex + visibleCount);

  const visibleItems = items.slice(startIndex, endIndex);
  const offsetY = startIndex * itemHeight;

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  };

  return (
    <div
      style={{ height: containerHeight, overflow: 'auto' }}
      onScroll={handleScroll}
      role="list"
      aria-label="Affirmations list"
    >
      <div style={{ height: items.length * itemHeight, position: 'relative' }}>
        <div style={{ transform: `translateY(${offsetY}px)` }}>
          {visibleItems.map((item, index) => (
            <div key={startIndex + index} style={{ height: itemHeight }}>
              {renderItem(item, startIndex + index)}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

interface Affirmation {
  id: string;
  userId: string;
  text: string;
  category: string;
  active: boolean;
  schedule?: string;
  createdAt: string;
  updatedAt: string;
}

const CATEGORIES = ['health', 'wealth', 'love', 'career', 'spiritual'];

const categoryIcons: Record<string, string> = {
  health: '💚',
  wealth: '💰',
  love: '❤️',
  career: '💼',
  spiritual: '🕊️',
};

const categoryColors: Record<string, string> = {
  health: '#4caf50',
  wealth: '#ffab00',
  love: '#f44336',
  career: '#4285f4',
  spiritual: '#9c27b0',
};

export default function Affirmations() {
  const { affirmations, loading, error, create, update, remove } = useAffirmations();
  const { status } = useSyncStatus();
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Affirmation | null>(null);
  const [formData, setFormData] = useState({
    text: '',
    category: 'health',
    schedule: '0 7 * * *',
    active: true,
  });
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const filteredAffirmations = filterCategory === 'all'
    ? affirmations
    : affirmations.filter(a => a.category === filterCategory);

  function newAffirmation() {
    setEditing(null);
    setFormData({ text: '', category: 'health', schedule: '0 7 * * *', active: true });
    setShowForm(true);
  }

  function editAffirmation(a: Affirmation) {
    setEditing(a);
    setFormData({
      text: a.text,
      category: a.category,
      schedule: a.schedule || '0 7 * * *',
      active: a.active,
    });
    setShowForm(true);
  }

  function cancelForm() {
    setShowForm(false);
    setEditing(null);
    setFormData({ text: '', category: 'health', schedule: '0 7 * * *', active: true });
  }

  async function saveAffirmation() {
    if (!formData.text.trim()) return;
    const now = new Date().toISOString();
    const data = {
      ...formData,
      userId: 'local-user',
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

  async function deleteAffirmation(id: string) {
    if (!confirm('Delete this affirmation?')) return;
    await remove(id);
  }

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
    <Page
      title="Affirmations"
      subtitle="Program your mind for success"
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

        {/* Filter Tabs */}
        <div className="card">
          <div className="card-body">
            <div role="tablist" aria-label="Filter affirmations by category" className="flex flex-wrap gap-2">
              <button
                role="tab"
                aria-selected={filterCategory === 'all'}
                onClick={() => setFilterCategory('all')}
                className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                  filterCategory === 'all'
                    ? 'bg-google-500 text-white'
                    : 'bg-google-100 text-google-700 hover:bg-google-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                All
              </button>
              {CATEGORIES.map(cat => (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={filterCategory === cat}
                  onClick={() => setFilterCategory(cat)}
                  className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                    filterCategory === cat
                      ? 'bg-google-500 text-white'
                      : 'bg-google-100 text-google-700 hover:bg-google-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                  }`}
                >
                  {categoryIcons[cat]} {cat.charAt(0).toUpperCase() + cat.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Add/Edit Form */}
        {showForm && (
          <div className="card" role="dialog" aria-labelledby="affirmation-form-title" aria-modal="true">
            <div className="card-header flex items-center justify-between">
              <h3 id="affirmation-form-title" className="font-medium">{editing ? 'Edit Affirmation' : 'New Affirmation'}</h3>
              <button onClick={cancelForm} className="btn-secondary text-sm" aria-label="Cancel">Cancel</button>
            </div>
            <div className="card-body space-y-4">
              <div>
                <label htmlFor="affirmation-text" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Affirmation Text</label>
                <textarea
                  id="affirmation-text"
                  value={formData.text}
                  onChange={(e) => setFormData({ ...formData, text: e.target.value })}
                  rows={3}
                  className="input w-full"
                  placeholder="I am abundant in every area of my life..."
                  required
                  aria-describedby="affirmation-text-hint"
                />
                <span id="affirmation-text-hint" className="sr-only">Enter your affirmation text</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="affirmation-category" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Category</label>
                  <select
                    id="affirmation-category"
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
                  <label htmlFor="affirmation-schedule" className="block text-sm font-medium text-google-700 dark:text-gray-200 mb-1">Schedule (Cron)</label>
                  <input
                    id="affirmation-schedule"
                    type="text"
                    value={formData.schedule}
                    onChange={(e) => setFormData({ ...formData, schedule: e.target.value })}
                    className="input w-full"
                    placeholder="0 7 * * *"
                    aria-describedby="schedule-hint"
                  />
                  <p id="schedule-hint" className="text-xs text-google-400 dark:text-gray-500 mt-1">e.g., 0 7 * * * = 7:00 AM daily</p>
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
                <label htmlFor="active" className="text-sm text-google-700 dark:text-gray-200">Active</label>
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
        {filteredAffirmations.length === 0 && !showForm && (
          <div className="card">
            <div className="card-body text-center py-12">
              <span className="text-6xl block mb-4">✨</span>
              <h3 className="font-medium text-google-800 dark:text-gray-100 mb-2">No affirmations yet</h3>
              <p className="text-google-400 dark:text-gray-500 mb-4">
                {filterCategory !== 'all' ? `No affirmations in ${filterCategory} category.` : 'Create your first affirmation to start programming your mind for success.'}
              </p>
              <button onClick={newAffirmation} className="btn-primary">Create Affirmation</button>
            </div>
          </div>
        )}

        {filteredAffirmations.length > 0 && (
          filteredAffirmations.length > 20 ? (
            // Virtualized list for large datasets
            <VirtualizedList
              items={filteredAffirmations}
              itemHeight={140}
              containerHeight={500}
              renderItem={(a) => (
                <motion.div
                  variants={staggerItem}
                  className="card hover:shadow-md transition-shadow"
                  whileHover={{ y: -2, boxShadow: '0 8px 16px rgba(0,0,0,0.1)' }}
                  initial="initial"
                  animate="animate"
                  exit="exit"
                >
                  <div className="card-body">
                    <div className="flex items-start gap-4">
                      <div className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-2xl"
                        style={{ backgroundColor: `${categoryColors[a.category] || '#4285f4'}20` }}>
                        {categoryIcons[a.category] || '✨'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-google-800 dark:text-gray-100 mb-2">{a.text}</p>
                        <div className="flex items-center gap-3 text-sm text-google-400 dark:text-gray-500">
                          <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                            style={{
                              backgroundColor: `${categoryColors[a.category] || '#4285f4'}20`,
                              color: categoryColors[a.category] || '#4285f4',
                            }}>
                            {categoryIcons[a.category]} {a.category}
                          </span>
                          {a.schedule && <span className="font-mono">{a.schedule}</span>}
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
                </motion.div>
              )}
            />
          ) : (
            // Regular animated list for smaller datasets
            <AnimatePresence>
              <motion.div
                initial="initial"
                animate="animate"
                variants={staggerContainer}
                className="space-y-3"
              >
                {filteredAffirmations.map((a) => (
                  <motion.div
                    key={a.id}
                    variants={staggerItem}
                    className="card hover:shadow-md transition-shadow"
                    whileHover={{ y: -2, boxShadow: '0 8px 16px rgba(0,0,0,0.1)' }}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                  >
                    <div className="card-body">
                      <div className="flex items-start gap-4">
                        <div className="flex-shrink-0 w-12 h-12 rounded-full flex items-center justify-center text-2xl"
                          style={{ backgroundColor: `${categoryColors[a.category] || '#4285f4'}20` }}>
                          {categoryIcons[a.category] || '✨'}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-google-800 dark:text-gray-100 mb-2">{a.text}</p>
                          <div className="flex items-center gap-3 text-sm text-google-400 dark:text-gray-500">
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium"
                              style={{
                                backgroundColor: `${categoryColors[a.category] || '#4285f4'}20`,
                                color: categoryColors[a.category] || '#4285f4',
                              }}>
                              {categoryIcons[a.category]} {a.category}
                            </span>
                            {a.schedule && <span className="font-mono">{a.schedule}</span>}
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
                  </motion.div>
                ))}
              </motion.div>
            </AnimatePresence>
          )
        )}
      </div>
    </Page>
  );
}