import { useState, useEffect, useCallback, useRef } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import html2canvas from 'html2canvas';
import DOMPurify from 'dompurify';
import { motion } from 'framer-motion';
import Page from '../components/Page';
import { useVisionBoards } from '../hooks/useIndexedDB';
import { useSyncStatus } from '../hooks/useIndexedDB';

interface VisionBoardItem {
  id: string;
  sectionId: string;
  type: 'text' | 'image' | 'goal' | 'affirmation';
  content: string;
  position: number;
  style?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

interface VisionBoardSection {
  id: string;
  title: string;
  color: string;
  position: number;
  items: VisionBoardItem[];
  createdAt: string;
  updatedAt: string;
}

interface VisionBoard {
  id: string;
  userId: string;
  title: string;
  description: string;
  sections: VisionBoardSection[];
  createdAt: string;
  updatedAt: string;
}

type SortableItemType = 'section' | 'item';

interface SortableData {
  type: SortableItemType;
  sectionId?: string;
  itemId?: string;
}

export default function VisionBoard() {
  const { boards, loading, error, create, update } = useVisionBoards();
  const { status } = useSyncStatus();
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null);
  const [showCreateBoard, setShowCreateBoard] = useState(false);
  const [newBoardTitle, setNewBoardTitle] = useState('');

  const board = boards.find(b => b.id === activeBoardId) || boards[0] || null;

  // Load first board or create default
  useEffect(() => {
    if (!loading && boards.length === 0) {
      createDefaultBoard();
    } else if (!loading && !activeBoardId && boards.length > 0) {
      setActiveBoardId(boards[0].id);
    }
  }, [boards, loading, activeBoardId]);

