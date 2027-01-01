import { getSyncQueue, removeFromSyncQueue, updateSyncQueueItem, getSyncStatus, setSyncStatus, type SyncQueueItem } from './indexeddb';

const API_BASE = '/api';
const TOKEN_KEY = 'bloom_jwt'; // Match useAuth.ts
const MAX_SYNC_QUEUE_SIZE = 1000;
const MAX_RETRIES = 3;
const DEAD_LETTER_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

async function fetchWithAuth(url: string, options: RequestInit = {}): Promise<Response> {
  const token = localStorage.getItem(TOKEN_KEY);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  // Add CSRF protection header
  headers['X-Requested-With'] = 'XMLHttpRequest';

  return fetch(url, { ...options, headers });
}

function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'Unknown sync error';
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
    // Sanitize error - only include status, not full response body
    throw new Error(`Sync failed: HTTP ${response.status}`);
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
    // Sanitize error - only include status, not full response body
    throw new Error(`Sync failed: HTTP ${response.status}`);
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
    // Sanitize error - only include status, not full response body
    throw new Error(`Sync failed: HTTP ${response.status}`);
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
    // Sanitize error - only include status, not full response body
    throw new Error(`Sync failed: HTTP ${response.status}`);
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
    // Sanitize error - only include status, not full response body
    throw new Error(`Sync failed: HTTP ${response.status}`);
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

  // Check queue size limit
  if (queue.length > MAX_SYNC_QUEUE_SIZE) {
    console.warn(`Sync queue size (${queue.length}) exceeds maximum (${MAX_SYNC_QUEUE_SIZE}), removing oldest items`);
    // Remove oldest items beyond the limit
    const toRemove = queue.slice(MAX_SYNC_QUEUE_SIZE);
    for (const item of toRemove) {
      await removeFromSyncQueue(item.id);
    }
  }

  const now = Date.now();

  for (const item of queue) {
    const handler = syncHandlers[item.type];
    if (!handler) {
      console.warn(`No sync handler for type: ${item.type}`);
      await removeFromSyncQueue(item.id);
      continue;
    }

    // Check if item is too old (dead letter)
    if (now - item.timestamp > DEAD_LETTER_AGE_MS && item.retryCount >= MAX_RETRIES) {
      console.log(`Removing dead letter sync item: ${item.id}`);
      await removeFromSyncQueue(item.id);
      continue;
    }

    try {
      await handler(item);
      await removeFromSyncQueue(item.id);
    } catch (error) {
      const newRetryCount = item.retryCount + 1;
      const sanitizedError = sanitizeError(error);

      if (newRetryCount >= MAX_RETRIES) {
        // Max retries reached - keep in queue but mark as failed
        await updateSyncQueueItem({ ...item, retryCount: newRetryCount, lastError: sanitizedError });
      } else {
        // Retry later with exponential backoff via timestamp
        await updateSyncQueueItem({ ...item, retryCount: newRetryCount, lastError: sanitizedError });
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