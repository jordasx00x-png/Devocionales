const { initializeApp, cert, getApps } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const nodemailer = require('nodemailer');
const { createWeeklyReportPdf } = require('./reportPdf');

const PROJECT_ID = 'gen-lang-client-0096772784';
const DATABASE_ID = 'ai-studio-3e8e22b2-dbda-4097-8ffd-fcc2588f6abf';
const TIME_ZONE = 'America/Mexico_City';
const DEFAULT_ADMIN_EMAIL = 'jordasx00x@gmail.com';

function localDate(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const values = {};
  for (const part of parts) if (part.type !== 'literal') values[part.type] = part.value;
  return values.year + '-' + values.month + '-' + values.day;
}

function shiftDate(value, days) {
  const result = new Date(value + 'T12:00:00Z');
  result.setUTCDate(result.getUTCDate() + days);
  return result.toISOString().slice(0, 10);
}

function getLastFullWeek() {
  const today = localDate(new Date());
  const todayUtc = new Date(today + 'T12:00:00Z');
  const daysSinceMonday = (todayUtc.getUTCDay() + 6) % 7;
  const thisMonday = shiftDate(today, -daysSinceMonday);
  const start = shiftDate(thisMonday, -7);
  const end = shiftDate(start, 5);
  const format = (value) => new Date(value + 'T12:00:00Z').toLocaleDateString('es-MX', {
    day: 'numeric', month: 'long', timeZone: 'UTC',
  });
  return { start, end, label: format(start) + ' al ' + format(end) };
}

function dateIsInWeek(timestamp, week) {
  if (!timestamp) return false;
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return false;
  const day = localDate(date);
  return day >= week.start && day <= week.end;
}

