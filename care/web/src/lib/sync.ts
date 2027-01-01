import { getSyncQueue, removeFromSyncQueue, updateSyncQueueItem, getSyncStatus, setSyncStatus, type SyncQueueItem } from './indexeddb';

const API_BASE = '/api';

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem('bloom-auth-token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return fetch(url, { ...options, headers });
}

async function syncVisionBoard(item: SyncQueueItem): Promise<void> {
  const data = item.data as any;
  const url = `${API_BASE}/vision-boards${data.id ? `/${data.id}` : ''}`;

  let response: Response;
  if (item.action === 'create') {
    response = await fetchWithAuth(url, { method: 'POST', body: JSON.stringify(data) });
  } else if (item.action === 'update') {
    response = await fetchWithAuth(url, { method: 'PUT', body: JSON.stringify(data) });
  } else if (item.action === 'delete') {
    response = await fetchWithAuth(`${API_BASE}/vision-boards/${data.id}`, { method: 'DELETE' });
  } else {
    throw new Error(`Unknown action: ${item.action}`);
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Sync failed: ${error}`);
  }
}

async function syncAffirmation(item: SyncQueueItem): Promise<void> {
  const data = item.data as any;
  const url = `${API_BASE}/affirmations${data.id ? `/${data.id}` : ''}`;

  let response: Response;
  if (item.action === 'create') {
    response = await fetchWithAuth(url, { method: 'POST', body: JSON.stringify(data) });
  } else if (item.action === 'update') {
    response = await fetchWithAuth(url, { method: 'PUT', body: JSON.stringify(data) });
  } else if (item.action === 'delete') {
    response = await fetchWithAuth(`${API_BASE}/affirmations/${data.id}`, { method: 'DELETE' });
  } else {
    throw new Error(`Unknown action: ${item.action}`);
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Sync failed: ${error}`);
  }
}

async function syncGratitude(item: SyncQueueItem): Promise<void> {
  const data = item.data as any;
  const url = `${API_BASE}/gratitude${data.id ? `/${data.id}` : ''}`;

  let response: Response;
  if (item.action === 'create') {
    response = await fetchWithAuth(url, { method: 'POST', body: JSON.stringify(data) });
  } else if (item.action === 'update') {
    response = await fetchWithAuth(url, { method: 'PUT', body: JSON.stringify(data) });
  } else if (item.action === 'delete') {
    response = await fetchWithAuth(`${API_BASE}/gratitude/${data.id}`, { method: 'DELETE' });
  } else {
    throw new Error(`Unknown action: ${item.action}`);
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Sync failed: ${error}`);
  }
}

async function syncDreamGoal(item: SyncQueueItem): Promise<void> {
  const data = item.data as any;
  const url = `${API_BASE}/dream-goals${data.id ? `/${data.id}` : ''}`;

  let response: Response;
  if (item.action === 'create') {
    response = await fetchWithAuth(url, { method: 'POST', body: JSON.stringify(data) });
  } else if (item.action === 'update') {
    response = await fetchWithAuth(url, { method: 'PUT', body: JSON.stringify(data) });
  } else if (item.action === 'delete') {
    response = await fetchWithAuth(`${API_BASE}/dream-goals/${data.id}`, { method: 'DELETE' });
  } else {
    throw new Error(`Unknown action: ${item.action}`);
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Sync failed: ${error}`);
  }
}

async function syncPreferences(item: SyncQueueItem): Promise<void> {
  const data = item.data as any;
  const url = `${API_BASE}/preferences`;

  let response: Response;
  if (item.action === 'create' || item.action === 'update') {
    response = await fetchWithAuth(url, { method: 'PUT', body: JSON.stringify(data) });
  } else {
    throw new Error(`Unknown action for preferences: ${item.action}`);
  }

  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Sync failed: ${error}`);
  }
}

const syncHandlers: Record<string, (item: SyncQueueItem) => Promise<void>> = {
  visionBoards: syncVisionBoard,
  affirmations: syncAffirmation,
  gratitude: syncGratitude,
  dreamGoals: syncDreamGoal,
  preferences: syncPreferences,
};

export async function processSyncQueue(): Promise<void> {
  const status = await getSyncStatus();
  if (status.isSyncing || !status.isOnline || status.pendingCount === 0) {
    return;
  }

  await setSyncStatus({ isSyncing: true });

  const queue = await getSyncQueue();
  const maxRetries = 3;

  for (const item of queue) {
    const handler = syncHandlers[item.type];
    if (!handler) {
      console.warn(`No sync handler for type: ${item.type}`);
      await removeFromSyncQueue(item.id);
      continue;
    }

    try {
      await handler(item);
      await removeFromSyncQueue(item.id);
    } catch (error) {
      const newRetryCount = item.retryCount + 1;
      if (newRetryCount >= maxRetries) {
        // Max retries reached - keep in queue but mark as failed
        await updateSyncQueueItem({ ...item, retryCount: newRetryCount, lastError: String(error) });
      } else {
        // Retry later
        await updateSyncQueueItem({ ...item, retryCount: newRetryCount, lastError: String(error) });
      }
    }
  }

  await setSyncStatus({ isSyncing: false, lastSyncedAt: Date.now() });
}

// Auto-sync when online
let syncInterval: ReturnType<typeof setInterval> | null = null;

export function startAutoSync(intervalMs = 30000): void {
  if (syncInterval) return;

  syncInterval = setInterval(() => {
    processSyncQueue().catch(console.error);
  }, intervalMs);

  // Initial sync
  processSyncQueue().catch(console.error);
}

export function stopAutoSync(): void {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
}

// Manual sync trigger
export async function triggerSync(): Promise<void> {
  await processSyncQueue();
}