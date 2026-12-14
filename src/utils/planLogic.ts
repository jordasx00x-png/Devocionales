import type {
  ChurchArea,
  ComprehensionQuestion,
  DevotionalDay,
  DevotionalPlan,
  GroupDevotional,
  GroupDevotionalDayContent,
  HighlightedVerseItem,
  HighlightTone,
  MemberDayReflections,
  MemberDayState,
  MemberPlanProgress,
  MemberPrivateReflections,
  PlanFocus,
  ReminderConfig,
  RoleNotificationAudience,
  RoleWeeklyNotification,
  SharedPlan,
} from '../types/devotional';

export const ADMIN_EMAIL = 'jordasx00x@gmail.com';

export function isAdminEmail(email?: string | null): boolean {
  if (typeof email !== 'string') return false;
  return email.trim().toLowerCase() === ADMIN_EMAIL;
}

export const BLUEPRINT_LIMITS = {
  idMax: 128,
  titleMax: 120,
  subtitleMax: 180,
  themeMax: 120,
  bibleVersionMax: 40,
  weeklySummaryMax: 800,
  dayLabelMax: 30,
  dayTitleMax: 140,
  verseRefMax: 80,
  verseTextMax: 600,
  passageRefMax: 100,
  passageContextMax: 1500,
  reflectionMax: 6000,
  quizQuestionMax: 220,
  quizOptionMax: 160,
  quizExplanationMax: 280,
  prayerMax: 1200,
  actionStepMax: 600,
  personalNoteMax: 600,
  reflectionAnswerMax: 1000,
  customMessageMax: 160,
  verseNoteMax: 400,
} as const;

export function clampText(value: unknown, maxLen: number, fallback = ''): string {
  const str = typeof value === 'string' ? value.trim() : fallback;
  return str.slice(0, maxLen);
}

