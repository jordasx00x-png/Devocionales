import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  buildGroupDevotionalPayload,
  buildPreviewRoleNotification,
  buildSharedPlanPayload,
  calculatePlanProgress,
  createBlankPastorTemplatePlan,
  extractMemberProgressPayload,
  extractPlanHighlightedVerses,
  formatPlanForShare,
  getAssignableWeekMondayKey,
  getCurrentDevotionalWeekdayIndex,
  getEffectiveAreaAssignedWeekStart,
  getFirstAccessibleDay,
  getGroupDevotionalWeekStatus,
  getNextMondayDateKey,
  getNextPendingDay,
  getReminderMinuteKey,
  getRoleWeeklyNotifications,
  getWeekMondayDateKey,
  hasAreaNextWeekDevotional,
  isAdminEmail,
  isAreaDevotionalExpired,
  isDevotionalDayLocked,
  mergeGroupDevotionalWithProgress,
  normalizeComprehensionQuiz,
  normalizeReminder,
  resolveEffectiveChurchArea,
  sanitizePlan,
  scoreComprehensionQuiz,
  shouldAssignForNextWeek,
  shouldTriggerReminder,
  summarizeMemberPlanMeditations,
} from './planLogic';
import { SEED_PLANS } from '../data/seedPlans';

test('sanitizePlan enforces blueprint limits and produces 6 bounded days', () => {
  const longTitle = 'A'.repeat(250);
  const sanitized = sanitizePlan(
    {
      ...SEED_PLANS[0],
      id: 'bad id!@# 123',
      title: longTitle,
      estimatedMinutes: 120,
    },
    'user_123'
  );

  assert.equal(sanitized.id, 'badid123');
  assert.equal(sanitized.title.length, BLUEPRINT_LIMITS.titleMax);
  assert.equal(sanitized.estimatedMinutes, 60);
  assert.equal(sanitized.days.length, 6);
});

test('normalizeReminder validates HH:MM and unique daysOfWeek', () => {
  const invalid = normalizeReminder({
    enabled: true,
    time: '99:99',
    daysOfWeek: [5, 1, 5, 9, -1],
    customMessage: 'Recuerda leer hoy',
  });

  assert.equal(invalid.time, '07:30');
  assert.deepEqual(invalid.daysOfWeek, [1, 5]);
  assert.equal(invalid.enabled, true);
});

test('calculatePlanProgress computes completed count and percentage accurately', () => {
  const baseDays = SEED_PLANS[0].days.map((d, idx) => ({
    ...d,
    completed: idx < 3,
  }));

  const progress = calculatePlanProgress(baseDays);
  assert.equal(progress.completedCount, 3);
  assert.equal(progress.totalCount, 6);
  assert.equal(progress.percentage, 50);
});

test('extractPlanHighlightedVerses extracts highlighted verses across plans', () => {
  const plan = sanitizePlan(SEED_PLANS[0], 'local');
  plan.days[0].highlighted = true;
  plan.days[0].highlightTone = 'sage';
  plan.days[0].personalNote = 'Confiar cada mañana';
  plan.days[1].highlighted = false;

  const verses = extractPlanHighlightedVerses([plan]);
  assert.ok(verses.some((v) => v.planId === plan.id && v.dayNumber === 1 && v.tone === 'sage'));
  assert.ok(!verses.some((v) => v.planId === plan.id && v.dayNumber === 2));
});

test('shouldTriggerReminder matches exact day, HH:MM, and deduplicates same minute', () => {
  const plan = sanitizePlan(SEED_PLANS[0], 'local');
  const wed = new Date(2026, 11, 9, 7, 30, 0);
  plan.reminder = {
    enabled: true,
    time: '07:30',
    daysOfWeek: [wed.getDay()],
    customMessage: 'Lectura matutina',
  };

  const fired = new Set<string>();
  assert.equal(shouldTriggerReminder(plan, wed, fired), true);

  fired.add(getReminderMinuteKey(plan.id, wed));
  assert.equal(shouldTriggerReminder(plan, wed, fired), false);

  const wrongMinute = new Date(2026, 11, 9, 7, 31, 0);
  assert.equal(shouldTriggerReminder(plan, wrongMinute, fired), false);
});

