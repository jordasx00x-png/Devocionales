import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLUEPRINT_LIMITS,
  buildGroupDevotionalPayload,
  buildSharedPlanPayload,
  calculatePlanProgress,
  extractMemberProgressPayload,
  extractPlanHighlightedVerses,
  formatPlanForShare,
  getNextPendingDay,
  getReminderMinuteKey,
  isAdminEmail,
  mergeGroupDevotionalWithProgress,
  normalizeComprehensionQuiz,
  normalizeReminder,
  sanitizePlan,
  scoreComprehensionQuiz,
  shouldTriggerReminder,
} from './planLogic';
import { SEED_PLANS } from '../data/seedPlans';

test('sanitizePlan enforces blueprint limits and produces 7 bounded days', () => {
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
  assert.equal(sanitized.days.length, 7);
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
  assert.equal(progress.totalCount, 7);
  assert.equal(progress.percentage, 43);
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
  assert.equal(progressPayload.days.length, 7);
  assert.equal(progressPayload.days[0].personalNote, 'Mi oración personal del día 1');

  // Member B merging same group devotional with Member B's empty progress sees zero data from Member A
  const memberBView = mergeGroupDevotionalWithProgress(groupDoc, undefined);
  assert.equal(memberBView.days[0].completed, false);
  assert.equal(memberBView.days[0].personalNote, '');
  assert.equal(memberBView.reminder.enabled, false);
});