export function sanitizeId(raw: string, prefix = 'plan'): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, BLUEPRINT_LIMITS.idMax);
  if (cleaned.length > 0) return cleaned;
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function generateSafeId(prefix = 'plan'): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`.slice(0, BLUEPRINT_LIMITS.idMax);
}

export function normalizeReminder(input?: Partial<ReminderConfig>): ReminderConfig {
  const rawTime = typeof input?.time === 'string' ? input.time.trim() : '07:30';
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime) ? rawTime : '07:30';
  const rawDays = Array.isArray(input?.daysOfWeek) ? input.daysOfWeek : [0, 1, 2, 3, 4, 5, 6];
  const uniqueDays = Array.from(
    new Set(
      rawDays
        .map((d) => Number(d))
        .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
    )
  )
    .sort((a, b) => a - b)
    .slice(0, 7);

  return {
    enabled: Boolean(input?.enabled),
    time: validTime,
    daysOfWeek: uniqueDays,
    customMessage: clampText(
      input?.customMessage,
      BLUEPRINT_LIMITS.customMessageMax,
      'Tu lectura diaria te espera.'
    ),
  };
}

function toArrayLike(raw: unknown): unknown[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object') {
    return Object.keys(raw as Record<string, unknown>)
      .sort((a, b) => Number(a) - Number(b))
      .map((k) => (raw as Record<string, unknown>)[k]);
  }
  return [];
}

export function normalizeComprehensionQuiz(raw: unknown): ComprehensionQuestion[] {
  const rawItems = toArrayLike(raw);
  if (rawItems.length === 0) return [];
  const normalized: ComprehensionQuestion[] = [];
  for (const item of rawItems) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const question = clampText(record.question, BLUEPRINT_LIMITS.quizQuestionMax, '');
    const rawOptions = toArrayLike(record.options)
      .filter((opt): opt is string => typeof opt === 'string' && opt.trim().length > 0)
      .map((opt) => opt.trim().slice(0, BLUEPRINT_LIMITS.quizOptionMax))
      .slice(0, 4);
    if (!question || rawOptions.length < 2) continue;

    const rawCorrect = Number(record.correctIndex);
    const correctIndex =
      Number.isInteger(rawCorrect) && rawCorrect >= 0 && rawCorrect < rawOptions.length
        ? rawCorrect
        : 0;
    const explanation = clampText(record.explanation, BLUEPRINT_LIMITS.quizExplanationMax, '');

    normalized.push({
      question,
      options: rawOptions,
      correctIndex,
      explanation,
    });
    if (normalized.length >= 5) break;
  }
  return normalized;
}

export function normalizeQuizAnswers(raw: unknown, maxLen = 5): number[] {
  const items = toArrayLike(raw);
  return items.slice(0, maxLen).map((val) => {
    const n = Number(val);
    return Number.isInteger(n) && n >= 0 && n <= 3 ? n : -1;
  });
}

export function quizAnswersToRecord(answers?: number[]): Record<number, number> {
  const out: Record<number, number> = {};
  if (!Array.isArray(answers)) return out;
  answers.forEach((choice, idx) => {
    if (Number.isInteger(choice) && choice >= 0 && choice <= 3) {
      out[idx] = choice;
    }
  });
  return out;
}

export function recordToQuizAnswers(
  selections: Record<number, number>,
  questionCount: number
): number[] {
  const count = Math.min(5, Math.max(0, questionCount));
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    const chosen = selections[i];
    out.push(Number.isInteger(chosen) && chosen >= 0 && chosen <= 3 ? chosen : -1);
  }
  return out;
}

export const STANDARD_MEDITATION_QUESTIONS: readonly [string, string, string] = [
  '¿Qué te enseñó?',
  '¿Qué te redarguyó?',
  '¿Qué te corrigió?',
] as const;

export function normalizeReflectionAnswers(raw: unknown, maxQuestions = 3): string[] {
  const items = toArrayLike(raw);
  return items
    .slice(0, maxQuestions)
    .map((val) =>
      typeof val === 'string' ? val.slice(0, BLUEPRINT_LIMITS.reflectionAnswerMax) : ''
    );
}

export function scoreComprehensionQuiz(
  questions: ComprehensionQuestion[],
  selections: Record<number, number>
): {
  answeredCount: number;
  correctCount: number;
  totalCount: number;
  isComplete: boolean;
} {
  const totalCount = questions.length;
  let answeredCount = 0;
  let correctCount = 0;

  questions.forEach((q, idx) => {
    const chosen = selections[idx];
    if (
      typeof chosen === 'number' &&
      Number.isInteger(chosen) &&
      chosen >= 0 &&
      chosen < q.options.length
    ) {
      answeredCount += 1;
      if (chosen === q.correctIndex) {
        correctCount += 1;
      }
    }
  });

  return {
    answeredCount,
    correctCount,
    totalCount,
    isComplete: totalCount > 0 && answeredCount === totalCount,
  };
}

export function normalizeDayContent(
  day: Partial<GroupDevotionalDayContent>,
  index: number
): GroupDevotionalDayContent {
  const dayNumber = Math.min(6, Math.max(1, Number(day.dayNumber) || index + 1));

  const rawQuestions = toArrayLike(day.questions)
    .filter((q): q is string => typeof q === 'string' && q.trim().length > 0)
    .map((q) => q.trim().slice(0, 280))
    .slice(0, 5);

  const questions: string[] =
    rawQuestions.length > 0 ? rawQuestions : [...STANDARD_MEDITATION_QUESTIONS];


  const crossReferences = Array.isArray(day.crossReferences)
    ? day.crossReferences
        .filter((r): r is string => typeof r === 'string' && r.trim().length > 0)
        .map((r) => r.trim().slice(0, 200))
        .slice(0, 4)
    : [];

  const comprehensionQuiz = normalizeComprehensionQuiz(day.comprehensionQuiz);

  const unescapeNewlines = (text: string) =>
    text.replace(/\\r\\n/g, '\n').replace(/\\n/g, '\n');

  return {
    dayNumber,
    dayLabel:
      clampText(day.dayLabel, BLUEPRINT_LIMITS.dayLabelMax, `Día ${dayNumber}`) ||
      `Día ${dayNumber}`,
    title:
      clampText(day.title, BLUEPRINT_LIMITS.dayTitleMax, `Lectura del día ${dayNumber}`) ||
      `Lectura del día ${dayNumber}`,
    keyVerseRef:
      clampText(day.keyVerseRef, BLUEPRINT_LIMITS.verseRefMax, 'Salmos 23:1') ||
      'Salmos 23:1',
    keyVerseText:
      clampText(
        day.keyVerseText,
        BLUEPRINT_LIMITS.verseTextMax,
        'El Señor es mi pastor; nada me faltará.'
      ) || 'El Señor es mi pastor; nada me faltará.',
    passageRef:
      clampText(day.passageRef, BLUEPRINT_LIMITS.passageRefMax, 'Salmos 23:1-6') ||
      'Salmos 23:1-6',
    passageContext: clampText(
      unescapeNewlines(typeof day.passageContext === 'string' ? day.passageContext : ''),
      BLUEPRINT_LIMITS.passageContextMax,
      ''
    ),
    crossReferences,
    reflection: clampText(
      unescapeNewlines(typeof day.reflection === 'string' ? day.reflection : 'Reflexión diaria.'),
      BLUEPRINT_LIMITS.reflectionMax,
      'Reflexión diaria.'
    ),
    questions,
    comprehensionQuiz,
    prayer: clampText(day.prayer, BLUEPRINT_LIMITS.prayerMax, 'Señor, guía mis pasos hoy.'),
    actionStep: clampText(
      day.actionStep,
      BLUEPRINT_LIMITS.actionStepMax,
      'Dedica cinco minutos de silencio antes de comenzar tu jornada.'
    ),
  };
}

export function normalizeDay(day: Partial<DevotionalDay>, index: number): DevotionalDay {
  const content = normalizeDayContent(day, index);
  const tone: HighlightTone =
    day.highlightTone === 'amber' || day.highlightTone === 'sage' || day.highlightTone === 'stone'
      ? day.highlightTone
      : 'amber';

  return {
    ...content,
    completed: Boolean(day.completed),
    completedAt: typeof day.completedAt === 'string' ? day.completedAt : '',
    highlighted: Boolean(day.highlighted),
    highlightTone: tone,
    personalNote: clampText(day.personalNote, BLUEPRINT_LIMITS.personalNoteMax, ''),
    quizAnswers: normalizeQuizAnswers(day.quizAnswers),
    quizAnsweredAt: Array.isArray(day.quizAnsweredAt) ? day.quizAnsweredAt.slice(0, 5).map((value) => typeof value === 'string' ? value : '') : [],
    reflectionCompleted: Boolean(day.reflectionCompleted),
    reflectionCompletedAt: typeof day.reflectionCompletedAt === 'string' ? day.reflectionCompletedAt : '',
    reflectionAnswers: normalizeReflectionAnswers(day.reflectionAnswers),
  };
}

export function sanitizePlan(
  plan: Partial<DevotionalPlan>,
  ownerId: string,
  fallbackId?: string
): DevotionalPlan {
  const focus: PlanFocus =
    plan.focus === 'estudio' || plan.focus === 'grupo' || plan.focus === 'devocional'
      ? plan.focus
      : 'devocional';

  const rawMinutes = Number(plan.estimatedMinutes);
  const estimatedMinutes = Number.isFinite(rawMinutes)
    ? Math.min(60, Math.max(5, Math.round(rawMinutes)))
    : 10;

  const rawDays = Array.isArray(plan.days) ? plan.days.slice(0, 6) : [];
  const days: DevotionalDay[] =
    rawDays.length > 0
      ? rawDays.map((d, idx) => normalizeDay(d, idx))
      : [normalizeDay({}, 0)];

  return {
    id: sanitizeId(plan.id || fallbackId || generateSafeId('plan'), 'plan'),
    ownerId: sanitizeId(ownerId, 'local'),
    authorName: plan.authorName
      ? clampText(plan.authorName, 80, 'Administrador')
      : undefined,
    title:
      clampText(plan.title, BLUEPRINT_LIMITS.titleMax, 'Plan semanal devocional') ||
      'Plan semanal devocional',
    subtitle: clampText(plan.subtitle, BLUEPRINT_LIMITS.subtitleMax, ''),
    theme: clampText(plan.theme, BLUEPRINT_LIMITS.themeMax, 'Fe y quietud') || 'Fe y quietud',
    focus,
    estimatedMinutes,
    bibleVersion:
      clampText(plan.bibleVersion, BLUEPRINT_LIMITS.bibleVersionMax, 'Reina-Valera 1960') ||
      'Reina-Valera 1960',
    weeklySummary:
      clampText(
        plan.weeklySummary,
        BLUEPRINT_LIMITS.weeklySummaryMax,
        'Recorrido semanal de lectura y oración.'
      ) || 'Recorrido semanal de lectura y oración.',
    published: typeof plan.published === 'boolean' ? plan.published : false,
    days,
    reminder: normalizeReminder(plan.reminder),
    shareId: plan.shareId ? sanitizeId(plan.shareId, 'share') : '',
    isLocalOnly: plan.isLocalOnly,
    createdAtIso: plan.createdAtIso,
    updatedAtIso: plan.updatedAtIso,
  };
}

/**
 * Strips any personal completion, highlight, or note state before saving an Admin devotional
 * to the shared /groupDevotionals/{planId} collection.
 */
export function buildGroupDevotionalPayload(
  plan: Partial<DevotionalPlan>,
  adminUid: string,
  authorName: string,
  published: boolean
): Omit<GroupDevotional, 'createdAtIso' | 'updatedAtIso'> {
  const safe = sanitizePlan(plan, adminUid, plan.id);
  return {
    id: safe.id,
    ownerId: sanitizeId(adminUid, 'admin'),
    authorName: clampText(authorName, 80, 'Administrador') || 'Administrador',
    title: safe.title,
    subtitle: safe.subtitle,
    theme: safe.theme,
    focus: safe.focus,
    estimatedMinutes: safe.estimatedMinutes,
    bibleVersion: safe.bibleVersion,
    weeklySummary: safe.weeklySummary,
    published: Boolean(published),
    days: safe.days.slice(0, 6).map((d, idx) => normalizeDayContent(d, idx)),
  };
}

/**
 * Builds the /users/{userId}/progress/{planId} payload containing completion, highlights,
 * reminders, and comprehension quiz answers (admin-readable for group compliance).
 * NEVER includes private answers to meditation questions ("Preguntas para meditar").
 */
export function extractMemberProgressPayload(
  plan: DevotionalPlan,
  ownerId: string
): Omit<MemberPlanProgress, 'createdAtIso' | 'updatedAtIso'> {
  const safeOwnerId = sanitizeId(ownerId, 'user');
  const days: Array<Omit<MemberDayState, 'reflectionAnswers'>> = plan.days.slice(0, 6).map((d, idx) => {
    const tone: HighlightTone =
      d.highlightTone === 'amber' || d.highlightTone === 'sage' || d.highlightTone === 'stone'
        ? d.highlightTone
        : 'amber';
    return {
      dayNumber: Math.min(6, Math.max(1, Number(d.dayNumber) || idx + 1)),
      completed: Boolean(d.completed),
      completedAt: typeof d.completedAt === 'string' ? d.completedAt : '',
      highlighted: Boolean(d.highlighted),
      highlightTone: tone,
      personalNote: clampText(d.personalNote, BLUEPRINT_LIMITS.personalNoteMax, ''),
      quizAnswers: normalizeQuizAnswers(d.quizAnswers),
      quizAnsweredAt: Array.isArray(d.quizAnsweredAt) ? d.quizAnsweredAt.slice(0, 5).map((value) => typeof value === 'string' ? value : '') : [],
      reflectionCompleted: d.questions.length > 0 && d.questions.every((_, questionIndex) => Boolean(d.reflectionAnswers?.[questionIndex]?.trim())),
      reflectionCompletedAt: typeof d.reflectionCompletedAt === 'string' ? d.reflectionCompletedAt : '',
    };
  });
  const completedCount = days.filter((d) => d.completed).length;

  return {
    planId: sanitizeId(plan.id, 'plan'),
    ownerId: safeOwnerId,
    completedCount,
    days,
    reminder: normalizeReminder(plan.reminder),
  };
}

/**
 * Builds the strictly owner-only /users/{userId}/privateReflections/{planId} payload
 * containing answers to the personal meditation questions. Blocked from Admin reads in Firestore rules.
 */
export function extractPrivateReflectionsPayload(
  plan: DevotionalPlan,
  ownerId: string
): Omit<MemberPrivateReflections, 'createdAtIso' | 'updatedAtIso'> {
  const safeOwnerId = sanitizeId(ownerId, 'user');
  const days: MemberDayReflections[] = plan.days.slice(0, 6).map((d, idx) => ({
    dayNumber: Math.min(6, Math.max(1, Number(d.dayNumber) || idx + 1)),
    answers: normalizeReflectionAnswers(d.reflectionAnswers).map((a) => a.trim()),
  }));

  return {
    planId: sanitizeId(plan.id, 'plan'),
    ownerId: safeOwnerId,
    days,
  };
}

/**
 * Merges a read-only GroupDevotional published by the Admin with ONLY the current user's
 * isolated MemberPlanProgress and MemberPrivateReflections.
 */
export function mergeGroupDevotionalWithProgress(
  devotional: GroupDevotional,
  progress?: MemberPlanProgress | null,
  privateReflections?: MemberPrivateReflections | null
): DevotionalPlan {
  const progressByDay = new Map<number, Omit<MemberDayState, 'reflectionAnswers'>>();
  if (progress?.days) {
    for (const st of progress.days) {
      progressByDay.set(st.dayNumber, st);
    }
  }

  const reflectionsByDay = new Map<number, string[]>();
  if (privateReflections?.days) {
    for (const item of privateReflections.days) {
      reflectionsByDay.set(item.dayNumber, normalizeReflectionAnswers(item.answers));
    }
  }

  const mergedDays: DevotionalDay[] = devotional.days.slice(0, 6).map((content, idx) => {
    const dayNumber = Math.min(6, Math.max(1, Number(content.dayNumber) || idx + 1));
    const userState = progressByDay.get(dayNumber);
    const userReflections = reflectionsByDay.get(dayNumber) ?? [];
    const tone: HighlightTone =
      userState?.highlightTone === 'amber' ||
      userState?.highlightTone === 'sage' ||
      userState?.highlightTone === 'stone'
        ? userState.highlightTone
        : 'amber';

    return {
      ...normalizeDayContent(content, idx),
      completed: Boolean(userState?.completed),
      completedAt: userState?.completedAt || '',
      highlighted: Boolean(userState?.highlighted),
      highlightTone: tone,
      personalNote: clampText(userState?.personalNote, BLUEPRINT_LIMITS.personalNoteMax, ''),
      quizAnswers: normalizeQuizAnswers(userState?.quizAnswers),
      quizAnsweredAt: Array.isArray(userState?.quizAnsweredAt) ? userState.quizAnsweredAt : [],
      reflectionCompleted: Boolean(userState?.reflectionCompleted),
      reflectionCompletedAt: userState?.reflectionCompletedAt || '',
      reflectionAnswers: userReflections,
    };
  });

  return {
    id: devotional.id,
    ownerId: devotional.ownerId,
    authorName: devotional.authorName,
    title: devotional.title,
    subtitle: devotional.subtitle,
    theme: devotional.theme,
    focus: devotional.focus,
    estimatedMinutes: devotional.estimatedMinutes,
    bibleVersion: devotional.bibleVersion,
    weeklySummary: devotional.weeklySummary,
    published: devotional.published,
    days: mergedDays,
    reminder: normalizeReminder(progress?.reminder),
    isLocalOnly: false,
    createdAtIso: devotional.createdAtIso,
    updatedAtIso: devotional.updatedAtIso,
  };
}

export interface DayQuizAuditItem {
  dayNumber: number;
  dayTitle: string;
  passageRef: string;
  answeredCount: number;
  correctCount: number;
  totalCount: number;
  items: Array<{
    question: string;
    selectedIndex: number; // -1 if unanswered
    selectedText: string | null;
    correctIndex: number;
    correctText: string;
    isCorrect: boolean;
  }>;
}

export function summarizeMemberPlanQuiz(
  devotional: GroupDevotional,
  progress?: MemberPlanProgress | null
): {
  answeredCount: number;
  correctCount: number;
  totalQuestions: number;
  days: DayQuizAuditItem[];
} {
  const progressByDay = new Map<number, Omit<MemberDayState, 'reflectionAnswers'>>();
  if (progress?.days) {
    for (const d of progress.days) {
      progressByDay.set(d.dayNumber, d);
    }
  }

  let totalAnswered = 0;
  let totalCorrect = 0;
  let totalQuestions = 0;

  const days: DayQuizAuditItem[] = devotional.days.slice(0, 6).map((dayContent, idx) => {
    const dayNum = Math.min(6, Math.max(1, Number(dayContent.dayNumber) || idx + 1));
    const dayProg = progressByDay.get(dayNum);
    const quizArr = normalizeComprehensionQuiz(dayContent.comprehensionQuiz);
    const selections = quizAnswersToRecord(dayProg?.quizAnswers);
    const score = scoreComprehensionQuiz(quizArr, selections);

    totalAnswered += score.answeredCount;
    totalCorrect += score.correctCount;
    totalQuestions += score.totalCount;

    const items = quizArr.map((q, qIdx) => {
      const selectedIndex =
        typeof selections[qIdx] === 'number' && selections[qIdx] >= 0 && selections[qIdx] < q.options.length
          ? selections[qIdx]
          : -1;
      return {
        question: q.question,
        selectedIndex,
        selectedText: selectedIndex >= 0 ? q.options[selectedIndex] : null,
        correctIndex: q.correctIndex,
        correctText: q.options[q.correctIndex] || '',
        isCorrect: selectedIndex >= 0 && selectedIndex === q.correctIndex,
      };
    });

    return {
      dayNumber: dayNum,
      dayTitle: dayContent.title,
      passageRef: dayContent.passageRef,
      answeredCount: score.answeredCount,
      correctCount: score.correctCount,
      totalCount: score.totalCount,
      items,
    };
  });

  return {
    answeredCount: totalAnswered,
    correctCount: totalCorrect,
    totalQuestions,
    days,
  };
}

export interface DayMeditationAuditItem {
  dayNumber: number;
  dayLabel: string;
  dayTitle: string;
  passageRef: string;
  answeredCount: number;
  totalCount: number;
  items: Array<{
    question: string;
    answer: string;
  }>;
}

export function summarizeMemberPlanMeditations(
  devotional: GroupDevotional,
  privateReflections?: MemberPrivateReflections | null
): {
  completedDaysCount: number;
  answeredQuestionsCount: number;
  totalQuestions: number;
  totalMeditationDays: number;
  days: DayMeditationAuditItem[];
} {
  const reflectionsByDay = new Map<number, string[]>();
  if (privateReflections?.days) {
    for (const entry of privateReflections.days) {
      reflectionsByDay.set(entry.dayNumber, normalizeReflectionAnswers(entry.answers));
    }
  }

  let completedDaysCount = 0;
  let answeredQuestionsCount = 0;
  let totalQuestions = 0;
  let totalMeditationDays = 0;

  const days: DayMeditationAuditItem[] = devotional.days.slice(0, 6).map((dayContent, idx) => {
    const normalizedDay = normalizeDayContent(dayContent, idx);
    const dayNum = normalizedDay.dayNumber;
    const questions = normalizedDay.questions;
    const answers = reflectionsByDay.get(dayNum) ?? [];

    const items = questions.map((question, qIdx) => ({
      question,
      answer: typeof answers[qIdx] === 'string' ? answers[qIdx].trim() : '',
    }));

    const answeredCount = items.filter((item) => item.answer.length > 0).length;
    if (items.length > 0) {
      totalMeditationDays += 1;
      if (answeredCount === items.length) {
        completedDaysCount += 1;
      }
    }

    answeredQuestionsCount += answeredCount;
    totalQuestions += items.length;

    return {
      dayNumber: dayNum,
      dayLabel: normalizedDay.dayLabel,
      dayTitle: normalizedDay.title,
      passageRef: normalizedDay.passageRef,
      answeredCount,
      totalCount: items.length,
      items,
    };
  });

  return {
    completedDaysCount,
    answeredQuestionsCount,
    totalQuestions,
    totalMeditationDays,
    days,
  };
}

export function calculatePlanProgress(days: DevotionalDay[]): {
  completedCount: number;
  totalCount: number;
  percentage: number;
} {
  const totalCount = days.length;
  if (totalCount === 0) {
    return { completedCount: 0, totalCount: 0, percentage: 0 };
  }
  const completedCount = days.filter((d) => d.completed).length;
  const percentage = Math.round((completedCount / totalCount) * 100);
  return { completedCount, totalCount, percentage };
}

export function extractPlanHighlightedVerses(plans: DevotionalPlan[]): HighlightedVerseItem[] {
  const items: HighlightedVerseItem[] = [];
  for (const plan of plans) {
    for (const day of plan.days) {
      if (day.highlighted) {
        items.push({
          id: `${plan.id}_day_${day.dayNumber}`,
          ownerId: plan.ownerId,
          planId: plan.id,
          planTitle: plan.title,
          dayNumber: day.dayNumber,
          verseRef: day.keyVerseRef,
          verseText: day.keyVerseText,
          tone: day.highlightTone,
          note: day.personalNote,
          createdAtIso: plan.updatedAtIso || plan.createdAtIso,
        });
      }
    }
  }
  return items;
}

export function formatTimeHHMM(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getReminderMinuteKey(planId: string, date: Date): string {
  const yyyy = date.getFullYear();
  const mon = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${planId}_${yyyy}-${mon}-${dd}_${formatTimeHHMM(date)}`;
}