test('getNextPendingDay returns first incomplete day', () => {
  const plan = sanitizePlan(SEED_PLANS[0], 'local');
  plan.days[0].completed = true;
  plan.days[1].completed = false;

  assert.equal(getNextPendingDay(plan).dayNumber, 2);
});

test('buildSharedPlanPayload strips private notes and reminder config while keeping study context', () => {
  const plan = sanitizePlan(SEED_PLANS[0], 'user_1');
  plan.days[0].personalNote = 'Nota privada íntima';
  const shared = buildSharedPlanPayload(plan, 'share_abc', 'user_1', 'María');

  assert.equal(shared.shareId, 'share_abc');
  assert.equal(shared.authorName, 'María');
  assert.equal('personalNote' in shared.days[0], false);
  assert.equal('reminder' in shared, false);
  assert.ok(shared.days[0].passageContext.length > 20);
  assert.ok(shared.days[0].crossReferences.length >= 2);
});

test('sanitizePlan clamps passageContext, reflection, and crossReferences cleanly', () => {
  const plan = sanitizePlan(
    {
      ...SEED_PLANS[0],
      days: [
        {
          ...SEED_PLANS[0].days[0],
          passageContext: 'C'.repeat(2000),
          reflection: 'R'.repeat(7000),
          crossReferences: ['Ref 1', 'Ref 2', 'Ref 3', 'Ref 4', 'Ref 5'],
        },
        ...SEED_PLANS[0].days.slice(1),
      ],
    },
    'local'
  );

  assert.equal(plan.days[0].passageContext.length, BLUEPRINT_LIMITS.passageContextMax);
  assert.equal(plan.days[0].reflection.length, BLUEPRINT_LIMITS.reflectionMax);
  assert.equal(plan.days[0].crossReferences.length, 4);
});

test('formatPlanForShare renders clean readable text with share URL and context', () => {
  const text = formatPlanForShare(SEED_PLANS[0], 'https://example.com/?plan=abc');
  assert.ok(text.includes(SEED_PLANS[0].title));
  assert.ok(text.includes('Contexto:'));
  assert.ok(text.includes('Leer plan interactivo: https://example.com/?plan=abc'));
});

test('normalizeComprehensionQuiz clamps lengths, caps at 5 items, and preserves valid correctIndex', () => {
  const longQuestion = 'Q'.repeat(300);
  const raw = Array.from({ length: 7 }, (_, i) => ({
    question: `${longQuestion} ${i}`,
    options: ['Opción A', 'Opción B', 'Opción C', 'Opción D', 'Opción E'],
    correctIndex: i === 0 ? 99 : 2,
    explanation: 'E'.repeat(400),
  }));

  const normalized = normalizeComprehensionQuiz(raw);
  assert.equal(normalized.length, 5);
  assert.equal(normalized[0].question.length, BLUEPRINT_LIMITS.quizQuestionMax);
  assert.equal(normalized[0].options.length, 4);
  assert.equal(normalized[0].correctIndex, 0);
  assert.equal(normalized[1].correctIndex, 2);
  assert.equal(normalized[0].explanation.length, BLUEPRINT_LIMITS.quizExplanationMax);
});

