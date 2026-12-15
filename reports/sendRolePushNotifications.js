const crypto = require('node:crypto');
const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const { getMessaging } = require('firebase-admin/messaging');

const PROJECT_ID = 'gen-lang-client-0096772784';
const DATABASE_ID = 'ai-studio-3e8e22b2-dbda-4097-8ffd-fcc2588f6abf';
const TIME_ZONE = 'America/Mexico_City';
const APP_URL = 'https://jordasx00x-png.github.io/Devocionales/';
const DEFAULT_ADMIN_EMAIL = 'jordasx00x@gmail.com';

function mexicoDateParts(date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: TIME_ZONE,
    weekday: 'short',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = {};
  for (const part of parts) if (part.type !== 'literal') values[part.type] = part.value;
  const weekday = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[values.weekday];
  return {
    key: values.year + '-' + values.month + '-' + values.day,
    weekday,
  };
}

function shiftDate(dateKey, days) {
  const date = new Date(dateKey + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function mondayForDate(dateKey) {
  const date = new Date(dateKey + 'T12:00:00Z');
  return shiftDate(dateKey, -((date.getUTCDay() + 6) % 7));
}

function safeString(value, fallback = '') {
  return typeof value === 'string' ? value.trim().slice(0, 180) : fallback;
}

function makeAppUrl(targetTab) {
  return APP_URL + '?view=' + encodeURIComponent(targetTab);
}

async function mapWithConcurrency(items, limit, callback) {
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const index = next++;
      await callback(items[index]);
    }
  });
  await Promise.all(workers);
}

function initializeServices() {
  const raw = process.env.FIREBASE_PUSH_SERVICE_ACCOUNT_JSON;
  if (!raw) throw new Error('FIREBASE_PUSH_SERVICE_ACCOUNT_JSON no está configurado.');
  const serviceAccount = JSON.parse(raw);
  if (serviceAccount.project_id !== PROJECT_ID) {
    throw new Error('La cuenta de servicio no pertenece al proyecto Firebase principal.');
  }
  const name = 'weekly-push-scheduler';
  const app = getApps().find((entry) => entry.name === name) || initializeApp({
    credential: cert(serviceAccount),
    projectId: PROJECT_ID,
  }, name);
  return {
    db: getFirestore(app, DATABASE_ID),
    messaging: getMessaging(app),
  };
}