export function shouldTriggerReminder(
  plan: DevotionalPlan,
  now: Date,
  firedKeys: Set<string>
): boolean {
  if (!plan.reminder.enabled) return false;
  const currentDay = now.getDay(); // 0..6
  if (!plan.reminder.daysOfWeek.includes(currentDay)) return false;
  if (formatTimeHHMM(now) !== plan.reminder.time) return false;
  const key = getReminderMinuteKey(plan.id, now);
  return !firedKeys.has(key);
}

export function getNextPendingDay(plan: DevotionalPlan): DevotionalDay {
  return plan.days.find((d) => !d.completed) || plan.days[0];
}

export function buildSharedPlanPayload(
  plan: DevotionalPlan,
  shareId: string,
  ownerId: string,
  authorName: string
): Omit<SharedPlan, 'days'> & { days: SharedPlan['days'] } {
  return {
    shareId: sanitizeId(shareId, 'share'),
    ownerId: sanitizeId(ownerId, 'user'),
    authorName: clampText(authorName, 80, 'Lector de Fuego Nuevo') || 'Lector de Fuego Nuevo',
    title: clampText(plan.title, BLUEPRINT_LIMITS.titleMax, 'Plan devocional'),
    subtitle: clampText(plan.subtitle, BLUEPRINT_LIMITS.subtitleMax, ''),
    theme: clampText(plan.theme, BLUEPRINT_LIMITS.themeMax, 'Devocional'),
    focus: plan.focus,
    estimatedMinutes: plan.estimatedMinutes,
    bibleVersion: clampText(plan.bibleVersion, BLUEPRINT_LIMITS.bibleVersionMax, 'Reina-Valera 1960'),
    weeklySummary: clampText(plan.weeklySummary, BLUEPRINT_LIMITS.weeklySummaryMax, ''),
    days: plan.days.slice(0, 6).map((d, idx) => normalizeDayContent(d, idx)),
  };
}

