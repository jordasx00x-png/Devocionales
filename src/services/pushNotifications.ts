import { getApp } from 'firebase/app';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { deleteToken, getMessaging, getToken, isSupported } from 'firebase/messaging';
import { db } from '../lib/firebase';
import { registerReminderServiceWorker } from '../utils/notifications';

const DEVICE_ID_KEY = 'fuego-nuevo-push-device-id-v1';
const OWNER_UID_KEY = 'fuego-nuevo-push-owner-uid-v1';

function getDeviceId(): string {
  const existing = window.localStorage.getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const generated = typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : Array.from(crypto.getRandomValues(new Uint8Array(16)))
        .map((value) => value.toString(16).padStart(2, '0'))
        .join('');
  window.localStorage.setItem(DEVICE_ID_KEY, generated);
  return generated;
}

function getDevicePlatform(): 'web' | 'ios' | 'android' {
  const userAgent = navigator.userAgent.toLowerCase();
  if (/iphone|ipad|ipod/.test(userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) {
    return 'ios';
  }
  if (/android/.test(userAgent)) return 'android';
  return 'web';
}

export async function registerDevicePushToken(uid: string): Promise<void> {
  const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY?.trim();
  if (!vapidKey) {
    throw new Error('Falta configurar la clave pública de notificaciones web en el proyecto.');
  }
  if (!(await isSupported())) {
    throw new Error('Este navegador no admite notificaciones remotas.');
  }

  const registration = await registerReminderServiceWorker();
  if (!registration) {
    throw new Error('No se pudo registrar el service worker de notificaciones.');
  }

  const messaging = getMessaging(getApp());
  const previousOwnerUid = window.localStorage.getItem(OWNER_UID_KEY);
  if (previousOwnerUid && previousOwnerUid !== uid) {
    try {
      await deleteToken(messaging);
    } catch {
      // Firebase may already have invalidated the previous device token.
    }
  }

  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });
  if (!token) throw new Error('Firebase no devolvió un token de notificaciones.');

  const deviceId = getDeviceId();
  const tokenRef = doc(db, 'users', uid, 'pushTokens', deviceId);
  const tokenSnapshot = await getDoc(tokenRef);
  const tokenData = {
    ownerId: uid,
    token,
    platform: getDevicePlatform(),
    updatedAt: serverTimestamp(),
  };

  if (tokenSnapshot.exists()) {
    await updateDoc(tokenRef, tokenData);
  } else {
    await setDoc(tokenRef, {
      ...tokenData,
      createdAt: serverTimestamp(),
    });
  }

  window.localStorage.setItem(OWNER_UID_KEY, uid);
}

export async function unregisterDevicePushToken(uid: string): Promise<void> {
  const deviceId = window.localStorage.getItem(DEVICE_ID_KEY);
  const tokenRef = deviceId ? doc(db, 'users', uid, 'pushTokens', deviceId) : null;
  const supportsMessaging = await isSupported().catch(() => false);
  const messaging = supportsMessaging ? getMessaging(getApp()) : null;

  const operations: Array<Promise<unknown>> = [];
  if (tokenRef) operations.push(deleteDoc(tokenRef));
  if (messaging) operations.push(deleteToken(messaging));

  const results = await Promise.allSettled(operations);
  window.localStorage.removeItem(OWNER_UID_KEY);
  const failed = results.find((result) => result.status === 'rejected');
  if (failed?.status === 'rejected') throw failed.reason;
}