async function mapWithConcurrency(items, concurrency, mapper) {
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

function buildEntries(people, areaMap, planMap, week) {
  const publishedPlans = Array.from(planMap.values()).filter((plan) => plan.published === true);
  const entries = [];
  for (const person of people) {
    const member = person.member;
    const area = areaMap.get(member.areaId || '') || Array.from(areaMap.values()).find((item) => item.leaderUid === member.uid);
    const assignedPlan = area && area.assignedDevotionalId
      ? publishedPlans.find((plan) => plan.id === area.assignedDevotionalId)
      : undefined;
    const activityPlans = publishedPlans.filter((plan) => {
      const progress = person.progressByPlanId[plan.id];
      if (!progress || !Array.isArray(progress.days)) return false;
      return progress.days.some((day) =>
        dateIsInWeek(day.completedAt, week) ||
        dateIsInWeek(day.reflectionCompletedAt, week) ||
        (Array.isArray(day.quizAnsweredAt) && day.quizAnsweredAt.some((answerAt) => dateIsInWeek(answerAt, week)))
      );
    });
    const relevantPlans = Array.from(new Map(
      [...activityPlans, ...(assignedPlan ? [assignedPlan] : [])].map((plan) => [plan.id, plan])
    ).values());

    if (relevantPlans.length === 0) {
      entries.push({
        memberName: member.displayName || 'Miembro',
        areaName: area ? area.name : 'Sin área',
        accessStatus: member.active === false ? 'Acceso pausado' : 'Acceso activo',
        planTitle: 'Sin devocional asignado',
        completedDays: [],
        meditationCompleted: 0,
        meditationTotal: 0,
        comprehensionCorrect: 0,
        comprehensionAnswered: 0,
      });
      continue;
    }

    for (const plan of relevantPlans) {
      const progress = person.progressByPlanId[plan.id];
      const completedDays = [];
      let meditationCompleted = 0;
      let meditationTotal = 0;
      let comprehensionCorrect = 0;
      let comprehensionAnswered = 0;
      for (const day of (plan.days || []).slice(0, 6)) {
        const state = progress && Array.isArray(progress.days)
          ? progress.days.find((item) => Number(item.dayNumber) === Number(day.dayNumber))
          : undefined;
        if (state && state.completed === true && dateIsInWeek(state.completedAt, week)) {
          const dateLabel = new Date(state.completedAt).toLocaleDateString('es-MX', {
            weekday: 'short', day: 'numeric', month: 'short', timeZone: TIME_ZONE,
          });
          completedDays.push({
            dayNumber: day.dayNumber,
            title: day.title || 'Lectura',
            dateLabel,
          });
        }
        if (Array.isArray(day.questions) && day.questions.length > 0) {
          meditationTotal += 1;
          if (state && state.reflectionCompleted === true && dateIsInWeek(state.reflectionCompletedAt, week)) {
            meditationCompleted += 1;
          }
        }
        (Array.isArray(day.comprehensionQuiz) ? day.comprehensionQuiz : []).forEach((question, index) => {
          const selected = state && Array.isArray(state.quizAnswers) ? Number(state.quizAnswers[index] ?? -1) : -1;
          const answeredAt = state && Array.isArray(state.quizAnsweredAt) ? state.quizAnsweredAt[index] : '';
          if (selected >= 0 && dateIsInWeek(answeredAt, week)) {
            comprehensionAnswered += 1;
            if (selected === Number(question.correctIndex)) comprehensionCorrect += 1;
          }
        });
      }
      entries.push({
        memberName: member.displayName || 'Miembro',
        areaName: area ? area.name : 'Sin área',
        accessStatus: member.active === false ? 'Acceso pausado' : 'Acceso activo',
        planTitle: plan.title || 'Devocional semanal',
        completedDays,
        meditationCompleted,
        meditationTotal,
        comprehensionCorrect,
        comprehensionAnswered,
      });
    }
  }
  return entries.sort((left, right) =>
    left.areaName.localeCompare(right.areaName, 'es') || left.memberName.localeCompare(right.memberName, 'es')
  );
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
  if (missing.length) throw new Error('Faltan secretos de GitHub Actions: ' + missing.join(', '));

  const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON);
  const app = getApps()[0] || initializeApp({
    credential: cert(serviceAccount),
    projectId: PROJECT_ID,
  });
  const db = getFirestore(app, DATABASE_ID);

  const [memberDocs, areaDocs, devotionalDocs, adminDocs, pastorDocs] = await Promise.all([
    db.collection('members').get(),
    db.collection('churchAreas').get(),
    db.collection('groupDevotionals').get(),
    db.collection('admins').get(),
    db.collection('pastors').get(),
  ]);

  const pastorUids = new Set(pastorDocs.docs.map((doc) => doc.id));
  const areas = areaDocs.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
  const areaMap = new Map(areas.map((area) => [area.id, area]));
  const planMap = new Map(devotionalDocs.docs.map((doc) => [doc.id, { id: doc.id, ...doc.data() }]));
  const memberMap = new Map(
    memberDocs.docs
      .filter((doc) => !pastorUids.has(doc.id))
      .map((doc) => {
        const data = doc.data();
        return [doc.id, {
          uid: doc.id,
          displayName: data.displayName || 'Miembro',
          active: data.active !== false,
          role: data.role || 'member',
          areaId: data.areaId || '',
        }];
      })
  );

  const profilePromises = new Map();
  const getProfile = (uid) => {
    if (!profilePromises.has(uid)) {
      profilePromises.set(uid, db.collection('users').doc(uid).get().then((snap) => snap.exists ? snap.data() : null));
    }
    return profilePromises.get(uid);
  };

  for (const area of areas) {
    if (!area.leaderUid || memberMap.has(area.leaderUid)) continue;
    const profile = await getProfile(area.leaderUid);
    memberMap.set(area.leaderUid, {
      uid: area.leaderUid,
      displayName: profile && profile.displayName ? profile.displayName : 'Encargado',
      active: true,
      role: 'member',
      areaId: area.id,
    });
  }

  const members = Array.from(memberMap.values());
  const people = await mapWithConcurrency(members, 8, async (member) => {
    const progressSnap = await db.collection('users').doc(member.uid).collection('progress').get();
    const progressByPlanId = {};
    for (const doc of progressSnap.docs) progressByPlanId[doc.id] = doc.data();
    return { member, progressByPlanId };
  });
  const week = getLastFullWeek();
  const emailTransport = nodemailer.createTransport({
    host: process.env.REPORT_SMTP_HOST,
    port: Number(process.env.REPORT_SMTP_PORT),
    secure: Number(process.env.REPORT_SMTP_PORT) === 465,
    auth: {
      user: process.env.REPORT_SMTP_USER,
      pass: process.env.REPORT_SMTP_PASSWORD,
    },
  });

  const admins = new Set(
    (process.env.ADMIN_REPORT_EMAILS || DEFAULT_ADMIN_EMAIL)
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean)
  );
  const adminUids = adminDocs.docs.map((doc) => doc.id);
  const adminProfiles = await mapWithConcurrency(adminUids, 8, getProfile);
  for (const profile of adminProfiles) {
    if (profile && profile.email) admins.add(String(profile.email).trim().toLowerCase());
  }

  const sendPdf = async (recipient, filename, pdf, subject, text) => {
    await emailTransport.sendMail({
      from: process.env.REPORT_FROM_EMAIL,
      to: recipient,
      subject,
      text,
      attachments: [{ filename, content: pdf, contentType: 'application/pdf' }],
    });
  };

  const adminReportPeople = [...people];
  for (const area of areas) {
    const leader = people.find((person) => person.member.uid === area.leaderUid);
    if (leader && !adminReportPeople.some((person) => person.member.uid === leader.member.uid && person.member.areaId === area.id)) {
      adminReportPeople.push({ ...leader, member: { ...leader.member, areaId: area.id } });
    }
  }
  const adminEntries = buildEntries(adminReportPeople, areaMap, planMap, week);
  const adminPdf = createWeeklyReportPdf({
    title: 'Fuego Nuevo · Reporte general',
    periodLabel: 'Semana del ' + week.label,
    entries: adminEntries,
  });
  const errors = [];
  let emailsSent = 0;
  for (const recipient of admins) {
    try {
      await sendPdf(
        recipient,
        'reporte-general-' + week.start + '.pdf',
        adminPdf,
        'Fuego Nuevo · Reporte semanal · ' + week.label,
        'Adjunto está el reporte general de avance del periodo ' + week.label + '.',
      );
      emailsSent += 1;
    } catch (error) {
      errors.push(error);
    }
  }

  const areaPeople = new Map();
  for (const area of areas) {
    const roster = people.filter((person) => person.member.areaId === area.id);
    const leader = area.leaderUid ? people.find((person) => person.member.uid === area.leaderUid) : undefined;
    const scoped = leader && !roster.some((person) => person.member.uid === leader.member.uid)
      ? [...roster, { ...leader, member: { ...leader.member, areaId: area.id } }]
      : roster;
    areaPeople.set(area.id, scoped);
  }

  for (const area of areas) {
    if (!area.leaderUid) continue;
    const profile = await getProfile(area.leaderUid);
    const recipient = profile && profile.email ? String(profile.email).trim().toLowerCase() : '';
    if (!recipient) continue;
    const entries = buildEntries(areaPeople.get(area.id) || [], areaMap, planMap, week);
    const pdf = createWeeklyReportPdf({
      title: 'Fuego Nuevo · ' + (area.name || 'Reporte del equipo'),
      periodLabel: 'Semana del ' + week.label,
      entries,
    });
    try {
      await sendPdf(
        recipient,
        'reporte-' + String(area.name || 'equipo').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + week.start + '.pdf',
        pdf,
        'Fuego Nuevo · Reporte semanal de ' + (area.name || 'tu equipo') + ' · ' + week.label,
        'Adjunto está el reporte semanal de tu área. El PDF muestra estados y puntajes, no respuestas de meditación.',
      );
      emailsSent += 1;
    } catch (error) {
      errors.push(error);
    }
  }

  console.log('Reportes PDF generados para ' + adminEntries.length + ' registros; correos enviados: ' + emailsSent + '.');
  if (errors.length) {
    console.error('Uno o más envíos de reportes no pudieron completarse.');
    throw new Error('Fallaron ' + errors.length + ' envíos de correo.');
  }
}

main().catch((error) => {
  console.error('No se pudo completar el envío semanal de reportes:', error.message || 'error desconocido');
  process.exitCode = 1;
});