export function formatPlanForShare(
  plan: Pick<DevotionalPlan, 'title' | 'theme' | 'bibleVersion' | 'weeklySummary' | 'days'>,
  shareUrl?: string
): string {
  const lines: string[] = [
    plan.title,
    `${plan.theme} · ${plan.bibleVersion}`,
    '',
    plan.weeklySummary,
    '',
  ];

  for (const day of plan.days) {
    lines.push(`${day.dayLabel}: ${day.title}`);
    lines.push(`Lectura: ${day.passageRef}`);
    lines.push(`"${day.keyVerseText}" — ${day.keyVerseRef}`);
    if (day.passageContext) {
      lines.push(`Contexto: ${day.passageContext}`);
    }
    lines.push(day.reflection);
    if (day.prayer) {
      lines.push(`Oración: ${day.prayer}`);
    }
    lines.push('');
  }

  if (shareUrl) {
    lines.push(`Leer plan interactivo: ${shareUrl}`);
  }

  return lines.join('\n').trim();
}

export function getFocusLabel(focus: PlanFocus): string {
  switch (focus) {
    case 'estudio':
      return 'Estudio bíblico';
    case 'grupo':
      return 'Lectura en grupo';
    case 'devocional':
    default:
      return 'Devocional';
  }
}

export const WEEKDAY_SHORT_LABELS: Array<{ day: number; label: string; full: string }> = [
  { day: 1, label: 'L', full: 'Lunes' },
  { day: 2, label: 'M', full: 'Martes' },
  { day: 3, label: 'X', full: 'Miércoles' },
  { day: 4, label: 'J', full: 'Jueves' },
  { day: 5, label: 'V', full: 'Viernes' },
  { day: 6, label: 'S', full: 'Sábado' },
  { day: 0, label: 'D', full: 'Domingo' },
];