test('scoreComprehensionQuiz computes answeredCount, correctCount, and isComplete', () => {
  const quiz = SEED_PLANS[0].days[0].comprehensionQuiz;
  assert.equal(quiz.length, 5);

  const partial = scoreComprehensionQuiz(quiz, {
    0: quiz[0].correctIndex,
    1: (quiz[1].correctIndex + 1) % 4,
  });
  assert.equal(partial.answeredCount, 2);
  assert.equal(partial.correctCount, 1);
  assert.equal(partial.totalCount, 5);
  assert.equal(partial.isComplete, false);

  const fullSelections: Record<number, number> = {};
  quiz.forEach((q, idx) => {
    fullSelections[idx] = q.correctIndex;
  });
  const complete = scoreComprehensionQuiz(quiz, fullSelections);
  assert.equal(complete.answeredCount, 5);
  assert.equal(complete.correctCount, 5);
  assert.equal(complete.isComplete, true);
});

test('every seed plan day includes exactly 5 valid comprehension questions and the 3 meditation questions', () => {
  for (const day of SEED_PLANS[0].days) {
    assert.equal(day.questions.length, 3, `Day ${day.dayNumber} must have exactly 3 meditation questions`);
    assert.deepEqual(day.questions, ['¿Qué te enseñó?', '¿Qué te redarguyó?', '¿Qué te corrigió?']);

    assert.equal(day.comprehensionQuiz.length, 5, `Day ${day.dayNumber} must have 5 quiz questions`);
    for (const q of day.comprehensionQuiz) {
      assert.equal(q.options.length, 4);
      assert.ok(q.correctIndex >= 0 && q.correctIndex <= 3);
      assert.ok(q.explanation.length > 10);
    }
  }
  const shared = buildSharedPlanPayload(sanitizePlan(SEED_PLANS[0], 'u1'), 'share_quiz', 'u1', 'Ana');
  assert.equal(shared.days[0].questions.length, 3);
  assert.equal(shared.days[0].comprehensionQuiz?.length, 5);
});

test('isAdminEmail identifies only the bootstrapped administrator email', () => {
  assert.equal(isAdminEmail('jordasx00x@gmail.com'), true);
  assert.equal(isAdminEmail('  JORDASX00X@GMAIL.COM '), true);
  assert.equal(isAdminEmail('miembro@iglesia.org'), false);
  assert.equal(isAdminEmail(null), false);
  assert.equal(isAdminEmail(undefined), false);
});

test('buildGroupDevotionalPayload strips personal state and preserves published flag', () => {
  const adminPlan = sanitizePlan(SEED_PLANS[0], 'admin_uid');
  adminPlan.days[0].completed = true;
  adminPlan.days[0].highlighted = true;
  adminPlan.days[0].personalNote = 'Nota secreta del admin';

  const groupDoc = buildGroupDevotionalPayload(adminPlan, 'admin_uid', 'Pastor', true);
  assert.equal(groupDoc.published, true);
  assert.equal(groupDoc.ownerId, 'admin_uid');
  assert.equal('completed' in groupDoc.days[0], false);
  assert.equal('highlighted' in groupDoc.days[0], false);
  assert.equal('personalNote' in groupDoc.days[0], false);
  assert.equal(groupDoc.days[0].comprehensionQuiz.length, 5);
});

test('extractMemberProgressPayload & mergeGroupDevotionalWithProgress keep member states isolated', () => {
  const adminPlan = sanitizePlan(SEED_PLANS[0], 'admin_uid');
  const groupDoc = buildGroupDevotionalPayload(adminPlan, 'admin_uid', 'Líder', true);

  // Fresh member without progress doc sees clean uncompleted state
  const freshView = mergeGroupDevotionalWithProgress(groupDoc, null);
  assert.equal(freshView.days.every((d) => !d.completed && !d.highlighted && d.personalNote === ''), true);

  // Member marks day 1 & writes a private note
  freshView.days[0].completed = true;
  freshView.days[0].highlighted = true;
  freshView.days[0].highlightTone = 'sage';
  freshView.days[0].personalNote = 'Mi oración personal del día 1';
  freshView.reminder = {
    enabled: true,
    time: '06:45',
    daysOfWeek: [1, 2, 3],
    customMessage: 'Leer antes de salir',
  };

  const progressPayload = extractMemberProgressPayload(freshView, 'member_a');
  assert.equal(progressPayload.ownerId, 'member_a');
  assert.equal(progressPayload.completedCount, 1);
  assert.equal(progressPayload.days.length, 6);
  assert.equal(progressPayload.days[0].personalNote, 'Mi oración personal del día 1');

  // Member B merging same group devotional with Member B's empty progress sees zero data from Member A
  const memberBView = mergeGroupDevotionalWithProgress(groupDoc, undefined);
  assert.equal(memberBView.days[0].completed, false);
  assert.equal(memberBView.days[0].personalNote, '');
  assert.equal(memberBView.reminder.enabled, false);
});

