import { openDB, DBSchema, IDBPDatabase } from 'idb';

export interface VisionBoardItem {
  id: string;
  sectionId: string;
  type: 'text' | 'image' | 'goal' | 'affirmation';
  content: string;
  position: number;
  style?: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export interface VisionBoardSection {
  id: string;
  title: string;
  color: string;
  position: number;
  items: VisionBoardItem[];
  createdAt: string;
  updatedAt: string;
}

export interface VisionBoard {
  id: string;
  userId: string;
  title: string;
  description: string;
  sections: VisionBoardSection[];
  createdAt: string;
  updatedAt: string;
}

export interface Affirmation {
  id: string;
  userId: string;
  text: string;
  category: string;
  active: boolean;
  schedule?: string;
  createdAt: string;
  updatedAt: string;
}

export interface GratitudeEntry {
  id: string;
  userId: string;
  text: string;
  mood?: string;
  mediaUrls?: string[];
  date: string;
  createdAt: string;
  updatedAt: string;
}

export interface DreamGoalMilestone {
  id: string;
  goalId: string;
  title: string;
  description?: string;
  completed: boolean;
  targetDate?: string;
  completedAt?: string;
  position: number;
}

export interface DreamGoal {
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

export interface UserPreferences {
  userId: string;
  theme: 'light' | 'dark' | 'system';
  notificationsEnabled: boolean;
  reminderTime: string;
  language: string;
  createdAt: string;
  updatedAt: string;
}

type StoreName = 'visionBoards' | 'affirmations' | 'gratitude' | 'dreamGoals' | 'preferences' | 'syncQueue' | 'syncStatus';
type DataStoreName = Exclude<StoreName, 'syncQueue' | 'syncStatus'>;

interface BloomDBSchema extends DBSchema {
  visionBoards: {
    key: string;
    value: VisionBoard;
    indexes: { 'by-user': string; 'by-updated': string };
  };
  affirmations: {
    key: string;
    value: Affirmation;
    indexes: { 'by-user': string; 'by-category': string; 'by-updated': string };
  };
  gratitude: {
    key: string;
    value: GratitudeEntry;
    indexes: { 'by-user': string; 'by-date': string; 'by-updated': string };
  };
  dreamGoals: {
    key: string;
    value: DreamGoal;
    indexes: { 'by-user': string; 'by-status': string; 'by-updated': string };
  };
  preferences: {
    key: string;
    value: UserPreferences;
  };
  syncQueue: {
    key: string;
    value: SyncQueueItem;
    indexes: { 'by-type': string; 'by-timestamp': string };
  };
  syncStatus: {
    key: string;
    value: SyncStatus;
  };
}

export interface SyncQueueItem {
  id: string;
  type: 'visionBoards' | 'affirmations' | 'gratitude' | 'dreamGoals' | 'preferences';
  action: 'create' | 'update' | 'delete';
  data: unknown;
  timestamp: number;
  retryCount: number;
  lastError?: string;
}

export interface SyncStatus {
  id: 'global';
  lastSyncedAt: number;
  pendingCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  lastError?: string;
}

const DB_NAME = 'bloom-db';
const DB_VERSION = 1;

let dbInstance: IDBPDatabase<BloomDBSchema> | null = null;
let dbPromise: Promise<IDBPDatabase<BloomDBSchema>> | null = null;

export async function getDB(): Promise<IDBPDatabase<BloomDBSchema>> {
  if (dbInstance) return dbInstance;
  if (!dbPromise) {
    dbPromise = openDB<BloomDBSchema>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        // Vision Boards
        const vbStore = db.createObjectStore('visionBoards', { keyPath: 'id' });
        vbStore.createIndex('by-user', 'userId');
        vbStore.createIndex('by-updated', 'updatedAt');

        // Affirmations
        const affStore = db.createObjectStore('affirmations', { keyPath: 'id' });
        affStore.createIndex('by-user', 'userId');
        affStore.createIndex('by-category', 'category');
        affStore.createIndex('by-updated', 'updatedAt');

        // Gratitude
        const gratStore = db.createObjectStore('gratitude', { keyPath: 'id' });
        gratStore.createIndex('by-user', 'userId');
        gratStore.createIndex('by-date', 'date');
        gratStore.createIndex('by-updated', 'updatedAt');

        // Dream Goals
        const dgStore = db.createObjectStore('dreamGoals', { keyPath: 'id' });
        dgStore.createIndex('by-user', 'userId');
        dgStore.createIndex('by-status', 'status');
        dgStore.createIndex('by-updated', 'updatedAt');

        // Preferences
        db.createObjectStore('preferences', { keyPath: 'userId' });

        // Sync Queue
        const syncStore = db.createObjectStore('syncQueue', { keyPath: 'id' });
        syncStore.createIndex('by-type', 'type');
        syncStore.createIndex('by-timestamp', 'timestamp');

        // Sync Status
        db.createObjectStore('syncStatus', { keyPath: 'id' });
      },
    });
  }
  dbInstance = await dbPromise;
  return dbInstance;
}