export const DEVOTIONAL_WEEKDAY_NAMES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
] as const;

export function getCurrentDevotionalWeekdayIndex(now: Date = new Date()): number {
  const jsDay = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  return jsDay === 0 ? 7 : jsDay;
}

export function getDevotionalWeekdayName(dayNumber: number): string {
  return DEVOTIONAL_WEEKDAY_NAMES[dayNumber - 1] || `Día ${dayNumber}`;
}

export function formatLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getWeekMondayDateKey(date: Date = new Date()): string {
  const daysSinceMonday = (date.getDay() + 6) % 7; // Mon=0 ... Sat=5, Sun=6
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate() - daysSinceMonday);
  return formatLocalDateKey(monday);
}

export function getNextMondayDateKey(date: Date = new Date()): string {
  const jsDay = date.getDay();
  const daysUntilMonday = jsDay === 0 ? 1 : 8 - jsDay;
  const nextMonday = new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + daysUntilMonday
  );
  return formatLocalDateKey(nextMonday);
}

/**
 * Returns the Monday YYYY-MM-DD key for a devotional assignment made at `date`.
 * Assignments made Mon–Sat apply to the current Mon–Sat week.
 * Assignments made on Sunday (after Day 6 ended) apply to the upcoming week starting tomorrow Monday.
 */
export function getAssignableWeekMondayKey(date: Date = new Date()): string {
  if (date.getDay() === 0) {
    const nextMonday = new Date(date.getFullYear(), date.getMonth(), date.getDate() + 1);
    return formatLocalDateKey(nextMonday);
  }
  return getWeekMondayDateKey(date);
}

export function getEffectiveAreaAssignedWeekStart(
  area: Pick<ChurchArea, 'assignedDevotionalId' | 'assignedWeekStart' | 'updatedAtIso' | 'createdAtIso'> | null | undefined
): string {
  if (!area || !area.assignedDevotionalId) return '';
  const explicit = typeof area.assignedWeekStart === 'string' ? area.assignedWeekStart.trim() : '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(explicit)) {
    return explicit;
  }
  const fallbackIso = area.updatedAtIso || area.createdAtIso;
  if (!fallbackIso) return '';
  const parsed = new Date(fallbackIso);
  if (!Number.isFinite(parsed.getTime())) return '';
  return getAssignableWeekMondayKey(parsed);
}

export type GroupDevotionalWeekStatus = 'active' | 'expired' | 'upcoming';

export function getGroupDevotionalWeekStatus(
  assignedWeekStart?: string,
  now: Date = new Date()
): GroupDevotionalWeekStatus {
  const weekStart = typeof assignedWeekStart === 'string' ? assignedWeekStart.trim() : '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(weekStart)) {
    return 'active';
  }
  const currentWeekMonday = getWeekMondayDateKey(now);
  const currentWeekday = getCurrentDevotionalWeekdayIndex(now);
  if (weekStart < currentWeekMonday) {
    return 'expired';
  }
  if (weekStart === currentWeekMonday && currentWeekday > 6) {
    return 'expired';
  }
  if (weekStart > currentWeekMonday) {
    return 'upcoming';
  }
  return 'active';
}

