export type PushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported' | 'setup-required';

export function getNotificationPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'denied') return 'denied';
  if (!import.meta.env.VITE_FIREBASE_VAPID_KEY) return 'setup-required';
  return Notification.permission as PushPermissionState;
}

export async function registerReminderServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL });
    void registration.update().catch(() => {});
    return registration;
  } catch {
    return null;
  }
}

export async function requestPushPermission(): Promise<PushPermissionState> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    if (result === 'granted') {
      await registerReminderServiceWorker();
    }
    return result as PushPermissionState;
  } catch {
    return getNotificationPermission();
  }
}

export interface PushDispatchResult {
  deliveredViaBrowser: boolean;
  reason?: string;
}

export async function dispatchDevotionalPushNotification(params: {
  title: string;
  body: string;
  planId: string;
  tag?: string;
  targetTab?: string;
  dayNumber?: number;
}): Promise<PushDispatchResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { deliveredViaBrowser: false, reason: 'unsupported' };
  }

  if (Notification.permission !== 'granted') {
    return { deliveredViaBrowser: false, reason: Notification.permission };
  }

  const options: NotificationOptions & {
    vibrate?: number[];
    requireInteraction?: boolean;
    renotify?: boolean;
    silent?: boolean;
  } = {
    body: params.body,
    tag: params.tag || `senda-reminder-${params.planId}`,
    vibrate: [250, 100, 250, 100, 250],
    requireInteraction: true,
    renotify: true,
    silent: false,
    icon: `${import.meta.env.BASE_URL}icons/senda.svg`,
    badge: `${import.meta.env.BASE_URL}icons/senda.svg`,
    data: {
      planId: params.planId,
      targetTab: params.targetTab || 'reader',
      dayNumber: params.dayNumber ?? null,
      url: `${new URL(import.meta.env.BASE_URL, window.location.origin).toString()}?view=${encodeURIComponent(params.targetTab || 'reader')}`,
    },
  };

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration(`${import.meta.env.BASE_URL}sw.js`);
      if (reg && 'showNotification' in reg) {
        await reg.showNotification(params.title, options);
        return { deliveredViaBrowser: true };
      }
    }
    new Notification(params.title, options);
    return { deliveredViaBrowser: true };
  } catch {
    return { deliveredViaBrowser: false, reason: 'dispatch-failed' };
  }
}