// Generic CRUD operations
export async function getAll<T extends { userId: string }>(
  storeName: DataStoreName,
  userId: string
): Promise<T[]> {
  const db = await getDB();
  if (storeName === 'preferences') {
    return [] as unknown as Promise<T[]>;
  }
  return db.getAllFromIndex(storeName, 'by-user', userId) as unknown as Promise<T[]>;
}

export async function getById<T>(
  storeName: StoreName,
  id: string
): Promise<T | undefined> {
  const db = await getDB();
  return db.get(storeName, id) as Promise<T | undefined>;
}

export async function put<T extends { id: string; userId: string; updatedAt: string }>(
  storeName: DataStoreName,
  item: T
): Promise<void> {
  const db = await getDB();
  await db.put(storeName, item as any);
  // Also add to sync queue
  await addToSyncQueue(storeName, 'update', item);
}

export async function add<T extends { id: string; userId: string; updatedAt: string }>(
  storeName: DataStoreName,
  item: T
): Promise<void> {
  const db = await getDB();
  await db.add(storeName, item as any);
  await addToSyncQueue(storeName, 'create', item);
}

export async function del(
  storeName: DataStoreName,
  id: string
): Promise<void> {
  const db = await getDB();
  await db.delete(storeName, id);
  await addToSyncQueue(storeName, 'delete', { id });
}

// Sync Queue operations
async function addToSyncQueue(
  type: SyncQueueItem['type'],
  action: SyncQueueItem['action'],
  data: unknown
): Promise<void> {
  const db = await getDB();
  const item: SyncQueueItem = {
    id: `${type}-${action}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    type,
    action,
    data,
    timestamp: Date.now(),
    retryCount: 0,
  };
  await db.add('syncQueue', item);
  await updatePendingCount();
}

export async function getSyncQueue(): Promise<SyncQueueItem[]> {
  const db = await getDB();
  return db.getAllFromIndex('syncQueue', 'by-timestamp');
}

export async function removeFromSyncQueue(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('syncQueue', id);
  await updatePendingCount();
}

export async function updateSyncQueueItem(item: SyncQueueItem): Promise<void> {
  const db = await getDB();
  await db.put('syncQueue', item);
}

async function updatePendingCount(): Promise<void> {
  const db = await getDB();
  const count = await db.count('syncQueue');
  const status = (await db.get('syncStatus', 'global')) || {
    id: 'global' as const,
    lastSyncedAt: 0,
    pendingCount: 0,
    isOnline: navigator.onLine,
    isSyncing: false,
  };
  status.pendingCount = count;
  await db.put('syncStatus', status);
}

export async function getSyncStatus(): Promise<SyncStatus> {
  const db = await getDB();
  const status = await db.get('syncStatus', 'global');
  return status || {
    id: 'global',
    lastSyncedAt: 0,
    pendingCount: 0,
    isOnline: navigator.onLine,
    isSyncing: false,
  };
}

export async function setSyncStatus(updates: Partial<SyncStatus>): Promise<void> {
  const db = await getDB();
  const current = (await db.get('syncStatus', 'global')) || {
    id: 'global' as const,
    lastSyncedAt: 0,
    pendingCount: 0,
    isOnline: navigator.onLine,
    isSyncing: false,
  };
  await db.put('syncStatus', { ...current, ...updates });
}

// Conflict resolution: server wins for now, but keep local changes in queue
export async function resolveConflict<T extends { id: string; updatedAt: string }>(
  local: T,
  server: T
): Promise<T> {
  // Compare timestamps - newer wins
  const localTime = new Date(local.updatedAt).getTime();
  const serverTime = new Date(server.updatedAt).getTime();

  if (serverTime > localTime) {
    return server; // Server wins
  }
  return local; // Local wins (re-queue for sync)
}

// Initialize sync status on startup
export async function initializeSync(): Promise<void> {
  await updatePendingCount();

  // Listen for online/offline events
  window.addEventListener('online', () => setSyncStatus({ isOnline: true }));
  window.addEventListener('offline', () => setSyncStatus({ isOnline: false }));
}