test('isDevotionalDayLocked locks past uncompleted days for members/leaders while preserving completed days and admin access', () => {
  const friday = new Date(2026, 11, 11, 10, 0, 0); // Friday Dec 11, 2026 (day 5)
  assert.equal(getCurrentDevotionalWeekdayIndex(friday), 5);

  // Uncompleted past days (Mon-Thu) lock automatically for members/leaders
  assert.equal(isDevotionalDayLocked({ dayNumber: 1, completed: false }, { now: friday }), true);
  assert.equal(isDevotionalDayLocked({ dayNumber: 4, completed: false }, { now: friday }), true);

  // Completed past days remain readable
  assert.equal(isDevotionalDayLocked({ dayNumber: 1, completed: true }, { now: friday }), false);

  // Today (Friday = 5) and Saturday (6) remain open
  assert.equal(isDevotionalDayLocked({ dayNumber: 5, completed: false }, { now: friday }), false);
  assert.equal(isDevotionalDayLocked({ dayNumber: 6, completed: false }, { now: friday }), false);

  // Admin is never locked out
  assert.equal(isDevotionalDayLocked({ dayNumber: 1, completed: false }, { isAdmin: true, now: friday }), false);

  // Sunday (day 0 -> index 7) locks all uncompleted Mon-Sat days
  const sunday = new Date(2026, 11, 13, 12, 0, 0);
  assert.equal(getCurrentDevotionalWeekdayIndex(sunday), 7);
  assert.equal(isDevotionalDayLocked({ dayNumber: 6, completed: false }, { now: sunday }), true);
  assert.equal(isDevotionalDayLocked({ dayNumber: 6, completed: true }, { now: sunday }), false);

  // getFirstAccessibleDay jumps directly to today's unlocked day when prior days are locked
  const plan = sanitizePlan(SEED_PLANS[0], 'member_1');
  const firstAccessible = getFirstAccessibleDay(plan, { now: friday });
  assert.equal(firstAccessible.dayNumber, 5);
});

test('normalizeComprehensionQuiz handles object-map encoded arrays and summarizeMemberPlanMeditations aggregates private answers', () => {
  const objectEncodedQuiz = {
    '0': SEED_PLANS[0].days[0].comprehensionQuiz[0],
    '1': SEED_PLANS[0].days[0].comprehensionQuiz[1],
  };
  const normalized = normalizeComprehensionQuiz(objectEncodedQuiz);
  assert.equal(normalized.length, 2);
  assert.equal(normalized[0].question, SEED_PLANS[0].days[0].comprehensionQuiz[0].question);

  const adminPlan = sanitizePlan(SEED_PLANS[0], 'admin_uid');
  const groupDoc = buildGroupDevotionalPayload(adminPlan, 'admin_uid', 'Pastor', true);
  const summary = summarizeMemberPlanMeditations(groupDoc, {
    planId: groupDoc.id,
    ownerId: 'member_1',
    days: [
      {
        dayNumber: 1,
        answers: ['Dios es fiel', 'A veces dudo', 'Orar antes de actuar'],
      },
      {
        dayNumber: 2,
        answers: ['La paz viene de Dios', '', ''],
      },
    ],
  });

  assert.equal(summary.totalMeditationDays, 6);
  assert.equal(summary.totalQuestions, 18);
  assert.equal(summary.completedDaysCount, 1);
  assert.equal(summary.answeredQuestionsCount, 4);
  assert.equal(summary.days[0].items[0].answer, 'Dios es fiel');
  assert.equal(summary.days[1].answeredCount, 1);
  assert.equal(summary.days[2].answeredCount, 0);
});

