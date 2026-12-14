export type PlanFocus = 'devocional' | 'estudio' | 'grupo';

export type HighlightTone = 'amber' | 'sage' | 'stone';

export type UserRole = 'admin' | 'pastor' | 'member';

export type AdminPreviewRole = 'pastor' | 'leader' | 'member';

export interface ComprehensionQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GroupDevotionalDayContent {
  dayNumber: number;
  dayLabel: string;
  title: string;
  keyVerseRef: string;
  keyVerseText: string;
  passageRef: string;
  passageContext: string;
  crossReferences: string[];
  reflection: string;
  questions: string[];
  comprehensionQuiz: ComprehensionQuestion[];
  prayer: string;
  actionStep: string;
}

export interface MemberDayState {
  dayNumber: number;
  completed: boolean;
  completedAt?: string; // Fecha ISO del día completado, para reportes semanales
  highlighted: boolean;
  highlightTone: HighlightTone;
  personalNote: string;
  quizAnswers: number[]; // -1 = sin responder, 0..3 = opción elegida
  quizAnsweredAt?: string[]; // Fecha de cada respuesta de comprensión
  reflectionCompleted: boolean; // Solo indica si respondió todas las preguntas; nunca incluye el texto
  reflectionCompletedAt?: string; // Solo la fecha, sin el texto privado
  reflectionAnswers: string[]; // Respuestas privadas por cada pregunta para meditar (nunca en progress compartido con admin)
}

export interface DevotionalDay extends GroupDevotionalDayContent, MemberDayState {}

export interface ReminderConfig {
  enabled: boolean;
  time: string; // HH:MM 24h
  daysOfWeek: number[]; // 0 (Domingo) .. 6 (Sábado)
  customMessage: string;
}

export interface GroupDevotional {
  id: string;
  ownerId: string;
  authorName: string;
  title: string;
  subtitle: string;
  theme: string;
  focus: PlanFocus;
  estimatedMinutes: number;
  bibleVersion: string;
  weeklySummary: string;
  published: boolean;
  days: GroupDevotionalDayContent[];
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface MemberPlanProgress {
  planId: string;
  ownerId: string;
  completedCount: number;
  days: Array<Omit<MemberDayState, 'reflectionAnswers'>>;
  reminder: ReminderConfig;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface MemberDayReflections {
  dayNumber: number;
  answers: string[];
}

export interface MemberPrivateReflections {
  planId: string;
  ownerId: string;
  days: MemberDayReflections[];
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface DevotionalPlan {
  id: string;
  ownerId: string;
  authorName?: string;
  title: string;
  subtitle: string;
  theme: string;
  focus: PlanFocus;
  estimatedMinutes: number;
  bibleVersion: string;
  weeklySummary: string;
  published?: boolean;
  days: DevotionalDay[];
  reminder: ReminderConfig;
  shareId?: string;
  isLocalOnly?: boolean;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface ChurchArea {
  id: string;
  name: string;
  leaderUid: string;
  assignedDevotionalId?: string;
  assignedWeekStart?: string;
  nextDevotionalId?: string;
  nextWeekStart?: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export type RoleNotificationAudience = 'admin' | 'pastor' | 'leader' | 'member';

export interface RoleWeeklyNotification {
  id: string;
  audience: RoleNotificationAudience;
  type: 'create_devotional' | 'assign_next_week' | 'start_monday';
  title: string;
  body: string;
  ctaLabel: string;
  targetTab: AppTab;
  targetPlanId?: string;
  targetDayNumber?: number;
  urgency: 'info' | 'action';
  weekMondayKey: string;
  scheduledLabel: string;
}

export interface GroupMemberRecord {
  uid: string;
  displayName: string;
  active: boolean;
  role: 'member';
  areaId?: string;
  joinedAtIso?: string;
  updatedAtIso?: string;
}

export interface PastorRecord {
  uid: string;
  displayName: string;
  createdAtIso?: string;
  updatedAtIso?: string;
}

export interface MemberComplianceSummary {
  member: GroupMemberRecord;
  progressByPlanId: Record<string, MemberPlanProgress>;
  privateReflectionsByPlanId?: Record<string, MemberPrivateReflections>;
}

export interface HighlightedVerseItem {
  id: string;
  ownerId: string;
  planId: string;
  planTitle: string;
  dayNumber: number;
  verseRef: string;
  verseText: string;
  tone: HighlightTone;
  note: string;
  createdAtIso?: string;
}

export interface SharedPlan {
  shareId: string;
  ownerId: string;
  authorName: string;
  title: string;
  subtitle: string;
  theme: string;
  focus: PlanFocus;
  estimatedMinutes: number;
  bibleVersion: string;
  weeklySummary: string;
  days: GroupDevotionalDayContent[];
}

export interface GeneratePlanInput {
  theme: string;
  focus: PlanFocus;
  estimatedMinutes: number;
  bibleVersion: string;
  extraNotes?: string;
}

export type AppTab =
  | 'create'
  | 'library'
  | 'area-selection'
  | 'areas'
  | 'reader'
  | 'editor'
  | 'members'
  | 'settings'
  | 'verses'
  | 'reminders'
  | 'shared';