export function resolveEffectiveAreaAssignment(
  area: ChurchArea | null | undefined,
  now: Date = new Date()
): {
  assignedDevotionalId: string;
  assignedWeekStart: string;
  nextDevotionalId: string;
  nextWeekStart: string;
  promoted: boolean;
} {
  if (!area) {
    return {
      assignedDevotionalId: '',
      assignedWeekStart: '',
      nextDevotionalId: '',
      nextWeekStart: '',
      promoted: false,
    };
  }
  const nextId = typeof area.nextDevotionalId === 'string' ? area.nextDevotionalId.trim() : '';
  const nextWeek = typeof area.nextWeekStart === 'string' ? area.nextWeekStart.trim() : '';
  const currentWeekMonday = getWeekMondayDateKey(now);
  if (nextId && /^\d{4}-\d{2}-\d{2}$/.test(nextWeek) && nextWeek <= currentWeekMonday) {
    return {
      assignedDevotionalId: nextId,
      assignedWeekStart: nextWeek,
      nextDevotionalId: '',
      nextWeekStart: '',
      promoted: true,
    };
  }
  return {
    assignedDevotionalId: area.assignedDevotionalId || '',
    assignedWeekStart: getEffectiveAreaAssignedWeekStart(area),
    nextDevotionalId: nextId,
    nextWeekStart: /^\d{4}-\d{2}-\d{2}$/.test(nextWeek) ? nextWeek : '',
    promoted: false,
  };
}

export function resolveEffectiveChurchArea<T extends ChurchArea | null | undefined>(
  area: T,
  now: Date = new Date()
): T {
  if (!area) return area;
  const resolved = resolveEffectiveAreaAssignment(area, now);
  if (
    !resolved.promoted &&
    resolved.assignedWeekStart === (area.assignedWeekStart || '') &&
    resolved.nextDevotionalId === (area.nextDevotionalId || '') &&
    resolved.nextWeekStart === (area.nextWeekStart || '')
  ) {
    return area;
  }
  return {
    ...area,
    assignedDevotionalId: resolved.assignedDevotionalId,
    assignedWeekStart: resolved.assignedWeekStart,
    nextDevotionalId: resolved.nextDevotionalId,
    nextWeekStart: resolved.nextWeekStart,
  } as T;
}

export function shouldAssignForNextWeek(
  area: ChurchArea | null | undefined,
  now: Date = new Date()
): boolean {
  if (!area) return false;
  const jsDay = now.getDay();
  if (jsDay !== 5 && jsDay !== 6) return false;
  const resolved = resolveEffectiveAreaAssignment(area, now);
  if (!resolved.assignedDevotionalId) return false;
  return getGroupDevotionalWeekStatus(resolved.assignedWeekStart, now) === 'active';
}

export function hasAreaNextWeekDevotional(
  area: ChurchArea | null | undefined,
  now: Date = new Date()
): boolean {
  if (!area) return false;
  const upcomingMonday = getNextMondayDateKey(now);
  const resolved = resolveEffectiveAreaAssignment(area, now);
  if (resolved.nextDevotionalId && resolved.nextWeekStart === upcomingMonday) {
    return true;
  }
  if (resolved.assignedDevotionalId && resolved.assignedWeekStart === upcomingMonday) {
    return true;
  }
  return false;
}

export function isAreaDevotionalExpired(
  area: ChurchArea | null | undefined,
  now: Date = new Date()
): boolean {
  if (!area) return false;
  const resolved = resolveEffectiveAreaAssignment(area, now);
  if (!resolved.assignedDevotionalId) return false;
  return getGroupDevotionalWeekStatus(resolved.assignedWeekStart, now) === 'expired';
}

export interface DevotionalLockOptions {
  isAdmin?: boolean;
  now?: Date;
  assignedWeekStart?: string;
}

export function isDevotionalDayLocked(
  day: Pick<DevotionalDay, 'dayNumber' | 'completed'>,
  options: DevotionalLockOptions = {}
): boolean {
  if (options.isAdmin) return false;
  const now = options.now ?? new Date();
  const weekStatus = getGroupDevotionalWeekStatus(options.assignedWeekStart, now);
  if (weekStatus === 'expired' || weekStatus === 'upcoming') {
    return true;
  }
  if (day.completed) return false;
  const currentWeekday = getCurrentDevotionalWeekdayIndex(now);
  return day.dayNumber < currentWeekday;
}

export function getFirstAccessibleDay(
  plan: DevotionalPlan,
  options: DevotionalLockOptions = {}
): DevotionalDay {
  const now = options.now ?? new Date();
  const currentWeekday = getCurrentDevotionalWeekdayIndex(now);
  const todayDay = plan.days.find(
    (d) => d.dayNumber === currentWeekday && !isDevotionalDayLocked(d, options)
  );
  if (todayDay) return todayDay;
  const nextUnlockedPending = plan.days.find(
    (d) => !d.completed && !isDevotionalDayLocked(d, options)
  );
  if (nextUnlockedPending) return nextUnlockedPending;
  return plan.days.find((d) => !isDevotionalDayLocked(d, options)) || plan.days[0];
}

export interface BlankPastorTemplateInput {
  title?: string;
  subtitle?: string;
  theme?: string;
  focus?: PlanFocus;
  estimatedMinutes?: number;
  bibleVersion?: string;
  weeklySummary?: string;
  quizCountPerDay?: number;
}