test('buildGroupDevotionalPayload preserves admin edits to meditation questions and comprehension quiz', () => {
  const plan = sanitizePlan(SEED_PLANS[0], 'admin_uid');
  plan.title = 'Título editado por el administrador';
  plan.days[0].questions = [
    '¿Qué te enseñó hoy este capítulo?',
    '¿Qué hábito necesitas cambiar?',
  ];
  plan.days[0].comprehensionQuiz[0] = {
    question: 'Pregunta editada manualmente',
    options: ['Respuesta A', 'Respuesta B editada', 'Respuesta C', 'Respuesta D'],
    correctIndex: 1,
    explanation: 'Explicación actualizada por el admin.',
  };

  const payload = buildGroupDevotionalPayload(plan, 'admin_uid', 'Pastor', true);
  assert.equal(payload.title, 'Título editado por el administrador');
  assert.deepEqual(payload.days[0].questions, [
    '¿Qué te enseñó hoy este capítulo?',
    '¿Qué hábito necesitas cambiar?',
  ]);
  assert.equal(payload.days[0].comprehensionQuiz[0].question, 'Pregunta editada manualmente');
  assert.equal(payload.days[0].comprehensionQuiz[0].correctIndex, 1);
  assert.equal(payload.days[0].comprehensionQuiz[0].options[1], 'Respuesta B editada');
});

test('group active devotional locks completely at end of Day 6 and does not restart on Day 1 next week', () => {
  const mondayLastWeek = new Date(2026, 11, 7, 9, 0, 0); // Mon Dec 7, 2026
  const saturdayLastWeek = new Date(2026, 11, 12, 23, 30, 0); // Sat Dec 12, 2026 (Day 6)
  const sundayAfterDay6 = new Date(2026, 11, 13, 0, 5, 0); // Sun Dec 13, 2026 (after Day 6)
  const mondayNextWeek = new Date(2026, 11, 14, 8, 35, 0); // Mon Dec 14, 2026 (new week)

  const assignedWeekStart = getAssignableWeekMondayKey(mondayLastWeek);
  assert.equal(assignedWeekStart, '2026-12-07');
  assert.equal(getWeekMondayDateKey(mondayNextWeek), '2026-12-14');

  // Active on Saturday (Day 6) during the assigned week
  assert.equal(getGroupDevotionalWeekStatus(assignedWeekStart, saturdayLastWeek), 'active');
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 6, completed: false }, { now: saturdayLastWeek, assignedWeekStart }),
    false
  );

  // Immediately locked upon reaching end of Day 6 (Sunday) for both completed and uncompleted days
  assert.equal(getGroupDevotionalWeekStatus(assignedWeekStart, sundayAfterDay6), 'expired');
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 1, completed: true }, { now: sundayAfterDay6, assignedWeekStart }),
    true
  );
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 6, completed: false }, { now: sundayAfterDay6, assignedWeekStart }),
    true
  );

  // Next Monday does NOT restart Day 1 for leaders or members
  assert.equal(getGroupDevotionalWeekStatus(assignedWeekStart, mondayNextWeek), 'expired');
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 1, completed: false }, { now: mondayNextWeek, assignedWeekStart }),
    true
  );
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 1, completed: true }, { now: mondayNextWeek, assignedWeekStart }),
    true
  );

  // Admin retains full access
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 1, completed: false }, { isAdmin: true, now: mondayNextWeek, assignedWeekStart }),
    false
  );

  // Legacy area without explicit assignedWeekStart falls back to updatedAtIso
  const legacyArea = {
    id: 'area_legacy',
    name: 'Jóvenes',
    leaderUid: 'leader_1',
    assignedDevotionalId: 'plan_123',
    updatedAtIso: new Date(2026, 11, 8, 12, 0, 0).toISOString(),
  };
  assert.equal(getEffectiveAreaAssignedWeekStart(legacyArea), '2026-12-07');
  assert.equal(isAreaDevotionalExpired(legacyArea, mondayNextWeek), true);

  // Assignment made on Sunday applies to the upcoming Monday week instead of immediately expiring
  const sundayPrepWeek = getAssignableWeekMondayKey(sundayAfterDay6);
  assert.equal(sundayPrepWeek, '2026-12-14');
  assert.equal(getGroupDevotionalWeekStatus(sundayPrepWeek, sundayAfterDay6), 'upcoming');
  assert.equal(getGroupDevotionalWeekStatus(sundayPrepWeek, mondayNextWeek), 'active');
  assert.equal(
    isDevotionalDayLocked({ dayNumber: 1, completed: false }, { now: mondayNextWeek, assignedWeekStart: sundayPrepWeek }),
    false
  );
});

