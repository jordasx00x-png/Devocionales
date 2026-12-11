export type PushPermissionState = 'granted' | 'denied' | 'default' | 'unsupported';

export function getNotificationPermission(): PushPermissionState {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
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
}): Promise<PushDispatchResult> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return { deliveredViaBrowser: false, reason: 'unsupported' };
  }

  if (Notification.permission !== 'granted') {
    return { deliveredViaBrowser: false, reason: Notification.permission };
  }

  const options: NotificationOptions = {
    body: params.body,
    tag: `senda-reminder-${params.planId}`,
    data: {
      planId: params.planId,
      url: `${new URL(import.meta.env.BASE_URL, window.location.origin).toString()}?view=reader`,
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