export function createBlankPastorTemplatePlan(
  ownerId: string,
  authorName: string,
  input: BlankPastorTemplateInput = {}
): DevotionalPlan {
  const quizCount = Math.min(5, Math.max(1, Math.round(input.quizCountPerDay ?? 3)));
  const rawMinutes = Number(input.estimatedMinutes ?? 15);
  const estimatedMinutes = Number.isFinite(rawMinutes)
    ? Math.min(60, Math.max(5, Math.round(rawMinutes)))
    : 15;
  const focus: PlanFocus =
    input.focus === 'estudio' || input.focus === 'grupo' || input.focus === 'devocional'
      ? input.focus
      : 'devocional';

  const days: DevotionalDay[] = Array.from({ length: 6 }, (_, idx) => {
    const dayNumber = idx + 1;
    const comprehensionQuiz: ComprehensionQuestion[] = Array.from({ length: quizCount }, () => ({
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
    }));

    return {
      dayNumber,
      dayLabel: `Día ${dayNumber}`,
      title: '',
      keyVerseRef: '',
      keyVerseText: '',
      passageRef: '',
      passageContext: '',
      crossReferences: [],
      reflection: '',
      questions: [...STANDARD_MEDITATION_QUESTIONS],
      comprehensionQuiz,
      prayer: '',
      actionStep: '',
      completed: false,
      completedAt: '',
      highlighted: false,
      highlightTone: 'amber',
      personalNote: '',
      quizAnswers: Array.from({ length: quizCount }, () => -1),
      quizAnsweredAt: [],
      reflectionCompleted: false,
      reflectionCompletedAt: '',
      reflectionAnswers: [],
    };
  });

  return {
    id: generateSafeId('plan'),
    ownerId: sanitizeId(ownerId, 'pastor'),
    authorName: clampText(authorName, 80, 'Pastor') || 'Pastor',
    title: clampText(input.title, BLUEPRINT_LIMITS.titleMax, ''),
    subtitle: clampText(input.subtitle, BLUEPRINT_LIMITS.subtitleMax, ''),
    theme: clampText(input.theme, BLUEPRINT_LIMITS.themeMax, ''),
    focus,
    estimatedMinutes,
    bibleVersion:
      clampText(input.bibleVersion, BLUEPRINT_LIMITS.bibleVersionMax, 'Reina-Valera 1960') ||
      'Reina-Valera 1960',
    weeklySummary: clampText(input.weeklySummary, BLUEPRINT_LIMITS.weeklySummaryMax, ''),
    published: false,
    days,
    reminder: normalizeReminder(),
    shareId: '',
    isLocalOnly: true,
  };
}

export interface RoleWeeklyNotificationInput {
  role: RoleNotificationAudience;
  now?: Date;
  groupDevotionals?: GroupDevotional[];
  area?: ChurchArea | null;
  activePlan?: DevotionalPlan | null;
}

export function getRoleWeeklyNotifications(
  input: RoleWeeklyNotificationInput
): RoleWeeklyNotification[] {
  const now = input.now ?? new Date();
  const jsDay = now.getDay(); // 0=Dom, 1=Lun, 2=Mar, 3=Mié, 4=Jue, 5=Vie, 6=Sáb
  const weekMondayKey = getWeekMondayDateKey(now);
  const dateKey = formatLocalDateKey(now);
  const notifications: RoleWeeklyNotification[] = [];

  if (input.role === 'admin' || input.role === 'pastor') {
    const [year, month, day] = weekMondayKey.split('-').map(Number);
    const thursdayStartMs = new Date(year, month - 1, day + 3, 0, 0, 0, 0).getTime();
    const hasNewDevotionalSinceThursday = (input.groupDevotionals || []).some((item) => {
      const iso = item.createdAtIso || item.updatedAtIso;
      if (!iso) return false;
      const ms = Date.parse(iso);
      return Number.isFinite(ms) && ms >= thursdayStartMs;
    });

    const isEndOfWeekWindow = jsDay === 4 || jsDay === 5 || jsDay === 6 || jsDay === 0;
    if (isEndOfWeekWindow && !hasNewDevotionalSinceThursday) {
      const ctaLabel = input.role === 'admin' ? 'Crear devocional' : 'Abrir plantilla de 6 días';
      if (jsDay === 4) {
        notifications.push({
          id: `role_create_${input.role}_${weekMondayKey}_${dateKey}`,
          audience: input.role,
          type: 'create_devotional',
          title: 'Faltan 2 días para que termine el devocional',
          body: 'Este sábado concluye el devocional semanal. Crea otro u otros devocionales nuevos para la próxima semana.',
          ctaLabel,
          targetTab: 'create',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: '2 días antes de finalizar (Jueves)',
        });
      } else if (jsDay === 5) {
        notifications.push({
          id: `role_create_${input.role}_${weekMondayKey}_${dateKey}`,
          audience: input.role,
          type: 'create_devotional',
          title: 'Falta 1 día para que termine el devocional',
          body: 'Mañana concluye el devocional de esta semana y aún no registras uno nuevo. Crea otro u otros para la siguiente semana.',
          ctaLabel,
          targetTab: 'create',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: 'Recordatorio pendiente (Viernes)',
        });
      } else if (jsDay === 6) {
        notifications.push({
          id: `role_create_${input.role}_${weekMondayKey}_${dateKey}`,
          audience: input.role,
          type: 'create_devotional',
          title: 'Hoy termina el devocional de la semana',
          body: 'Hoy es el Día 6. Crea otro u otros devocionales nuevos para que los encargados puedan elegirlos.',
          ctaLabel,
          targetTab: 'create',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: 'Cierre semanal (Sábado)',
        });
      } else {
        notifications.push({
          id: `role_create_${input.role}_${weekMondayKey}_${dateKey}`,
          audience: input.role,
          type: 'create_devotional',
          title: 'Mañana lunes inicia una nueva semana',
          body: 'Aún no hay devocionales nuevos creados desde el jueves. Crea uno o varios para las áreas.',
          ctaLabel,
          targetTab: 'create',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: 'Previo al lunes (Domingo)',
        });
      }
    }
    return notifications;
  }

  if (input.role === 'leader') {
    const resolvedArea = resolveEffectiveChurchArea(input.area, now);
    const areaName = resolvedArea?.name || 'tu área';
    const nextWeekReady = hasAreaNextWeekDevotional(resolvedArea, now);
    const currentWeekExpired =
      !resolvedArea?.assignedDevotionalId || isAreaDevotionalExpired(resolvedArea, now);

    if (!nextWeekReady && (jsDay === 5 || jsDay === 6 || jsDay === 0)) {
      if (jsDay === 5) {
        notifications.push({
          id: `role_leader_assign_${resolvedArea?.id || 'area'}_${weekMondayKey}_${dateKey}`,
          audience: 'leader',
          type: 'assign_next_week',
          title: 'Falta 1 día: agrega un devocional para la siguiente semana',
          body: `Mañana termina el devocional actual de ${areaName}. Agrega un devocional nuevo para que tu equipo inicie el lunes.`,
          ctaLabel: 'Elegir devocional',
          targetTab: 'area-selection',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: '1 día antes de finalizar (Viernes)',
        });
      } else if (jsDay === 6) {
        notifications.push({
          id: `role_leader_assign_${resolvedArea?.id || 'area'}_${weekMondayKey}_${dateKey}`,
          audience: 'leader',
          type: 'assign_next_week',
          title: `Hoy concluye el devocional de ${areaName}`,
          body: 'Agrega un devocional nuevo para la siguiente semana para que tu grupo arranque el lunes.',
          ctaLabel: 'Elegir devocional',
          targetTab: 'area-selection',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: 'Cierre semanal (Sábado)',
        });
      } else {
        notifications.push({
          id: `role_leader_assign_${resolvedArea?.id || 'area'}_${weekMondayKey}_${dateKey}`,
          audience: 'leader',
          type: 'assign_next_week',
          title: 'Mañana lunes inicia la nueva semana',
          body: `${areaName} aún no tiene un devocional elegido para la siguiente semana. Agrégalo hoy para iniciar el lunes.`,
          ctaLabel: 'Elegir devocional',
          targetTab: 'area-selection',
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: '1 día antes del lunes (Domingo)',
        });
      }
    } else if (jsDay === 1 && currentWeekExpired) {
      notifications.push({
        id: `role_leader_monday_missing_${resolvedArea?.id || 'area'}_${weekMondayKey}`,
        audience: 'leader',
        type: 'assign_next_week',
        title: `${areaName} necesita un devocional para esta semana`,
        body: 'Hoy es lunes y tu área aún no tiene devocional activo. Elige uno ahora para que tus miembros inicien el Día 1.',
        ctaLabel: 'Elegir devocional',
        targetTab: 'area-selection',
        urgency: 'action',
        weekMondayKey,
        scheduledLabel: 'Inicio de semana (Lunes)',
      });
    }

    if (jsDay === 1 && !currentWeekExpired && input.activePlan) {
      const day1 = input.activePlan.days.find((d) => d.dayNumber === 1) || input.activePlan.days[0];
      if (day1 && !day1.completed) {
        notifications.push({
          id: `role_leader_start_${input.activePlan.id}_${weekMondayKey}`,
          audience: 'leader',
          type: 'start_monday',
          title: '¡Feliz lunes! Inicia el Día 1 con tu equipo',
          body: `Ya está disponible «${input.activePlan.title}» (${day1.passageRef}). Comienza hoy tu lectura de la semana.`,
          ctaLabel: 'Iniciar Día 1',
          targetTab: 'reader',
          targetPlanId: input.activePlan.id,
          targetDayNumber: 1,
          urgency: 'info',
          weekMondayKey,
          scheduledLabel: 'Inicio de semana (Lunes)',
        });
      }
    }
    return notifications;
  }

  // Member role: notify on Monday to start their weekly devotional
  if (jsDay === 1) {
    const resolvedArea = resolveEffectiveChurchArea(input.area, now);
    const activeWeekStatus = resolvedArea?.assignedDevotionalId
      ? getGroupDevotionalWeekStatus(resolvedArea.assignedWeekStart, now)
      : input.activePlan
        ? 'active'
        : 'expired';

    if (input.activePlan && activeWeekStatus === 'active') {
      const day1 = input.activePlan.days.find((d) => d.dayNumber === 1) || input.activePlan.days[0];
      if (day1 && !day1.completed) {
        notifications.push({
          id: `role_member_monday_${input.activePlan.id}_${weekMondayKey}`,
          audience: 'member',
          type: 'start_monday',
          title: '¡Feliz lunes! Inicia tu devocional de la semana',
          body: `Hoy comienza el Día 1 de «${input.activePlan.title}» (${day1.passageRef}). Dedica unos minutos a tu lectura.`,
          ctaLabel: 'Iniciar Día 1',
          targetTab: 'reader',
          targetPlanId: input.activePlan.id,
          targetDayNumber: 1,
          urgency: 'action',
          weekMondayKey,
          scheduledLabel: 'Inicio de semana (Lunes)',
        });
      }
    } else {
      notifications.push({
        id: `role_member_monday_waiting_${weekMondayKey}`,
        audience: 'member',
        type: 'start_monday',
        title: 'Hoy es lunes · Nuevo devocional semanal',
        body: 'Inicia tu semana en oración. En cuanto tu encargado asigne el devocional de esta semana, podrás comenzar el Día 1 aquí.',
        ctaLabel: 'Ver devocionales',
        targetTab: 'library',
        urgency: 'info',
        weekMondayKey,
        scheduledLabel: 'Inicio de semana (Lunes)',
      });
    }
  }

  return notifications;
}