test('createBlankPastorTemplatePlan generates a 6-day empty manual template with requested quiz slots', () => {
  const plan = createBlankPastorTemplatePlan('pastor_123', 'Pastor Marcos', {
    title: 'Estudio en Filipenses',
    subtitle: 'Gozo en toda circunstancia',
    theme: 'Filipenses 1-4',
    focus: 'estudio',
    estimatedMinutes: 20,
    bibleVersion: 'Reina-Valera 1960',
    weeklySummary: 'Recorrido semanal escrito manualmente por el pastor.',
    quizCountPerDay: 4,
  });

  assert.equal(plan.ownerId, 'pastor_123');
  assert.equal(plan.authorName, 'Pastor Marcos');
  assert.equal(plan.published, false);
  assert.equal(plan.isLocalOnly, true);
  assert.equal(plan.days.length, 6);

  for (let i = 0; i < plan.days.length; i++) {
    const day = plan.days[i];
    assert.equal(day.dayNumber, i + 1);
    assert.equal(day.title, '');
    assert.equal(day.passageRef, '');
    assert.equal(day.keyVerseRef, '');
    assert.equal(day.keyVerseText, '');
    assert.equal(day.reflection, '');
    assert.equal(day.prayer, '');
    assert.equal(day.actionStep, '');
    assert.equal(day.comprehensionQuiz.length, 4);
    for (const q of day.comprehensionQuiz) {
      assert.equal(q.question, '');
      assert.deepEqual(q.options, ['', '', '', '']);
      assert.equal(q.correctIndex, 0);
      assert.equal(q.explanation, '');
    }
  }
});