  const createDefaultBoard = useCallback(async () => {
    const now = new Date().toISOString();
    const defaultBoard: VisionBoard = {
      id: `vb-${Date.now()}`,
      userId: 'local-user',
      title: 'My Vision Board',
      description: 'Visualize your dreams and goals',
      sections: [
        {
          id: 'sec-health',
          title: 'Health & Wellness',
          color: '#4caf50',
          position: 0,
          items: [],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'sec-wealth',
          title: 'Wealth & Abundance',
          color: '#ffab00',
          position: 1,
          items: [],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'sec-love',
          title: 'Love & Relationships',
          color: '#f44336',
          position: 2,
          items: [],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'sec-career',
          title: 'Career & Purpose',
          color: '#4285f4',
          position: 3,
          items: [],
          createdAt: now,
          updatedAt: now,
        },
        {
          id: 'sec-spirit',
          title: 'Spirituality & Growth',
          color: '#9c27b0',
          position: 4,
          items: [],
          createdAt: now,
          updatedAt: now,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
    await create(defaultBoard);
    setActiveBoardId(defaultBoard.id);
  }, [create]);

  const handleDragEnd = useCallback(async (event: DragEndEvent) => {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    const activeData = active.data.current as SortableData;
    const overData = over.data.current as SortableData;

    if (activeData.type === 'section' && overData.type === 'section') {
      // Reorder sections
      const oldIndex = board?.sections.findIndex(s => s.id === activeData.sectionId) ?? -1;
      const newIndex = board?.sections.findIndex(s => s.id === overData.sectionId) ?? -1;
      if (oldIndex !== -1 && newIndex !== -1 && board) {
        const newSections = arrayMove(board.sections, oldIndex, newIndex).map((s, i) => ({
          ...s,
          position: i,
        }));
        const updatedBoard = {
          ...board,
          sections: newSections,
          updatedAt: new Date().toISOString(),
        };
        await update(updatedBoard);
      }
    } else if (activeData.type === 'item' && overData.type === 'item' && activeData.sectionId === overData.sectionId) {
      // Reorder items within same section
      const section = board?.sections.find(s => s.id === activeData.sectionId);
      if (section) {
        const oldIndex = section.items.findIndex(i => i.id === activeData.itemId);
        const newIndex = section.items.findIndex(i => i.id === overData.itemId);
        if (oldIndex !== -1 && newIndex !== -1) {
          const newItems = arrayMove(section.items, oldIndex, newIndex).map((item, i) => ({
            ...item,
            position: i,
            updatedAt: new Date().toISOString(),
          }));
          const newSections = board?.sections.map(s =>
            s.id === activeData.sectionId ? { ...s, items: newItems, updatedAt: new Date().toISOString() } : s
          ) || [];
          const updatedBoard = {
            ...board!,
            sections: newSections,
            updatedAt: new Date().toISOString(),
          };
          await update(updatedBoard);
        }
      }
    }
  }, [board, update]);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 8,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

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

  const handleCreateBoard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newBoardTitle.trim()) return;
    const now = new Date().toISOString();
    const newBoard: VisionBoard = {
      id: `vb-${Date.now()}`,
      userId: 'local-user',
      title: newBoardTitle.trim(),
      description: '',
      sections: [],
      createdAt: now,
      updatedAt: now,
    };
    await create(newBoard);
    setActiveBoardId(newBoard.id);
    setShowCreateBoard(false);
    setNewBoardTitle('');
  };

  
  const handleAddItem = async (sectionId: string, type: VisionBoardItem['type']) => {
    if (!board) return;
    const section = board.sections.find(s => s.id === sectionId);
    if (!section) return;
    const now = new Date().toISOString();
    const newItem: VisionBoardItem = {
      id: `item-${Date.now()}`,
      sectionId,
      type,
      content: type === 'image' ? 'Click to add image URL' : type === 'affirmation' ? 'I am capable and strong' : type === 'goal' ? 'My new goal' : 'New text item',
      position: section.items.length,
      createdAt: now,
      updatedAt: now,
    };
    const newSections = board.sections.map(s =>
      s.id === sectionId ? { ...s, items: [...s.items, newItem], updatedAt: now } : s
    );
    const updatedBoard = {
      ...board,
      sections: newSections,
      updatedAt: now,
    };
    await update(updatedBoard);
  };

  const handleUpdateItem = async (sectionId: string, itemId: string, content: string) => {
    if (!board) return;
    const now = new Date().toISOString();
    const newSections = board.sections.map(s =>
      s.id === sectionId
        ? {
            ...s,
            items: s.items.map(item =>
              item.id === itemId ? { ...item, content, updatedAt: now } : item
            ),
            updatedAt: now,
          }
        : s
    );
    const updatedBoard = {
      ...board,
      sections: newSections,
      updatedAt: now,
    };
    await update(updatedBoard);
  };

  const handleDeleteSection = async (sectionId: string) => {
    if (!board) return;
    const newSections = board.sections
      .filter(s => s.id !== sectionId)
      .map((s, i) => ({ ...s, position: i }));
    const updatedBoard = {
      ...board,
      sections: newSections,
      updatedAt: new Date().toISOString(),
    };
    await update(updatedBoard);
  };

  const handleDeleteItem = async (sectionId: string, itemId: string) => {
    if (!board) return;
    const now = new Date().toISOString();
    const newSections = board.sections.map(s =>
      s.id === sectionId
        ? {
            ...s,
            items: s.items.filter(item => item.id !== itemId).map((item, i) => ({ ...item, position: i })),
            updatedAt: now,
          }
        : s
    );
    const updatedBoard = {
      ...board,
      sections: newSections,
      updatedAt: now,
    };
    await update(updatedBoard);
  };

  const boardRef = useRef<HTMLDivElement>(null);

  const exportAsImage = async () => {
    if (!boardRef.current) return;

    try {
      const canvas = await html2canvas(boardRef.current, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
        imageTimeout: 15000,
      });

      const link = document.createElement('a');
      link.download = `vision-board-${board?.title || 'export'}-${new Date().toISOString().split('T')[0]}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Failed to export vision board as image:', err);
      alert('Failed to export vision board. Please try again.');
    }
  };

  const printBoard = () => {
    if (!boardRef.current) return;

    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const boardHtml = boardRef.current.outerHTML;
    // Sanitize HTML to prevent XSS - remove scripts, event handlers, etc.
    const sanitizedHtml = DOMPurify.sanitize(boardHtml, {
      ALLOWED_TAGS: ['div', 'span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'img', 'button', 'input', 'textarea', 'select', 'option', 'ul', 'ol', 'li', 'a', 'strong', 'em', 'b', 'i', 'u', 'br', 'hr'],
      ALLOWED_ATTR: ['class', 'style', 'src', 'alt', 'title', 'href', 'type', 'value', 'placeholder', 'disabled', 'readonly', 'checked', 'selected'],
      ALLOW_DATA_ATTR: true,
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'link', 'meta'],
      FORBID_ATTR: ['onerror', 'onload', 'onclick', 'onmouseover', 'onmouseout', 'onkeydown', 'onkeyup', 'onfocus', 'onblur', 'onchange', 'onsubmit', 'action', 'method'],
    });
    const styles = Array.from(document.styleSheets)
      .map(sheet => {
        try {
          return Array.from(sheet.cssRules)
            .map(rule => rule.cssText)
            .join('\n');
        } catch {
          return '';
        }
      })
      .join('\n');

    const doc = printWindow.document;
    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${board?.title || 'Vision Board'} - Print</title>
          <style>
            ${styles}
            @media print {
              @page { margin: 1cm; }
              body { margin: 0; padding: 20px; background: white !important; }
              .no-print { display: none !important; }
              .card { box-shadow: none !important; border: 1px solid #e5e7eb !important; }
            }
          </style>
        </head>
        <body>
          <h1 style="text-align: center; margin-bottom: 20px; color: #1f2937;">${board?.title || 'Vision Board'}</h1>
          ${sanitizedHtml}
          <script>
            window.onload = function() {
              window.print();
              window.onafterprint = function() { window.close(); };
            };
          </script>
        </body>
      </html>
    `);
    doc.close();
  };