async function sendNotice(db, messaging, uid, notice) {
  const tokenSnapshot = await db.collection('users').doc(uid).collection('pushTokens').get();
  const tokenDocs = tokenSnapshot.docs.filter((entry) => {
    const token = entry.get('token');
    return typeof token === 'string' && token.length >= 20;
  });
  if (!tokenDocs.length) return { sent: 0, skipped: 1 };

  const logId = crypto.createHash('sha256').update(notice.id + ':' + uid).digest('hex');
  const deliveryRef = db.collection('pushNotificationDeliveries').doc(logId);
  const claimed = await db.runTransaction(async (transaction) => {
    const previous = await transaction.get(deliveryRef);
    if (previous.exists && previous.get('status') === 'sent') return false;
    if (previous.exists && previous.get('status') === 'sending') return false;
    transaction.set(deliveryRef, {
      notificationId: notice.id,
      uid,
      status: 'sending',
      attemptedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return true;
  });
  if (!claimed) return { sent: 0, skipped: 1 };

  let successCount = 0;
  let invalidCount = 0;
  try {
    for (let offset = 0; offset < tokenDocs.length; offset += 500) {
      const batch = tokenDocs.slice(offset, offset + 500);
      const messages = batch.map((entry) => ({
        token: entry.get('token'),
        data: {
          title: notice.title,
          body: notice.body,
          targetTab: notice.targetTab,
          url: notice.url,
          tag: notice.id,
          notificationId: notice.id,
        },
        webpush: {
          headers: { TTL: '86400', Urgency: 'high' },
        },
      }));
      const response = await messaging.sendEach(messages);
      for (let index = 0; index < response.responses.length; index += 1) {
        const result = response.responses[index];
        if (result.success) {
          successCount += 1;
          continue;
        }
        const code = result.error?.code || '';
        if (code === 'messaging/registration-token-not-registered' || code === 'messaging/invalid-registration-token') {
          invalidCount += 1;
          await batch[index].ref.delete().catch(() => {});
        }
      }
    }

    await deliveryRef.set({
      status: successCount > 0 ? 'sent' : 'failed',
      sentCount: successCount,
      removedInvalidTokenCount: invalidCount,
      completedAt: FieldValue.serverTimestamp(),
    }, { merge: true });
    return { sent: successCount, skipped: 0 };
  } catch (error) {
    await deliveryRef.set({
      status: 'failed',
      errorCode: safeString(error?.code, 'send-failed'),
      completedAt: FieldValue.serverTimestamp(),
    }, { merge: true }).catch(() => {});
    throw error;
  }
}

async function sendToUsers(db, messaging, recipients, notice) {
  const unique = Array.from(new Set(recipients.filter(Boolean)));
  const results = [];
  await mapWithConcurrency(unique, 8, async (uid) => {
    const result = await sendNotice(db, messaging, uid, {
      ...notice,
      url: makeAppUrl(notice.targetTab),
    });
    results.push(result);
  });
  return {
    users: unique.length,
    sent: results.reduce((sum, value) => sum + value.sent, 0),
    skipped: results.reduce((sum, value) => sum + value.skipped, 0),
  };
}

async function notifyAdministratorsAndPastors(db, messaging, dateKey) {
  const [admins, pastors, defaultAdmin] = await Promise.all([
    db.collection('admins').get(),
    db.collection('pastors').get(),
    db.collection('users').where('email', '==', DEFAULT_ADMIN_EMAIL).limit(5).get(),
  ]);
  const userIds = [
    ...admins.docs.map((entry) => entry.id),
    ...pastors.docs.map((entry) => safeString(entry.get('uid'), entry.id)),
    ...defaultAdmin.docs.map((entry) => entry.id),
  ];
  const result = await sendToUsers(db, messaging, userIds, {
    id: 'admin_pastor_create_' + dateKey,
    title: 'Faltan 2 días para que termine el devocional',
    body: 'El sábado concluye la semana. Crea uno o varios devocionales para que los encargados elijan el próximo.',
    targetTab: 'create',
  });
  console.log(JSON.stringify({ audience: 'admin-pastor', dateKey, ...result }));
}

async function notifyAreaLeaders(db, messaging, dateKey, upcomingMonday) {
  const areas = await db.collection('churchAreas').get();
  const pendingByLeader = new Map();
  for (const areaDoc of areas.docs) {
    const data = areaDoc.data();
    const leaderUid = safeString(data.leaderUid);
    if (!leaderUid) continue;
    const hasUpcomingAssignment =
      (safeString(data.nextDevotionalId) && safeString(data.nextWeekStart) === upcomingMonday) ||
      (safeString(data.assignedDevotionalId) && safeString(data.assignedWeekStart) === upcomingMonday);
    if (hasUpcomingAssignment) continue;
    const item = pendingByLeader.get(leaderUid) || [];
    item.push(safeString(data.name, 'tu área') || 'tu área');
    pendingByLeader.set(leaderUid, item);
  }

  const recipients = Array.from(pendingByLeader.entries());
  await mapWithConcurrency(recipients, 8, async ([uid, areaNames]) => {
    const names = areaNames.slice(0, 4).join(', ');
    const suffix = areaNames.length > 4 ? ' y otras áreas' : '';
    await sendNotice(db, messaging, uid, {
      id: 'leader_assign_' + dateKey + '_' + uid.replace(/[^a-zA-Z0-9_-]/g, '_'),
      title: 'Falta 1 día para el cierre semanal',
      body: 'Mañana termina el devocional. Elige el de la próxima semana para: ' + names + suffix + '.',
      targetTab: 'area-selection',
      url: makeAppUrl('area-selection'),
    });
  });
  console.log(JSON.stringify({ audience: 'leaders', dateKey, users: recipients.length }));
}

async function notifyMembers(db, messaging, dateKey) {
  const members = await db.collection('members').where('active', '==', true).get();
  const recipients = members.docs.map((entry) => safeString(entry.get('uid'), entry.id));
  const result = await sendToUsers(db, messaging, recipients, {
    id: 'member_start_' + dateKey,
    title: 'Hoy inicia tu devocional semanal',
    body: 'Abre Fuego Nuevo para comenzar el Día 1 del devocional que eligió el encargado de tu área.',
    targetTab: 'reader',
  });
  console.log(JSON.stringify({ audience: 'members', dateKey, ...result }));
}

async function main() {
  const { db, messaging } = initializeServices();
  const today = mexicoDateParts(new Date());
  const mondayKey = mondayForDate(today.key);
  const upcomingMonday = shiftDate(mondayKey, 7);

  if (today.weekday === 4) {
    await notifyAdministratorsAndPastors(db, messaging, today.key);
    return;
  }
  if (today.weekday === 5) {
    await notifyAreaLeaders(db, messaging, today.key, upcomingMonday);
    return;
  }
  if (today.weekday === 1) {
    await notifyMembers(db, messaging, today.key);
    return;
  }
  console.log(JSON.stringify({ result: 'not-scheduled-day', dateKey: today.key, weekday: today.weekday }));
}

main().catch((error) => {
  console.error('No se pudieron enviar las notificaciones semanales:', error);
  process.exitCode = 1;
});