test('shouldAssignForNextWeek pre-schedules next Monday on Fri/Sat and resolveEffectiveChurchArea promotes it on Monday', () => {
  const mondayThisWeek = new Date(2026, 11, 7, 9, 0, 0); // Mon Dec 7
  const friday = new Date(2026, 11, 11, 10, 0, 0); // Fri Dec 11
  const saturday = new Date(2026, 11, 12, 18, 0, 0); // Sat Dec 12
  const sunday = new Date(2026, 11, 13, 12, 0, 0); // Sun Dec 13
  const nextMonday = new Date(2026, 11, 14, 7, 0, 0); // Mon Dec 14

  const activeArea = {
    id: 'area_jovenes',
    name: 'Jóvenes',
    leaderUid: 'leader_1',
    assignedDevotionalId: 'plan_week1',
    assignedWeekStart: getWeekMondayDateKey(mondayThisWeek), // 2026-12-07
  };

  // On Fri/Sat while current week is active, selecting a new devotional targets next Monday (2026-12-14)
  assert.equal(shouldAssignForNextWeek(activeArea, friday), true);
  assert.equal(shouldAssignForNextWeek(activeArea, saturday), true);
  assert.equal(shouldAssignForNextWeek(activeArea, mondayThisWeek), false);
  assert.equal(shouldAssignForNextWeek(activeArea, sunday), false);
  assert.equal(getNextMondayDateKey(friday), '2026-12-14');

  // Expired area does NOT schedule into next slot; it replaces current slot
  const expiredArea = {
    ...activeArea,
    assignedWeekStart: '2026-11-30',
  };
  assert.equal(shouldAssignForNextWeek(expiredArea, friday), false);

  // Area with nextDevotionalId keeps plan_week1 active on Fri/Sat, then promotes plan_week2 on Monday
  const areaWithNext = {
    ...activeArea,
    nextDevotionalId: 'plan_week2',
    nextWeekStart: '2026-12-14',
  };
  assert.equal(hasAreaNextWeekDevotional(areaWithNext, friday), true);
  const fridayResolved = resolveEffectiveChurchArea(areaWithNext, friday);
  assert.equal(fridayResolved.assignedDevotionalId, 'plan_week1');
  assert.equal(fridayResolved.nextDevotionalId, 'plan_week2');

  const mondayResolved = resolveEffectiveChurchArea(areaWithNext, nextMonday);
  assert.equal(mondayResolved.assignedDevotionalId, 'plan_week2');
  assert.equal(mondayResolved.assignedWeekStart, '2026-12-14');
  assert.equal(mondayResolved.nextDevotionalId, '');
  assert.equal(mondayResolved.nextWeekStart, '');
  assert.equal(isAreaDevotionalExpired(mondayResolved, nextMonday), false);
});

test('getRoleWeeklyNotifications alerts Admin/Pastor 2 days before end, Leaders 1 day before, and Members on Monday', () => {
  const wednesday = new Date(2026, 11, 9, 10, 0, 0); // Wed Dec 9
  const thursday = new Date(2026, 11, 10, 10, 0, 0); // Thu Dec 10 (2 days before Sat Day 6)
  const friday = new Date(2026, 11, 11, 10, 0, 0); // Fri Dec 11 (1 day before Sat Day 6)
  const sunday = new Date(2026, 11, 13, 10, 0, 0); // Sun Dec 13 (1 day before Mon)
  const nextMonday = new Date(2026, 11, 14, 8, 0, 0); // Mon Dec 14

  const oldPlan = {
    ...buildGroupDevotionalPayload(
      sanitizePlan(SEED_PLANS[0], 'admin_1'),
      'admin_1',
      'Admin',
      true
    ),
    createdAtIso: new Date(2026, 11, 7, 9, 0, 0).toISOString(),
  };

  // Admin & Pastors: silent on Wednesday, notified on Thursday (2 days before end)
  assert.equal(getRoleWeeklyNotifications({ role: 'admin', now: wednesday, groupDevotionals: [oldPlan] }).length, 0);
  const adminThu = getRoleWeeklyNotifications({ role: 'admin', now: thursday, groupDevotionals: [oldPlan] });
  const pastorThu = getRoleWeeklyNotifications({ role: 'pastor', now: thursday, groupDevotionals: [oldPlan] });
  assert.equal(adminThu.length, 1);
  assert.equal(adminThu[0].type, 'create_devotional');
  assert.ok(adminThu[0].title.includes('2 días'));
  assert.equal(pastorThu.length, 1);
  assert.equal(pastorThu[0].targetTab, 'create');

  // Once a new devotional is created on Thursday, Admin & Pastor notification clears
  const newPlan = { ...oldPlan, id: 'plan_next', createdAtIso: new Date(2026, 11, 10, 11, 0, 0).toISOString() };
  assert.equal(
    getRoleWeeklyNotifications({ role: 'admin', now: thursday, groupDevotionals: [oldPlan, newPlan] }).length,
    0
  );
  assert.equal(
    getRoleWeeklyNotifications({ role: 'pastor', now: friday, groupDevotionals: [oldPlan, newPlan] }).length,
    0
  );

  // Encargado (Leader): silent on Thursday, notified on Friday (1 day before) and Sunday if no next-week devotional
  const leaderArea = {
    id: 'area_1',
    name: 'Alabanza',
    leaderUid: 'leader_1',
    assignedDevotionalId: oldPlan.id,
    assignedWeekStart: '2026-12-07',
  };
  assert.equal(getRoleWeeklyNotifications({ role: 'leader', now: thursday, area: leaderArea }).length, 0);
  const leaderFri = getRoleWeeklyNotifications({ role: 'leader', now: friday, area: leaderArea });
  assert.equal(leaderFri.length, 1);
  assert.equal(leaderFri[0].type, 'assign_next_week');
  assert.ok(leaderFri[0].title.includes('1 día'));

  // Scheduling next week clears the leader's assignment alert
  const scheduledArea = {
    ...leaderArea,
    nextDevotionalId: 'plan_next',
    nextWeekStart: '2026-12-14',
  };
  assert.equal(getRoleWeeklyNotifications({ role: 'leader', now: friday, area: scheduledArea }).length, 0);
  assert.equal(getRoleWeeklyNotifications({ role: 'leader', now: sunday, area: scheduledArea }).length, 0);

  // Member: silent on Sunday/Friday, notified on Monday to start Day 1 until Day 1 is completed
  const activePlan = sanitizePlan(SEED_PLANS[0], 'member_1');
  activePlan.id = 'plan_next';
  assert.equal(
    getRoleWeeklyNotifications({ role: 'member', now: friday, area: leaderArea, activePlan }).length,
    0
  );
  const memberMon = getRoleWeeklyNotifications({
    role: 'member',
    now: nextMonday,
    area: scheduledArea,
    activePlan,
  });
  assert.equal(memberMon.length, 1);
  assert.equal(memberMon[0].type, 'start_monday');
  assert.equal(memberMon[0].targetDayNumber, 1);

  activePlan.days[0].completed = true;
  assert.equal(
    getRoleWeeklyNotifications({
      role: 'member',
      now: nextMonday,
      area: scheduledArea,
      activePlan,
    }).length,
    0
  );
});

