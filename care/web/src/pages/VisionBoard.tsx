import { useState, useEffect } from 'react';
import Page from '../components/Page';
import { getToken } from '../hooks/useAuth';

interface VisionBoard {
  id: string;
  user_id: string;
  name: string;
  sections: Section[];
  created_at: string;
  updated_at: string;
}

interface Section {
  id: string;
  title: string;
  color: string;
  items: Item[];
  position: { x: number; y: number; z: number };
}

interface Item {
  id: string;
  type: 'image' | 'text' | 'affirmation' | 'goal';
  content: string;
  metadata: ItemMetadata;
  position: { x: number; y: number; z: number };
  created_at: string;
}

interface ItemMetadata {
  image_url?: string;
  alt_text?: string;
  category?: string;
  schedule?: string;
  target_date?: string;
  milestones?: Milestone[];
}

interface Milestone {
  id: string;
  title: string;
  description: string;
  due_date?: string;
  completed: boolean;
  completed_at?: string;
}

export default function VisionBoard() {
  const [board, setBoard] = useState<VisionBoard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<string | null>(null);

  useEffect(() => {
    loadBoard();
  }, []);

  async function loadBoard() {
    try {
      setLoading(true);
      const token = getToken();
      const res = await fetch('/api/vision-boards/board-1', {
        headers: token ? { 'Authorization': `Bearer ${token}` } : {},
      });
      if (res.ok) {
        const board = await res.json();
        setBoard(board);
      } else {
        // If not found, create a mock board
        const mockBoard: VisionBoard = {
          id: 'board-1',
          user_id: 'user-1',
          name: 'My 2025 Vision',
          sections: [
            {
              id: 'sec-health',
              title: 'Health & Wellness',
              color: '#4caf50',
              items: [],
              position: { x: 0, y: 0, z: 0 }
            },
            {
              id: 'sec-wealth',
              title: 'Wealth & Abundance',
              color: '#ffab00',
              items: [],
              position: { x: 400, y: 0, z: 0 }
            },
            {
              id: 'sec-love',
              title: 'Love & Relationships',
              color: '#f44336',
              items: [],
              position: { x: 800, y: 0, z: 0 }
            },
            {
              id: 'sec-career',
              title: 'Career & Purpose',
              color: '#4285f4',
              items: [],
              position: { x: 0, y: 300, z: 0 }
            },
            {
              id: 'sec-spirit',
              title: 'Spirituality & Growth',
              color: '#9c27b0',
              items: [],
              position: { x: 400, y: 300, z: 0 }
            }
          ],
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString()
        };
        setBoard(mockBoard);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load vision board');
    } finally {
      setLoading(false);
    }
  }

  if (loading) {
    return (
      <Page title="Vision Board" subtitle="Visualize your dreams">
        <div className="card">
          <div className="card-body text-center py-8">
            <div className="inline-block animate-pulse text-sm text-google-400 dark:text-gray-500">
              Loading vision board…
            </div>
          </div>
        </div>
      </Page>
    );
  }

  if (error) {
    return (
      <Page title="Vision Board" subtitle="Visualize your dreams">
        <div className="card border-googleDanger-200 bg-googleDanger-50">
          <div className="card-body">
            <p className="text-sm font-medium text-googleDanger-800">Something went wrong.</p>
            <pre className="text-xs text-googleDanger-700 mt-2 whitespace-pre-wrap break-all">{error}</pre>
          </div>
        </div>
      </Page>
    );
  }

  return (
    <Page title="Vision Board" subtitle={board?.name || 'Create your vision'}>
      <div className="space-y-6">
        {/* Board Canvas */}
        <div className="card overflow-hidden">
          <div className="relative h-[600px] bg-gradient-to-br from-gray-50 to-white dark:from-gray-800 dark:to-gray-900">
            {board?.sections.map((section) => (
              <SectionComponent
                key={section.id}
                section={section}
                isActive={activeSection === section.id}
                onClick={() => setActiveSection(activeSection === section.id ? null : section.id)}
              />
            ))}
          </div>
        </div>

        {/* Section Details Panel */}
        {activeSection && board && (
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-medium">
                {board.sections.find(s => s.id === activeSection)?.title || 'Section'}
              </h3>
              <button
                onClick={() => setActiveSection(null)}
                className="btn-secondary text-sm"
              >
                Close
              </button>
            </div>
            <div className="card-body">
              <p className="text-sm text-google-600 dark:text-gray-500 mb-4">
                Add images, affirmations, and goals to this section. Drag and drop to arrange.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <AddItemButton type="image" label="Add Image" />
                <AddItemButton type="affirmation" label="Add Affirmation" />
                <AddItemButton type="goal" label="Add Goal" />
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <QuickActionCard
            icon="📝"
            title="Daily Affirmations"
            description="Set up morning affirmations for each life area"
            onClick={() => {}}
          />
          <QuickActionCard
            icon="🙏"
            title="Gratitude Journal"
            description="Record daily gratitudes with photos"
            onClick={() => {}}
          />
          <QuickActionCard
            icon="🎯"
            title="Dream Goals"
            description="Break down big dreams into achievable milestones"
            onClick={() => {}}
          />
        </div>
      </div>
    </Page>
  );
}

function SectionComponent({ section, isActive, onClick }: {
  section: Section;
  isActive: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className={`absolute p-4 rounded-xl cursor-pointer transition-all ${
        isActive
          ? 'ring-2 ring-google-500 shadow-lg'
          : 'hover:shadow-md hover:ring-1 ring-google-200'
      }`}
      style={{
        left: section.position.x,
        top: section.position.y,
        zIndex: section.position.z,
        backgroundColor: `${section.color}15`, // 10% opacity
        border: `2px solid ${section.color}40`,
        minWidth: '300px',
        maxWidth: '350px'
      }}
    >
      <div className="flex items-center gap-2 mb-3">
        <div
          className="w-3 h-3 rounded-full"
          style={{ backgroundColor: section.color }}
        />
        <h4 className="font-medium text-google-800 dark:text-gray-100">
          {section.title}
        </h4>
      </div>
      <div className="space-y-2 min-h-[150px]">
        {section.items.length === 0 && (
          <p className="text-sm text-google-400 dark:text-gray-500 text-center py-8">
            Click to add items…
          </p>
        )}
        {section.items.map((item) => (
          <div key={item.id} className="bg-white dark:bg-gray-800 p-2 rounded border border-google-200 dark:border-gray-700">
            <p className="text-sm">{item.content}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function AddItemButton({ type, label }: { type: string; label: string }) {
  return (
    <button className="btn-secondary text-center py-3">
      <span className="text-lg block mb-1">{type === 'image' ? '🖼️' : type === 'affirmation' ? '✨' : '🎯'}</span>
      {label}
    </button>
  );
}

function QuickActionCard({ icon, title, description, onClick }: {
  icon: string;
  title: string;
  description: string;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="card hover:shadow-md transition-shadow cursor-pointer"
    >
      <div className="card-body text-center">
        <span className="text-4xl block mb-2">{icon}</span>
        <h4 className="font-medium text-google-800 dark:text-gray-100">{title}</h4>
        <p className="text-sm text-google-400 dark:text-gray-500 mt-1">{description}</p>
      </div>
    </div>
  );
}