export function buildPreviewRoleNotification(
  audience: RoleNotificationAudience,
  options: {
    now?: Date;
    area?: ChurchArea | null;
    activePlan?: DevotionalPlan | null;
  } = {}
): RoleWeeklyNotification {
  const now = options.now ?? new Date();
  const weekMondayKey = getWeekMondayDateKey(now);
  const areaName = options.area?.name || 'tu área';

  if (audience === 'admin' || audience === 'pastor') {
    return {
      id: `preview_notif_${audience}_${Date.now()}`,
      audience,
      type: 'create_devotional',
      title: 'Faltan 2 días para que termine el devocional',
      body: 'Este sábado concluye el devocional semanal. Crea otro u otros devocionales nuevos para la próxima semana.',
      ctaLabel: audience === 'admin' ? 'Crear devocional' : 'Abrir plantilla de 6 días',
      targetTab: 'create',
      urgency: 'action',
      weekMondayKey,
      scheduledLabel: '2 días antes de finalizar (Jueves)',
    };
  }

  if (audience === 'leader') {
    return {
      id: `preview_notif_leader_${Date.now()}`,
      audience: 'leader',
      type: 'assign_next_week',
      title: 'Falta 1 día: agrega un devocional para la siguiente semana',
      body: `Mañana termina el devocional actual de ${areaName}. Agrega un devocional nuevo para que tu equipo inicie el lunes.`,
      ctaLabel: 'Elegir devocional',
      targetTab: 'area-selection',
      urgency: 'action',
      weekMondayKey,
      scheduledLabel: '1 día antes de finalizar (Viernes)',
    };
  }

  const day1 = options.activePlan?.days.find((d) => d.dayNumber === 1) || options.activePlan?.days[0];
  return {
    id: `preview_notif_member_${Date.now()}`,
    audience: 'member',
    type: 'start_monday',
    title: '¡Feliz lunes! Inicia tu devocional de la semana',
    body: options.activePlan && day1
      ? `Hoy comienza el Día 1 de «${options.activePlan.title}» (${day1.passageRef}). Dedica unos minutos a tu lectura.`
      : 'Hoy comienza el Día 1 de tu devocional semanal. Dedica unos minutos a tu lectura.',
    ctaLabel: 'Iniciar Día 1',
    targetTab: options.activePlan ? 'reader' : 'library',
    targetPlanId: options.activePlan?.id,
    targetDayNumber: 1,
    urgency: 'action',
    weekMondayKey,
    scheduledLabel: 'Inicio de semana (Lunes)',
  };
}


