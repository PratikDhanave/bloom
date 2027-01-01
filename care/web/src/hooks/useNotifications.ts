import { useState, useEffect, useCallback } from 'react';

export type NotificationPermission = 'default' | 'granted' | 'denied';

export interface NotificationOptions {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  data?: Record<string, unknown>;
  requireInteraction?: boolean;
}

export interface ReminderConfig {
  affirmationTime: string; // HH:MM format
  gratitudeTime: string;   // HH:MM format
  timezone: string;
}

const DEFAULT_REMINDERS: ReminderConfig = {
  affirmationTime: '09:00',
  gratitudeTime: '20:00',
  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
};

export function useNotifications() {
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [supported, setSupported] = useState(false);
  const [reminders, setReminders] = useState<ReminderConfig>(DEFAULT_REMINDERS);
  const [enabled, setEnabled] = useState(true);

  // Check notification support and permission on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setSupported(true);
      setPermission(Notification.permission);
    }
  }, []);

  // Request notification permission
  const requestPermission = useCallback(async (): Promise<NotificationPermission> => {
    if (!supported) return 'denied';
    try {
      const perm = await Notification.requestPermission();
      setPermission(perm);
      return perm;
    } catch {
      setPermission('denied');
      return 'denied';
    }
  }, [supported]);

  // Show a notification
  const showNotification = useCallback(async (options: NotificationOptions): Promise<Notification | null> => {
    if (!supported || permission !== 'granted') return null;
    if (!enabled) return null;

    try {
      // Use service worker if available for better background support
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        await navigator.serviceWorker.ready;
        navigator.serviceWorker.controller?.postMessage({
          type: 'SHOW_NOTIFICATION',
          payload: options,
        });
        return null; // Handled by SW
      }

      // Fallback to direct notification
      const notification = new Notification(options.title, {
        body: options.body,
        icon: options.icon || '/icons/icon-192.png',
        badge: options.badge || '/icons/badge-72.png',
        tag: options.tag,
        data: options.data,
        requireInteraction: options.requireInteraction ?? false,
      });

      // Auto-close after 10 seconds unless requireInteraction
      if (!options.requireInteraction) {
        setTimeout(() => notification.close(), 10000);
      }

      return notification;
    } catch (err) {
      console.error('Failed to show notification:', err);
      return null;
    }
  }, [supported, permission, enabled]);

  // Schedule daily reminders using setTimeout (client-side)
  const scheduleDailyReminders = useCallback(() => {
    if (!enabled || permission !== 'granted') return;

    const now = new Date();
    const { affirmationTime, gratitudeTime } = reminders;

    // Parse times
    const [affHour, affMin] = affirmationTime.split(':').map(Number);
    const [gratHour, gratMin] = gratitudeTime.split(':').map(Number);

    // Schedule affirmation reminder
    const affTime = new Date();
    affTime.setHours(affHour, affMin, 0, 0);
    if (affTime <= now) {
      affTime.setDate(affTime.getDate() + 1);
    }
    const affDelay = affTime.getTime() - now.getTime();

    // Schedule gratitude reminder
    const gratTime = new Date();
    gratTime.setHours(gratHour, gratMin, 0, 0);
    if (gratTime <= now) {
      gratTime.setDate(gratTime.getDate() + 1);
    }
    const gratDelay = gratTime.getTime() - now.getTime();

    // Clear existing timeouts (store in window for cleanup)
    const existingAff = (window as any).__affirmationTimeout;
    const existingGrat = (window as any).__gratitudeTimeout;
    if (existingAff) clearTimeout(existingAff);
    if (existingGrat) clearTimeout(existingGrat);

    // Set new timeouts
    const affTimeout = setTimeout(() => {
      showNotification({
        title: 'Daily Affirmation 🌅',
        body: 'Time for your daily affirmation! Start your day with positivity.',
        tag: 'daily-affirmation',
        data: { type: 'affirmation', url: '/affirmations' },
        requireInteraction: true,
      });
      // Re-schedule for next day
      scheduleDailyReminders();
    }, affDelay);

    const gratTimeout = setTimeout(() => {
      showNotification({
        title: 'Evening Gratitude 🌙',
        body: 'Reflect on your day. What are you grateful for?',
        tag: 'daily-gratitude',
        data: { type: 'gratitude', url: '/gratitude' },
        requireInteraction: true,
      });
      // Re-schedule for next day
      scheduleDailyReminders();
    }, gratDelay);

    (window as any).__affirmationTimeout = affTimeout;
    (window as any).__gratitudeTimeout = gratTimeout;
  }, [enabled, permission, reminders, showNotification]);

  // Update reminders config
  const updateReminders = useCallback((config: Partial<ReminderConfig>) => {
    setReminders(prev => {
      const next = { ...prev, ...config };
      localStorage.setItem('bloom-reminders', JSON.stringify(next));
      if (enabled && permission === 'granted') {
        scheduleDailyReminders();
      }
      return next;
    });
  }, [enabled, permission, scheduleDailyReminders]);

  // Load saved reminders
  useEffect(() => {
    const saved = localStorage.getItem('bloom-reminders');
    if (saved) {
      try {
        setReminders(JSON.parse(saved));
      } catch {
        // Ignore invalid config
      }
    }
  }, []);

  // Initialize reminders when permission granted
  useEffect(() => {
    if (enabled && permission === 'granted') {
      scheduleDailyReminders();
    }
    return () => {
      // Cleanup timeouts on unmount
      const affTimeout = (window as any).__affirmationTimeout;
      const gratTimeout = (window as any).__gratitudeTimeout;
      if (affTimeout) clearTimeout(affTimeout);
      if (gratTimeout) clearTimeout(gratTimeout);
    };
  }, [enabled, permission, scheduleDailyReminders]);

  // Milestone notification helper
  const notifyMilestone = useCallback(async (goalTitle: string, milestoneTitle: string) => {
    await showNotification({
      title: 'Milestone Achieved! 🎉',
      body: `Congratulations! You completed "${milestoneTitle}" for "${goalTitle}".`,
      tag: `milestone-${Date.now()}`,
      data: { type: 'milestone', url: '/dream-goals' },
      requireInteraction: true,
    });
  }, [showNotification]);

  // Goal completion notification
  const notifyGoalComplete = useCallback(async (goalTitle: string) => {
    await showNotification({
      title: 'Dream Goal Completed! 🌟',
      body: `Amazing! You've achieved your goal: "${goalTitle}"`,
      tag: `goal-complete-${Date.now()}`,
      data: { type: 'goal-complete', url: '/dream-goals' },
      requireInteraction: true,
    });
  }, [showNotification]);

  // Custom notification for testing
  const testNotification = useCallback(async () => {
    await showNotification({
      title: 'Test Notification 🔔',
      body: 'Notifications are working correctly!',
      tag: 'test-notification',
      requireInteraction: false,
    });
  }, [showNotification]);

  return {
    permission,
    supported,
    enabled,
    reminders,
    requestPermission,
    showNotification,
    updateReminders,
    setEnabled,
    notifyMilestone,
    notifyGoalComplete,
    testNotification,
    scheduleDailyReminders,
  };
}

// Register service worker
export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return null;

  try {
    const registration = await navigator.serviceWorker.register('/sw.js', {
      scope: '/',
    });
    console.log('Service Worker registered:', registration.scope);
    return registration;
  } catch (err) {
    console.error('Service Worker registration failed:', err);
    return null;
  }
}