  return (
    <Page
      title="Vision Board"
      subtitle={board?.title || 'Create your vision'}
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
          <button
            onClick={exportAsImage}
            className="btn-secondary text-sm"
            title="Export as image"
          >
            📸 Export Image
          </button>
          <button
            onClick={printBoard}
            className="btn-secondary text-sm"
            title="Print vision board"
          >
            🖨️ Print
          </button>
          <button
            onClick={() => setShowCreateBoard(true)}
            className="btn-primary text-sm"
          >
            + New Board
          </button>
        </div>
      }
    >
      {showCreateBoard && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-6 w-full max-w-md">
            <h3 className="text-lg font-medium mb-4">Create New Vision Board</h3>
            <form onSubmit={handleCreateBoard}>
              <input
                type="text"
                value={newBoardTitle}
                onChange={e => setNewBoardTitle(e.target.value)}
                placeholder="Board title (e.g., My 2025 Vision)"
                className="input w-full mb-4"
                autoFocus
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowCreateBoard(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Create
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="space-y-6">
        {/* Board Selector */}
        {boards.length > 1 && (
          <div className="card">
            <div className="card-body">
              <div className="flex flex-wrap gap-2">
                {boards.map(b => (
                  <button
                    key={b.id}
                    onClick={() => setActiveBoardId(b.id)}
                    className={`px-3 py-1.5 rounded-full text-sm font-medium transition-colors ${
                      activeBoardId === b.id
                        ? 'bg-google-500 text-white'
                        : 'bg-google-100 text-google-700 hover:bg-google-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600'
                    }`}
                  >
                    {b.title}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Board Canvas with DnD */}
        <div className="card overflow-hidden">
          <DndContext
            sensors={sensors}
            collisionDetection={closestCenter}
            onDragEnd={handleDragEnd}
          >
            <SortableContext
              items={board?.sections.map(s => s.id) || []}
              strategy={verticalListSortingStrategy}
            >
              <motion.div
                ref={boardRef}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="relative h-[600px] bg-gradient-to-br from-gray-50 to-white dark:from-gray-800 dark:to-gray-900 p-4"
              >
                <motion.div
                  initial="initial"
                  animate="animate"
                  variants={{ initial: {}, animate: { transition: { staggerChildren: 0.1 } } }}
                >
                  {board?.sections.map((section) => (
                    <motion.div key={section.id} variants={{ initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 } }}>
                      <SortableSection
                        section={section}
                        isActive={activeSectionId === section.id}
                        onClick={() => setActiveSectionId(activeSectionId === section.id ? null : section.id)}
                        onAddItem={handleAddItem}
                        onUpdateItem={handleUpdateItem}
                        onDeleteItem={handleDeleteItem}
                        onDeleteSection={handleDeleteSection}
                      />
                    </motion.div>
                  ))}
                  {(!board || board.sections.length === 0) && (
                    <motion.div
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="absolute inset-0 flex items-center justify-center"
                    >
                      <div className="text-center text-google-400 dark:text-gray-500">
                        <p className="text-lg font-medium mb-2">Your vision board is empty</p>
                        <p className="text-sm">Add sections and items to start visualizing your dreams</p>
                      </div>
                    </motion.div>
                  )}
                </motion.div>
              </motion.div>
            </SortableContext>
          </DndContext>
        </div>

        {/* Section Details Panel */}
        {activeSectionId && board && (
          <div className="card">
            <div className="card-header flex items-center justify-between">
              <h3 className="font-medium">
                {board.sections.find(s => s.id === activeSectionId)?.title || 'Section'}
              </h3>
              <button
                onClick={() => setActiveSectionId(null)}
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
                <button
                  onClick={() => handleAddItem(activeSectionId, 'image')}
                  className="btn-secondary text-center py-3"
                >
                  <span className="text-lg block mb-1">🖼️</span>
                  Add Image
                </button>
                <button
                  onClick={() => handleAddItem(activeSectionId, 'affirmation')}
                  className="btn-secondary text-center py-3"
                >
                  <span className="text-lg block mb-1">✨</span>
                  Add Affirmation
                </button>
                <button
                  onClick={() => handleAddItem(activeSectionId, 'goal')}
                  className="btn-secondary text-center py-3"
                >
                  <span className="text-lg block mb-1">🎯</span>
                  Add Goal
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.2 }}
          className="grid grid-cols-1 sm:grid-cols-3 gap-4"
        >
          <motion.a
            href="/affirmations"
            whileHover={{ y: -4, boxShadow: '0 12px 24px rgba(0,0,0,0.15)' }}
            whileTap={{ scale: 0.98 }}
            className="card cursor-pointer"
          >
            <div className="card-body text-center">
              <span className="text-4xl block mb-2">✨</span>
              <h4 className="font-medium text-google-800 dark:text-gray-100">Daily Affirmations</h4>
              <p className="text-sm text-google-400 dark:text-gray-500 mt-1">Set up morning affirmations</p>
            </div>
          </motion.a>
          <motion.a
            href="/gratitude"
            whileHover={{ y: -4, boxShadow: '0 12px 24px rgba(0,0,0,0.15)' }}
            whileTap={{ scale: 0.98 }}
            className="card cursor-pointer"
          >
            <div className="card-body text-center">
              <span className="text-4xl block mb-2">🙏</span>
              <h4 className="font-medium text-google-800 dark:text-gray-100">Gratitude Journal</h4>
              <p className="text-sm text-google-400 dark:text-gray-500 mt-1">Record daily gratitudes</p>
            </div>
          </motion.a>
          <motion.a
            href="/dream-goals"
            whileHover={{ y: -4, boxShadow: '0 12px 24px rgba(0,0,0,0.15)' }}
            whileTap={{ scale: 0.98 }}
            className="card cursor-pointer"
          >
            <div className="card-body text-center">
              <span className="text-4xl block mb-2">🎯</span>
              <h4 className="font-medium text-google-800 dark:text-gray-100">Dream Goals</h4>
              <p className="text-sm text-google-400 dark:text-gray-500 mt-1">Break down big dreams</p>
            </div>
          </motion.a>
        </motion.div>
      </div>
    </Page>
  );
}

interface SortableSectionProps {
  section: VisionBoardSection;
  isActive: boolean;
  onClick: () => void;
  onAddItem: (sectionId: string, type: VisionBoardItem['type']) => void;
  onUpdateItem: (sectionId: string, itemId: string, content: string) => void;
  onDeleteItem: (sectionId: string, itemId: string) => void;
  onDeleteSection: (sectionId: string) => void;
}

function SortableSection({
  section,
  isActive,
  onClick,
  onAddItem,
  onUpdateItem,
  onDeleteItem,
  onDeleteSection,
}: SortableSectionProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: section.id,
    data: { type: 'section' as const, sectionId: section.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`absolute p-4 rounded-xl cursor-pointer transition-all ${
        isActive
          ? 'ring-2 ring-google-500 shadow-lg'
          : 'hover:shadow-md hover:ring-1 ring-google-200'
      }`}
      data-position-x={section.position}
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <div
            className="w-3 h-3 rounded-full"
            style={{ backgroundColor: section.color }}
          />
          <h4 className="font-medium text-google-800 dark:text-gray-100">
            {section.title}
          </h4>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={e => { e.stopPropagation(); onAddItem(section.id, 'text'); }}
            className="p-1 rounded hover:bg-google-100 dark:hover:bg-gray-700 text-google-600 dark:text-gray-400"
            title="Add text"
          >
            ➕
          </button>
          <button
            onClick={e => { e.stopPropagation(); onDeleteSection(section.id); }}
            className="p-1 rounded hover:bg-googleDanger-100 dark:hover:bg-gray-700 text-googleDanger-600 dark:text-gray-400"
            title="Delete section"
          >
            🗑️
          </button>
        </div>
      </div>
      <SortableContext
        items={section.items.map(item => item.id)}
        strategy={verticalListSortingStrategy}
      >
        <div className="space-y-2 min-h-[150px]">
          {section.items.length === 0 && (
            <p className="text-sm text-google-400 dark:text-gray-500 text-center py-8">
              Click + to add items…
            </p>
          )}
          {section.items.map((item) => (
            <SortableItem
              key={item.id}
              item={item}
              sectionId={section.id}
              onUpdate={onUpdateItem}
              onDelete={onDeleteItem}
            />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

interface SortableItemProps {
  item: VisionBoardItem;
  sectionId: string;
  onUpdate: (sectionId: string, itemId: string, content: string) => void;
  onDelete: (sectionId: string, itemId: string) => void;
}

function SortableItem({ item, sectionId, onUpdate, onDelete }: SortableItemProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
    data: { type: 'item' as const, sectionId, itemId: item.id },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const [editing, setEditing] = useState(false);
  const [editContent, setEditContent] = useState(item.content);

  const handleSave = () => {
    onUpdate(sectionId, item.id, editContent);
    setEditing(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSave();
    } else if (e.key === 'Escape') {
      setEditContent(item.content);
      setEditing(false);
    }
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      className="bg-white dark:bg-gray-800 p-2 rounded border border-google-200 dark:border-gray-700"
    >
      {editing ? (
        <textarea
          value={editContent}
          onChange={e => setEditContent(e.target.value)}
          onBlur={handleSave}
          onKeyDown={handleKeyDown}
          autoFocus
          rows={2}
          className="w-full px-2 py-1 text-sm bg-transparent border border-google-300 dark:border-gray-600 rounded focus:outline-none focus:ring-1 focus:ring-google-500 resize-none"
        />
      ) : (
        <div
          onDoubleClick={() => setEditing(true)}
          className="flex items-start gap-2 p-1"
        >
          <span className="text-lg shrink-0">
            {item.type === 'image' ? '🖼️' : item.type === 'affirmation' ? '✨' : item.type === 'goal' ? '🎯' : '📝'}
          </span>
          <p className="text-sm flex-1 min-w-0 break-words">{item.content}</p>
          <button
            onClick={e => { e.stopPropagation(); onDelete(sectionId, item.id); }}
            className="p-1 rounded hover:bg-googleDanger-100 dark:hover:bg-gray-700 text-googleDanger-600 dark:text-gray-400 opacity-0 hover:opacity-100 transition-opacity"
            title="Delete"
          >
            🗑️
          </button>
        </div>
      )}
    </div>
  );
}