test('buildPreviewRoleNotification generates role-accurate preview alerts for admin, pastor, leader, and member', () => {
  const sampleArea = {
    id: 'area_jovenes',
    name: 'Jóvenes',
    leaderUid: 'leader_1',
    assignedDevotionalId: 'plan_1',
    assignedWeekStart: '2026-12-07',
  };
  const samplePlan = sanitizePlan(SEED_PLANS[0], 'member_1');
  samplePlan.id = 'plan_1';

  const adminPreview = buildPreviewRoleNotification('admin', { area: sampleArea, activePlan: samplePlan });
  assert.equal(adminPreview.targetTab, 'create');
  assert.equal(adminPreview.type, 'create_devotional');
  assert.ok(adminPreview.title.includes('2 días'));

  const pastorPreview = buildPreviewRoleNotification('pastor', { area: sampleArea, activePlan: samplePlan });
  assert.equal(pastorPreview.targetTab, 'create');
  assert.equal(pastorPreview.ctaLabel, 'Abrir plantilla de 6 días');

  const leaderPreview = buildPreviewRoleNotification('leader', { area: sampleArea, activePlan: samplePlan });
  assert.equal(leaderPreview.targetTab, 'area-selection');
  assert.equal(leaderPreview.type, 'assign_next_week');
  assert.ok(leaderPreview.body.includes('Jóvenes'));

  const memberPreview = buildPreviewRoleNotification('member', { area: sampleArea, activePlan: samplePlan });
  assert.equal(memberPreview.targetTab, 'reader');
  assert.equal(memberPreview.targetPlanId, 'plan_1');
  assert.equal(memberPreview.targetDayNumber, 1);
  assert.equal(memberPreview.type, 'start_monday');
});


