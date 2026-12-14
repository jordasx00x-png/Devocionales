const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const nodemailer = require('nodemailer');

const PROJECT_ID = 'gen-lang-client-0096772784';
const DATABASE_ID = 'ai-studio-3e8e22b2-dbda-4097-8ffd-fcc2588f6abf';
const TIME_ZONE = 'America/Mexico_City';
const DEFAULT_ADMIN_EMAIL = 'jordasx00x@gmail.com';

function localDate(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values = {};
  for (const part of parts) {
    if (part.type !== 'literal') values[part.type] = part.value;
  }
  return `${values.year}-${values.month}-${values.day}`;
}

function shiftDate(dateStr, days) {
  const result = new Date(`${dateStr}T12:00:00Z`);
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function getLocalWeekday(dateStr) {
  return new Date(`${dateStr}T12:00:00Z`).getUTCDay(); // 0=Sun, 1=Mon ... 6=Sat
}

function getWeekMonday(dateStr) {
  const jsDay = getLocalWeekday(dateStr);
  const daysSinceMonday = (jsDay + 6) % 7;
  return shiftDate(dateStr, -daysSinceMonday);
}

function getNextMonday(dateStr) {
  const jsDay = getLocalWeekday(dateStr);
  const daysUntilMonday = jsDay === 0 ? 1 : 8 - jsDay;
  return shiftDate(dateStr, daysUntilMonday);
}

function toTimestampDate(value) {
  if (!value) return null;
  if (typeof value.toDate === 'function') return value.toDate();
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) ? parsed : null;
  }
  return null;
}

