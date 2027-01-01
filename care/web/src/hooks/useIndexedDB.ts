import { useState, useEffect, useCallback } from 'react';
import {
  getDB,
  getAll,
  put,
  add,
  del,
  getSyncQueue,
  getSyncStatus,
  setSyncStatus,
  removeFromSyncQueue,
  updateSyncQueueItem,
  initializeSync,
  type VisionBoard,
  type Affirmation,
  type GratitudeEntry,
  type DreamGoal,
  type UserPreferences,
  type SyncStatus,
  type SyncQueueItem,
} from '../lib/indexeddb';

const DEFAULT_USER_ID = 'local-user';

export function useVisionBoards() {
  const [boards, setBoards] = useState<VisionBoard[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAll<VisionBoard>('visionBoards', DEFAULT_USER_ID);
      setBoards(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load vision boards');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (board: Omit<VisionBoard, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newBoard: VisionBoard = {
      ...board,
      id: `vb-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    await add('visionBoards', newBoard);
    setBoards(prev => [newBoard, ...prev]);
    return newBoard;
  }, []);

  const update = useCallback(async (board: VisionBoard) => {
    const updated = { ...board, updatedAt: new Date().toISOString() };
    await put('visionBoards', updated);
    setBoards(prev => prev.map(b => b.id === board.id ? updated : b));
  }, []);

  const remove = useCallback(async (id: string) => {
    await del('visionBoards', id);
    setBoards(prev => prev.filter(b => b.id !== id));
  }, []);

  return { boards, loading, error, create, update, remove, refresh: load };
}

export function useAffirmations() {
  const [affirmations, setAffirmations] = useState<Affirmation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAll<Affirmation>('affirmations', DEFAULT_USER_ID);
      setAffirmations(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load affirmations');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (aff: Omit<Affirmation, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newAff: Affirmation = {
      ...aff,
      id: `aff-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    await add('affirmations', newAff);
    setAffirmations(prev => [newAff, ...prev]);
    return newAff;
  }, []);

  const update = useCallback(async (aff: Affirmation) => {
    const updated = { ...aff, updatedAt: new Date().toISOString() };
    await put('affirmations', updated);
    setAffirmations(prev => prev.map(a => a.id === aff.id ? updated : a));
  }, []);

  const remove = useCallback(async (id: string) => {
    await del('affirmations', id);
    setAffirmations(prev => prev.filter(a => a.id !== id));
  }, []);

  return { affirmations, loading, error, create, update, remove, refresh: load };
}

export function useGratitude() {
  const [entries, setEntries] = useState<GratitudeEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAll<GratitudeEntry>('gratitude', DEFAULT_USER_ID);
      setEntries(data.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load gratitude entries');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (entry: Omit<GratitudeEntry, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newEntry: GratitudeEntry = {
      ...entry,
      id: `grat-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    await add('gratitude', newEntry);
    setEntries(prev => [newEntry, ...prev]);
    return newEntry;
  }, []);

  const update = useCallback(async (entry: GratitudeEntry) => {
    const updated = { ...entry, updatedAt: new Date().toISOString() };
    await put('gratitude', updated);
    setEntries(prev => prev.map(e => e.id === entry.id ? updated : e));
  }, []);

  const remove = useCallback(async (id: string) => {
    await del('gratitude', id);
    setEntries(prev => prev.filter(e => e.id !== id));
  }, []);

  return { entries, loading, error, create, update, remove, refresh: load };
}

export function useDreamGoals() {
  const [goals, setGoals] = useState<DreamGoal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getAll<DreamGoal>('dreamGoals', DEFAULT_USER_ID);
      setGoals(data);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load dream goals');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const create = useCallback(async (goal: Omit<DreamGoal, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    const newGoal: DreamGoal = {
      ...goal,
      id: `dg-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    await add('dreamGoals', newGoal);
    setGoals(prev => [newGoal, ...prev]);
    return newGoal;
  }, []);

  const update = useCallback(async (goal: DreamGoal) => {
    const updated = { ...goal, updatedAt: new Date().toISOString() };
    await put('dreamGoals', updated);
    setGoals(prev => prev.map(g => g.id === goal.id ? updated : g));
  }, []);

  const remove = useCallback(async (id: string) => {
    await del('dreamGoals', id);
    setGoals(prev => prev.filter(g => g.id !== id));
  }, []);

  return { goals, loading, error, create, update, remove, refresh: load };
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<UserPreferences | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const db = await getDB();
      const data = await db.get('preferences', DEFAULT_USER_ID);
      if (data) {
        setPrefs(data);
      } else {
        // Default preferences
        const defaults: UserPreferences = {
          userId: DEFAULT_USER_ID,
          theme: 'system',
          notificationsEnabled: true,
          reminderTime: '09:00',
          language: 'en',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };
        await db.put('preferences', defaults);
        setPrefs(defaults);
      }
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load preferences');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    initializeSync();
  }, [load]);

  const update = useCallback(async (updates: Partial<UserPreferences>) => {
    if (!prefs) return;
    const updated = { ...prefs, ...updates, updatedAt: new Date().toISOString() };
    const db = await getDB();
    await db.put('preferences', updated);
    setPrefs(updated);
  }, [prefs]);

  return { prefs, loading, error, update, refresh: load };
}

export function useSyncStatus() {
  const [status, setStatus] = useState<SyncStatus>({
    id: 'global',
    lastSyncedAt: 0,
    pendingCount: 0,
    isOnline: navigator.onLine,
    isSyncing: false,
  });
  const [queue, setQueue] = useState<SyncQueueItem[]>([]);

  const refresh = useCallback(async () => {
    const [s, q] = await Promise.all([getSyncStatus(), getSyncQueue()]);
    setStatus(s);
    setQueue(q);
  }, []);

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, 5000);
    return () => clearInterval(interval);
  }, [refresh]);

  const retryFailed = useCallback(async () => {
    const failed = queue.filter(item => item.retryCount > 0 && item.lastError);
    for (const item of failed) {
      await updateSyncQueueItem({ ...item, retryCount: 0, lastError: undefined });
    }
    await refresh();
  }, [queue, refresh]);

  const clearQueue = useCallback(async () => {
    for (const item of queue) {
      await removeFromSyncQueue(item.id);
    }
    await refresh();
  }, [queue, refresh]);

  return { status, queue, refresh, retryFailed, clearQueue, setSyncing: (syncing: boolean) => setSyncStatus({ isSyncing: syncing }) };
}