async function mapWithConcurrency(items, concurrency, mapper) {
  if (items.length === 0) return [];
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (true) {
      const index = next;
      next += 1;
      if (index >= items.length) return;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

async function main() {
  const required = [
    'FIREBASE_SERVICE_ACCOUNT_JSON',
    'REPORT_SMTP_HOST',
    'REPORT_SMTP_PORT',
    'REPORT_SMTP_USER',
    'REPORT_SMTP_PASSWORD',
    'REPORT_FROM_EMAIL',
  ];
  const missing = required.filter((name) => !process.env[name]);
  if (missing.length) {
    throw new Error(`Faltan secretos de GitHub Actions: ${missing.join(', ')}`);
  }

  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const app = getApps()[0] || initializeApp({
    credential: cert(serviceAccount),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app, DATABASE_ID);

  const today = localDate(new Date());
  const jsDay = getLocalWeekday(today);
  const thisMonday = getWeekMonday(today);
  const thursdayDate = shiftDate(thisMonday, 3);
  const nextMonday = getNextMonday(today);

  const [adminDocs, pastorDocs, areaDocs, memberDocs, devotionalDocs] = await Promise.all([
    db.collection('admins').get(),
    db.collection('pastors').get(),
    db.collection('churchAreas').get(),
    db.collection('members').get(),
    db.collection('groupDevotionals').get(),
  ]);

  const profileCache = new Map();
  const getProfile = (uid) => {
    if (!uid) return Promise.resolve(null);
    if (!profileCache.has(uid)) {
      profileCache.set(
        uid,
        db
          .collection('users')
          .doc(uid)
          .get()
          .then((snap) => (snap.exists ? snap.data() : null))
      );
    }
    return profileCache.get(uid);
  };

  const areas = areaDocs.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const devotionals = devotionalDocs.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const devotionalById = new Map(devotionals.map((d) => [d.id, d]));
  const pastorUids = new Set(pastorDocs.docs.map((doc) => doc.id));

  const emailTransport = nodemailer.createTransport({
    host: process.env.REPORT_SMTP_HOST,
    port: Number(process.env.REPORT_SMTP_PORT),
    secure: Number(process.env.REPORT_SMTP_PORT) === 465,
    auth: {
      user: process.env.REPORT_SMTP_USER,
      pass: process.env.REPORT_SMTP_PASSWORD,
    },
  });

  const sendReminderEmail = async (to, subject, text) => {
    await emailTransport.sendMail({
      from: process.env.REPORT_FROM_EMAIL,
      to,
      subject,
      text,
    });
  };

  let sentCount = 0;
  const errors = [];

  // 1. Admin & Pastors: 2 days before devotional ends (Thursday, plus Fri-Sun if none created since Thursday)
  if (jsDay === 4 || jsDay === 5 || jsDay === 6 || jsDay === 0) {
    const hasNewSinceThursday = devotionals.some((item) => {
      const ts = toTimestampDate(item.createdAt) || toTimestampDate(item.updatedAt);
      if (!ts) return false;
      return localDate(ts) >= thursdayDate;
    });

    if (!hasNewSinceThursday) {
      const recipientEmails = new Set(
        (process.env.ADMIN_REPORT_EMAILS || DEFAULT_ADMIN_EMAIL)
          .split(',')
          .map((e) => e.trim().toLowerCase())
          .filter(Boolean)
      );
      const leaderOrPastorUids = [
        ...adminDocs.docs.map((d) => d.id),
        ...pastorDocs.docs.map((d) => d.id),
      ];
      const profiles = await mapWithConcurrency(leaderOrPastorUids, 8, getProfile);
      for (const profile of profiles) {
        if (profile && profile.email) {
          recipientEmails.add(String(profile.email).trim().toLowerCase());
        }
      }

      const subject =
        jsDay === 4
          ? 'Fuego Nuevo · Faltan 2 días para que termine el devocional'
          : 'Fuego Nuevo · Recordatorio para crear el devocional de la próxima semana';
      const body =
        jsDay === 4
          ? 'Este sábado termina el devocional semanal (Día 6). Ingresa a Fuego Nuevo para crear uno o varios devocionales nuevos para la próxima semana.'
          : 'Aún no se registran nuevos devocionales desde el jueves. Ingresa a Fuego Nuevo para preparar el contenido de la próxima semana.';

      for (const email of recipientEmails) {
        try {
          await sendReminderEmail(email, subject, body);
          sentCount += 1;
        } catch (err) {
          errors.push(err);
        }
      }
    }
  }

  // 2. Area Leaders (Encargados): 1 day before end (Fri) or weekend before Monday (Sat/Sun) if no next-week devotional
  if (jsDay === 5 || jsDay === 6 || jsDay === 0) {
    for (const area of areas) {
      if (!area.leaderUid) continue;
      const nextReady =
        (area.nextDevotionalId && area.nextWeekStart === nextMonday) ||
        (area.assignedDevotionalId && area.assignedWeekStart === nextMonday);
      if (nextReady) continue;

      const profile = await getProfile(area.leaderUid);
      const email = profile && profile.email ? String(profile.email).trim().toLowerCase() : '';
      if (!email) continue;

      const subject =
        jsDay === 5
          ? `Fuego Nuevo · Falta 1 día: elige el devocional para ${area.name || 'tu área'}`
          : `Fuego Nuevo · Agrega el devocional de la siguiente semana para ${area.name || 'tu área'}`;
      const body =
        jsDay === 5
          ? `Mañana concluye el devocional semanal de ${area.name || 'tu área'}. Ingresa a Fuego Nuevo en “Elegir devocional” para programar el de la siguiente semana.`
          : `${area.name || 'Tu área'} aún no tiene un devocional asignado para iniciar el lunes. Ingresa a Fuego Nuevo para elegir uno para tu equipo.`;

      try {
        await sendReminderEmail(email, subject, body);
        sentCount += 1;
      } catch (err) {
        errors.push(err);
      }
    }
  }

  // 3. Members (and Area Leaders as readers): Monday morning prompt to start Day 1
  if (jsDay === 1) {
    const activeMembers = memberDocs.docs
      .filter((doc) => !pastorUids.has(doc.id))
      .map((doc) => ({ uid: doc.id, ...doc.data() }))
      .filter((m) => m.active !== false && Boolean(m.areaId));

    const areaById = new Map(areas.map((a) => [a.id, a]));

    await mapWithConcurrency(activeMembers, 6, async (member) => {
      const area = areaById.get(member.areaId);
      if (!area) return;

      const effectivePlanId =
        area.nextDevotionalId && area.nextWeekStart && area.nextWeekStart <= thisMonday
          ? area.nextDevotionalId
          : area.assignedDevotionalId && (!area.assignedWeekStart || area.assignedWeekStart === thisMonday)
            ? area.assignedDevotionalId
            : '';

      if (!effectivePlanId) return;
      const plan = devotionalById.get(effectivePlanId);
      if (!plan || plan.published !== true) return;

      const progressSnap = await db
        .collection('users')
        .doc(member.uid)
        .collection('progress')
        .doc(effectivePlanId)
        .get();
      if (progressSnap.exists) {
        const progressData = progressSnap.data();
        const day1 = Array.isArray(progressData?.days)
          ? progressData.days.find((d) => Number(d.dayNumber) === 1)
          : null;
        if (day1 && day1.completed === true) return;
      }

      const profile = await getProfile(member.uid);
      const email = profile && profile.email ? String(profile.email).trim().toLowerCase() : '';
      if (!email) return;

      const subject = `Fuego Nuevo · ¡Feliz lunes! Inicia «${plan.title || 'tu devocional'}»`;
      const body = `Hoy lunes inicia una nueva semana devocional en ${area.name || 'tu equipo'}. Ingresa a Fuego Nuevo para comenzar el Día 1 de «${plan.title || 'Devocional semanal'}».`;

      try {
        await sendReminderEmail(email, subject, body);
        sentCount += 1;
      } catch (err) {
        errors.push(err);
      }
    });
  }

  console.log(`Recordatorios por correo procesados (${today}). Correos enviados: ${sentCount}.`);
  if (errors.length > 0) {
    throw new Error(`Fallaron ${errors.length} envíos de recordatorios.`);
  }
}

main().catch((error) => {
  console.error('Error al enviar recordatorios por correo:', error.message || 'error desconocido');
  process.exitCode = 1;
});
