import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  FileEdit,
  Loader2,
  Lock,
  Pause,
  Play,
  RotateCcw,
  Share2,
  Sparkles,
  Type as TypeIcon,
  Wand2,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { DevotionalDay, DevotionalPlan, HighlightTone } from '../types/devotional';
import {
  calculatePlanProgress,
  getCurrentDevotionalWeekdayIndex,
  getDevotionalWeekdayName,
  getFirstAccessibleDay,
  getFocusLabel,
  getGroupDevotionalWeekStatus,
  isDevotionalDayLocked,
  recordToQuizAnswers,
  scoreComprehensionQuiz,
} from '../utils/planLogic';
import { ComprehensionQuiz } from './ComprehensionQuiz';

interface PlanReaderProps {
  plan: DevotionalPlan | null;
  selectedDayNumber: number;
  userScopeId: string;
  isAdmin: boolean;
  isPastor?: boolean;
  canManageActivePlan?: boolean;
  isAreaLeader?: boolean;
  assignedWeekStart?: string;
  onOpenAreaSelection?: () => void;
  onSelectDay: (dayNumber: number) => void;
  onUpdateDayProgress: (dayNumber: number, patch: Partial<DevotionalDay>) => void;
  onUpdateDayContent?: (dayNumber: number, patch: Partial<DevotionalDay>) => void;
  onOpenEditor?: (dayNumber: number) => void;
  onTogglePublished?: (plan: DevotionalPlan) => Promise<void>;
  onOpenReminders: () => void;
  onRefineDayWithAI?: (day: DevotionalDay, instruction: string) => Promise<void>;
  onRepairPlanQuizzes?: (planId: string) => Promise<void>;
  isTogglingPublish?: boolean;
  isRefiningDay: boolean;
  isRepairingQuizzes?: boolean;
  onFallbackAction: () => void;
}

const TONE_OPTIONS: Array<{ id: HighlightTone; label: string; bg: string; swatch: string }> = [
  { id: 'amber', label: 'Ámbar', bg: 'bg-[#FBF3DC]', swatch: 'bg-[#E9D18B]' },
  { id: 'sage', label: 'Salvia', bg: 'bg-[#ECF2ED]', swatch: 'bg-[#A6C4AD]' },
  { id: 'stone', label: 'Piedra', bg: 'bg-[#F0ECE4]', swatch: 'bg-[#C8BFB0]' },
];

type ReaderFontSize = 'normal' | 'large' | 'xlarge';

function formatElapsedSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function PlanReader({
  plan,
  selectedDayNumber,
  userScopeId,
  isAdmin,
  isPastor = false,
  canManageActivePlan = false,
  isAreaLeader = false,
  assignedWeekStart,
  onOpenAreaSelection,
  onSelectDay,
  onUpdateDayProgress,
  onUpdateDayContent,
  onOpenEditor,
  onTogglePublished,
  onOpenReminders,
  onRefineDayWithAI,
  onRepairPlanQuizzes,
  isTogglingPublish = false,
  isRefiningDay,
  isRepairingQuizzes = false,
  onFallbackAction,
}: PlanReaderProps) {
  const canBypassLock = isAdmin || isPastor;
  const canEditThisPlan = isAdmin || (isPastor && canManageActivePlan);
  const [editingDay, setEditingDay] = useState(false);
  const [showRefine, setShowRefine] = useState(false);
  const [refineInstruction, setRefineInstruction] = useState('');
  const [refineError, setRefineError] = useState<string | null>(null);
  const [now, setNow] = useState<Date>(() => new Date());
  const [fontSize, setFontSize] = useState<ReaderFontSize>(() => {
    try {
      const saved = localStorage.getItem('senda_reader_font_size');
      if (saved === 'normal' || saved === 'large' || saved === 'xlarge') return saved;
    } catch {
      // ignore
    }
    return 'normal';
  });

  // Interactive quiet-time timer
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [verseCopied, setVerseCopied] = useState(false);

  // Reading scroll progress
  const [scrollPercent, setScrollPercent] = useState(0);
  const articleRef = useRef<HTMLElement | null>(null);
  const meditationSectionRef = useRef<HTMLDivElement | null>(null);
  const quizSectionRef = useRef<HTMLDivElement | null>(null);
  const reflectionSectionRef = useRef<HTMLDivElement | null>(null);

  // Keep clock fresh every 30s so missed days lock automatically at midnight
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => window.clearInterval(interval);
  }, []);

  // Quiet-time timer tick
  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setTimerSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning]);

  // Reset timer when switching days
  useEffect(() => {
    setTimerRunning(false);
    setTimerSeconds(0);
  }, [plan?.id, selectedDayNumber]);

  // Persist font size choice
  useEffect(() => {
    try {
      localStorage.setItem('senda_reader_font_size', fontSize);
    } catch {
      // ignore
    }
  }, [fontSize]);

  // Track scroll progress within article
  useEffect(() => {
    const updateScroll = () => {
      const el = articleRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const totalScrollable = Math.max(1, el.offsetHeight - window.innerHeight * 0.65);
      const passed = Math.max(0, -rect.top + 80);
      setScrollPercent(Math.min(100, Math.round((passed / totalScrollable) * 100)));
    };
    updateScroll();
    window.addEventListener('scroll', updateScroll, { passive: true });
    window.addEventListener('resize', updateScroll);
    return () => {
      window.removeEventListener('scroll', updateScroll);
      window.removeEventListener('resize', updateScroll);
    };
  }, [plan?.id, selectedDayNumber]);

  const currentWeekday = getCurrentDevotionalWeekdayIndex(now);
  const weekStatus = !canBypassLock ? getGroupDevotionalWeekStatus(assignedWeekStart, now) : 'active';
  const lockOptions = useMemo(
    () => ({ isAdmin: canBypassLock, now, assignedWeekStart }),
    [canBypassLock, now, assignedWeekStart]
  );

  const requestedDay = useMemo(() => {
    if (!plan) return null;
    return plan.days.find((d) => d.dayNumber === selectedDayNumber) || plan.days[0];
  }, [plan, selectedDayNumber]);

  const allDaysLocked = useMemo(() => {
    if (!plan) return false;
    return plan.days.every((d) => isDevotionalDayLocked(d, lockOptions));
  }, [plan, lockOptions]);

  const activeDay = useMemo(() => {
    if (!plan || !requestedDay) return null;
    if (!isDevotionalDayLocked(requestedDay, lockOptions)) {
      return requestedDay;
    }
    return getFirstAccessibleDay(plan, lockOptions);
  }, [plan, requestedDay, lockOptions]);

  // Sync URL/selectedDayNumber away from locked days automatically
  useEffect(() => {
    if (!plan || !requestedDay || !activeDay) return;
    if (isDevotionalDayLocked(requestedDay, lockOptions) && !allDaysLocked) {
      if (activeDay.dayNumber !== selectedDayNumber) {
        onSelectDay(activeDay.dayNumber);
      }
    }
  }, [plan, requestedDay, activeDay, lockOptions, allDaysLocked, selectedDayNumber, onSelectDay]);

  if (!plan || !activeDay) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-medium text-[#1C1917]">
          {canBypassLock
            ? 'Aún no hay un devocional seleccionado'
            : 'Aún no hay devocionales asignados a tu grupo'}
        </h1>
        <p className="text-sm text-[#57534E]">
          {isAdmin
            ? 'Crea un devocional semanal con inteligencia artificial o elige uno de tu biblioteca.'
            : isPastor
              ? 'Crea un devocional manual desde tu plantilla o elige uno de tu biblioteca.'
              : 'Cuando el encargado elija el devocional semanal de tu grupo, podrás leerlo y cumplirlo aquí.'}
        </p>
        <button
          type="button"
          onClick={onFallbackAction}
          className="px-5 py-2.5 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
        >
          {isAdmin ? 'Crear devocional semanal' : isPastor ? 'Crear plantilla manual' : 'Ver devocionales del grupo'}
        </button>
      </section>
    );
  }

  const progress = calculatePlanProgress(plan.days);
  const toneConfig =
    TONE_OPTIONS.find((t) => t.id === activeDay.highlightTone) || TONE_OPTIONS[0];
  const canEditContent = canEditThisPlan && Boolean(onUpdateDayContent);
  const activeDayIsLocked = isDevotionalDayLocked(activeDay, lockOptions);

  const prevUnlockedDay = [...plan.days]
    .reverse()
    .find((d) => d.dayNumber < activeDay.dayNumber && !isDevotionalDayLocked(d, lockOptions));
  const nextUnlockedDay = plan.days.find(
    (d) => d.dayNumber > activeDay.dayNumber && !isDevotionalDayLocked(d, lockOptions)
  );

  const lockedCount = plan.days.filter((d) => isDevotionalDayLocked(d, lockOptions)).length;

  const answeredReflectionsCount = (activeDay.reflectionAnswers || []).filter(
    (ans) => typeof ans === 'string' && ans.trim().length > 0
  ).length;
  const totalReflectionsCount = activeDay.questions.length;

  const quizScore = scoreComprehensionQuiz(
    activeDay.comprehensionQuiz || [],
    (activeDay.quizAnswers || []).reduce<Record<number, number>>((acc, val, idx) => {
      if (val >= 0 && val <= 3) acc[idx] = val;
      return acc;
    }, {})
  );

  const proseSizeClass =
    fontSize === 'xlarge'
      ? 'text-[17.5px] sm:text-[19px] leading-[1.85]'
      : fontSize === 'large'
        ? 'text-[16.5px] sm:text-[17.5px] leading-[1.8]'
        : 'text-[15.5px] sm:text-[16.5px] leading-[1.78]';

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !onRefineDayWithAI) return;
    if (refineInstruction.trim().length < 2) {
      setRefineError('Describe cómo quieres adaptar este día.');
      return;
    }
    setRefineError(null);
    await onRefineDayWithAI(activeDay, refineInstruction.trim());
    setRefineInstruction('');
    setShowRefine(false);
  };

  const handleShareVerse = async () => {
    const shareText = `“${activeDay.keyVerseText}” — ${activeDay.keyVerseRef} (${plan.bibleVersion})\n\n${plan.title} · ${activeDay.dayLabel}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({ title: activeDay.keyVerseRef, text: shareText });
        return;
      }
    } catch {
      // User cancelled native share or share unavailable; fall back to clipboard.
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setVerseCopied(true);
      window.setTimeout(() => setVerseCopied(false), 2200);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <section className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-8 lg:py-10 space-y-5 sm:space-y-7">
      {/* Plan Header */}
      <div className="border-b border-[#E6E0D6] pb-4 sm:pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 sm:gap-6">
        <div className="space-y-2 max-w-3xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
            <span>{getFocusLabel(plan.focus)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{plan.estimatedMinutes} min/día</span>
            <span aria-hidden="true">·</span>
            <span>{plan.bibleVersion}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums font-medium text-[#234232]">
              {progress.completedCount} de {progress.totalCount} completados
            </span>
            {!canBypassLock && weekStatus === 'expired' ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#8C2D19] font-medium">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  Semana finalizada (Bloqueado)
                </span>
              </>
            ) : !canBypassLock && weekStatus === 'upcoming' ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#8C6D1F] font-medium">
                  <Clock className="w-3 h-3" aria-hidden="true" />
                  Inicia el lunes
                </span>
              </>
            ) : !canBypassLock && lockedCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-[#8C2D19] font-medium tabular-nums">
                  <Lock className="w-3 h-3" aria-hidden="true" />
                  {lockedCount} {lockedCount === 1 ? 'día bloqueado' : 'días bloqueados'}
                </span>
              </>
            ) : null}
            {canBypassLock && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${plan.published ? 'text-[#234232]' : 'text-[#8C6D1F]'}`}>
                  {plan.published ? 'Disponible para encargados' : 'Borrador privado'}
                </span>
              </>
            )}
          </div>
          <h1 className="font-editorial text-2xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
            {plan.title}
          </h1>
          {plan.subtitle && (
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              {plan.subtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenReminders}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium border border-[#D8D0C3] bg-white text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] transition-colors whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
            <span className="tabular-nums">
              {plan.reminder.enabled ? `Recordatorio ${plan.reminder.time}` : 'Recordatorio'}
            </span>
          </button>

          {canEditThisPlan && onTogglePublished && (
            <button
              type="button"
              disabled={isTogglingPublish}
              onClick={() => void onTogglePublished(plan)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                plan.published
                  ? 'border border-[#D8D0C3] bg-white text-[#1C1917] hover:bg-[#F3EFE6]'
                  : 'bg-[#234232] text-white hover:bg-[#1A3326]'
              }`}
            >
              {isTogglingPublish ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : plan.published ? (
                <EyeOff className="w-3.5 h-3.5 text-[#6B655E]" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{plan.published ? 'Ocultar de encargados' : 'Publicar a los encargados'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mobile & Tablet Horizontal Day Scroller (kept outside the 12-col desktop grid so it always spans full width) */}
      <div className="lg:hidden space-y-3" aria-label="Días del devocional semanal">
        <div className="flex items-center justify-between gap-2 text-xs text-[#6B655E]">
          <span className="whitespace-nowrap">Tu avance semanal</span>
          <span className="tabular-nums font-semibold text-[#234232] whitespace-nowrap">
            {progress.completedCount}/{progress.totalCount} días · {progress.percentage}%
          </span>
        </div>
        <div className="h-1.5 bg-[#E8E2D7] rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#234232] rounded-full"
            initial={false}
            animate={{ width: `${progress.percentage}%` }}
            transition={{ type: 'spring', stiffness: 240, damping: 28 }}
          />
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 sm:gap-2">
          {plan.days.map((day) => {
            const isSelected = !allDaysLocked && day.dayNumber === activeDay.dayNumber;
            const locked = isDevotionalDayLocked(day, lockOptions);
            const isToday = weekStatus === 'active' && day.dayNumber === currentWeekday;
            const weekdayLabel = getDevotionalWeekdayName(day.dayNumber);

            return (
              <button
                key={`mobile-day-${day.dayNumber}`}
                type="button"
                disabled={locked}
                onClick={() => {
                  if (locked) return;
                  onSelectDay(day.dayNumber);
                  setEditingDay(false);
                  setShowRefine(false);
                }}
                aria-current={isSelected ? 'step' : undefined}
                className={`min-w-0 min-h-[50px] px-2 py-1.5 sm:px-2.5 sm:py-2 rounded-xl border text-left transition-all active:scale-[0.97] flex flex-col justify-between gap-0.5 sm:gap-1 ${
                  locked
                    ? 'bg-[#F3EFE6]/70 border-[#E6E0D6] text-[#8C847A] opacity-65 cursor-not-allowed'
                    : isSelected
                      ? 'bg-[#234232] border-[#234232] text-white shadow-xs'
                      : day.completed
                        ? 'bg-[#ECF2ED] border-[#C3D7C7] text-[#1C1917]'
                        : 'bg-white border-[#E6E0D6] text-[#1C1917]'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] tabular-nums">
                  <span className={`font-semibold truncate ${isSelected ? 'text-white' : 'text-[#234232]'}`}>
                    {weekdayLabel.slice(0, 3)} · D{day.dayNumber}
                  </span>
                  {locked ? (
                    <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
                  ) : day.completed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  ) : isToday ? (
                    <span
                      className={`text-[10px] font-semibold shrink-0 ${
                        isSelected ? 'text-[#E9D18B]' : 'text-[#234232]'
                      }`}
                    >
                      Hoy
                    </span>
                  ) : null}
                </div>
                <span
                  className={`text-[11px] truncate block ${
                    isSelected ? 'text-white/90' : 'text-[#57534E]'
                  }`}
                >
                  {locked ? 'Bloqueado' : day.passageRef}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2-Column Workspace: Desktop Rail + Interactive Reading Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
        {/* Left Desktop Day Index Rail */}
        <aside className="hidden lg:block lg:col-span-3 space-y-3 lg:sticky lg:top-20" aria-label="Días del devocional semanal">
          <div className="flex items-center justify-between text-xs text-[#6B655E] px-1">
            <span>Tu avance semanal</span>
            <span className="tabular-nums font-semibold text-[#234232]">{progress.percentage}%</span>
          </div>
          <div className="h-1.5 bg-[#E8E2D7] rounded-full overflow-hidden">
            <motion.div
              className="h-full bg-[#234232] rounded-full"
              initial={false}
              animate={{ width: `${progress.percentage}%` }}
              transition={{ type: 'spring', stiffness: 240, damping: 28 }}
            />
          </div>

          {!canBypassLock && (
            <p className="text-[11px] text-[#6B655E] px-1 leading-relaxed">
              Cada día corresponde a su día de la semana (Lunes–Sábado). Al terminar el Día 6, el devocional semanal se bloquea automáticamente para todo el grupo.
            </p>
          )}

          <div className="grid grid-cols-1 gap-2 pt-1">
            {plan.days.map((day) => {
              const isSelected = !allDaysLocked && day.dayNumber === activeDay.dayNumber;
              const locked = isDevotionalDayLocked(day, lockOptions);
              const isToday = weekStatus === 'active' && day.dayNumber === currentWeekday;
              const weekdayLabel = getDevotionalWeekdayName(day.dayNumber);
              const wouldBeLockedForMembers = canBypassLock && !day.completed && day.dayNumber < currentWeekday;

              return (
                <motion.button
                  key={day.dayNumber}
                  type="button"
                  disabled={locked}
                  whileHover={!locked ? { x: 2 } : undefined}
                  whileTap={!locked ? { scale: 0.99 } : undefined}
                  onClick={() => {
                    if (locked) return;
                    onSelectDay(day.dayNumber);
                    setEditingDay(false);
                    setShowRefine(false);
                  }}
                  title={
                    locked
                      ? `Bloqueado: no completaste el devocional del ${weekdayLabel}`
                      : `Abrir ${day.dayLabel} (${weekdayLabel})`
                  }
                  aria-current={isSelected ? 'step' : undefined}
                  className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all flex items-center justify-between gap-2 ${
                    locked
                      ? 'bg-[#F3EFE6]/70 border-[#E6E0D6] text-[#8C847A] opacity-65 cursor-not-allowed'
                      : isSelected
                        ? 'bg-white border-[#234232] text-[#1C1917] shadow-xs'
                        : 'bg-white/50 border-transparent hover:border-[#D8D0C3] hover:bg-white text-[#57534E]'
                  }`}
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-medium text-[#6B655E] tabular-nums">
                      <span>
                        0{day.dayNumber} · {weekdayLabel}
                      </span>
                      {isToday && !locked && (
                        <span className="px-1.5 py-0.5 rounded bg-[#EBF3ED] text-[#234232] text-[10px] font-semibold">
                          Hoy
                        </span>
                      )}
                      {locked && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#FDF3F0] text-[#8C2D19] text-[10px] font-semibold">
                          Bloqueado
                        </span>
                      )}
                      {wouldBeLockedForMembers && (
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-[#FAF4E6] text-[#8C6D1F] text-[10px] font-medium">
                          Vencido (solo admin)
                        </span>
                      )}
                    </div>
                    <span className="block text-sm font-medium truncate text-[#1C1917]">
                      {locked ? 'Devocional cerrado por fecha' : day.title}
                    </span>
                    <span className="block text-[11px] text-[#8C847A] truncate">
                      {day.passageRef}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {locked ? (
                      <Lock
                        className="w-4 h-4 text-[#8C2D19]"
                        aria-label="Día bloqueado"
                      />
                    ) : (
                      <>
                        {day.highlighted && (
                          <Bookmark
                            className="w-3.5 h-3.5 text-[#A16207]"
                            aria-label="Versículo destacado"
                          />
                        )}
                        {day.completed && (
                          <CheckCircle2
                            className="w-4 h-4 text-[#234232]"
                            aria-label="Completado"
                          />
                        )}
                      </>
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </aside>

        {/* Right Reading Canvas */}
        <article
          ref={articleRef}
          className="lg:col-span-9 min-w-0 bg-white border border-[#E6E0D6] rounded-2xl overflow-x-clip shadow-2xs"
        >
          {allDaysLocked || activeDayIsLocked ? (
            <div className="p-6 sm:p-12 text-center space-y-5">
              <div className={`mx-auto w-14 h-14 rounded-2xl flex items-center justify-center ${
                weekStatus === 'upcoming'
                  ? 'bg-[#FAF4E6] text-[#8C6D1F]'
                  : 'bg-[#FDF3F0] text-[#8C2D19]'
              }`}>
                {weekStatus === 'upcoming' ? (
                  <Clock className="w-7 h-7" aria-hidden="true" />
                ) : (
                  <Lock className="w-7 h-7" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-2 max-w-lg mx-auto">
                <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917]">
                  {weekStatus === 'expired'
                    ? 'Devocional semanal bloqueado al término del Día 6'
                    : weekStatus === 'upcoming'
                      ? 'Este devocional inicia el lunes (Día 1)'
                      : allDaysLocked
                        ? 'Los devocionales anteriores ya se bloquearon'
                        : `${activeDay.dayLabel} (${getDevotionalWeekdayName(activeDay.dayNumber)}) bloqueado`}
                </h2>
                <p className="text-sm text-[#57534E] leading-relaxed">
                  {weekStatus === 'expired'
                    ? isAreaLeader
                      ? 'La semana de este devocional finalizó al término del sábado (Día 6), por lo que quedó bloqueado para ti y tu grupo. Elige un nuevo devocional para la nueva semana.'
                      : 'Este devocional llegó al término del Día 6 y se bloqueó automáticamente para tu grupo. Cuando tu encargado seleccione el nuevo devocional semanal, aparecerá aquí.'
                    : weekStatus === 'upcoming'
                      ? 'El encargado ya dejó elegido este devocional para la próxima semana. Estará disponible a partir del lunes.'
                      : allDaysLocked
                        ? 'Los días de esta semana pasaron sin completarse y se bloquearon automáticamente para mantener el ritmo diario del grupo.'
                        : 'Este devocional se bloqueó automáticamente porque no se completó en su día correspondiente.'}
                </p>
              </div>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                {weekStatus === 'expired' && isAreaLeader && onOpenAreaSelection && (
                  <button
                    type="button"
                    onClick={onOpenAreaSelection}
                    className="px-5 py-2.5 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
                  >
                    Elegir nuevo devocional
                  </button>
                )}
                <button
                  type="button"
                  onClick={onFallbackAction}
                  className={`px-5 py-2.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors ${
                    weekStatus === 'expired' && isAreaLeader && onOpenAreaSelection
                      ? 'border border-[#D8D0C3] bg-white text-[#1C1917] hover:bg-[#F3EFE6]'
                      : 'bg-[#234232] text-white hover:bg-[#1A3326]'
                  }`}
                >
                  Volver a Devocionales
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Sticky Reading Progress & Interactive Controls */}
              <div className="sticky top-14 md:top-16 z-20 bg-white/95 backdrop-blur-md border-b border-[#EFEAE0] rounded-t-2xl">
                <div className="h-1 bg-[#F2EDE4] rounded-t-2xl overflow-hidden">
                  <div
                    className="h-full bg-[#234232] transition-all duration-150"
                    style={{ width: `${scrollPercent}%` }}
                  />
                </div>
                <div className="px-3.5 sm:px-8 lg:px-10 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                  {/* Interactive Quick Section Chips */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => reflectionSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                      className="px-2.5 py-1 rounded-md bg-[#FAF8F4] hover:bg-[#F2EDE4] text-[#57534E] font-medium transition-colors"
                    >
                      Reflexión
                    </button>
                    {totalReflectionsCount > 0 && (
                      <button
                        type="button"
                        onClick={() => meditationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                          answeredReflectionsCount === totalReflectionsCount
                            ? 'bg-[#ECF2ED] text-[#234232]'
                            : 'bg-[#FAF8F4] hover:bg-[#F2EDE4] text-[#57534E]'
                        }`}
                      >
                        {answeredReflectionsCount === totalReflectionsCount && (
                          <Check className="w-3 h-3" aria-hidden="true" />
                        )}
                        <span>Meditar {answeredReflectionsCount}/{totalReflectionsCount}</span>
                      </button>
                    )}
                    {quizScore.totalCount > 0 && (
                      <button
                        type="button"
                        onClick={() => quizSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md font-medium transition-colors ${
                          quizScore.isComplete
                            ? 'bg-[#ECF2ED] text-[#234232]'
                            : 'bg-[#FAF8F4] hover:bg-[#F2EDE4] text-[#57534E]'
                        }`}
                      >
                        {quizScore.isComplete && <Check className="w-3 h-3" aria-hidden="true" />}
                        <span>Cuestionario {quizScore.answeredCount}/{quizScore.totalCount}</span>
                      </button>
                    )}
                  </div>

                  {/* Interactive Timer & Font Size */}
                  <div className="flex items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FAF8F4] border border-[#E6E0D6] text-[#1C1917] tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                      <span className="font-medium">{formatElapsedSeconds(timerSeconds)}</span>
                      <button
                        type="button"
                        onClick={() => setTimerRunning((v) => !v)}
                        aria-label={timerRunning ? 'Pausar temporizador' : 'Iniciar temporizador de lectura'}
                        className="p-0.5 rounded hover:bg-[#EAE4D9] text-[#234232]"
                      >
                        {timerRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                      </button>
                      {timerSeconds > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setTimerRunning(false);
                            setTimerSeconds(0);
                          }}
                          aria-label="Reiniciar temporizador"
                          className="p-0.5 rounded hover:bg-[#EAE4D9] text-[#6B655E]"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                      )}
                    </div>

                    <div
                      className="inline-flex items-center rounded-md border border-[#E6E0D6] bg-[#FAF8F4] p-0.5"
                      role="group"
                      aria-label="Tamaño de letra"
                    >
                      {(
                        [
                          { id: 'normal', label: 'A' },
                          { id: 'large', label: 'A+' },
                          { id: 'xlarge', label: 'A++' },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setFontSize(opt.id)}
                          aria-pressed={fontSize === opt.id}
                          title={`Tamaño de texto: ${opt.label}`}
                          className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors ${
                            fontSize === opt.id
                              ? 'bg-white text-[#234232] shadow-2xs'
                              : 'text-[#6B655E] hover:text-[#1C1917]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={`${plan.id}-day-${activeDay.dayNumber}`}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22, ease: 'easeOut' }}
                  className="p-4 sm:p-8 lg:p-10 space-y-6 sm:space-y-8"
                >
                  {/* Day Top Bar */}
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6B655E]">
                        <span>
                          {activeDay.dayLabel} ({getDevotionalWeekdayName(activeDay.dayNumber)}) · Lectura sugerida: {activeDay.passageRef}
                        </span>
                        {activeDay.dayNumber === currentWeekday && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 text-[#234232] font-semibold">
                              <TypeIcon className="w-3 h-3" aria-hidden="true" />
                              Lectura de hoy
                            </span>
                          </>
                        )}
                      </div>
                      {canEditContent && editingDay ? (
                        <input
                          type="text"
                          value={activeDay.title}
                          maxLength={140}
                          aria-label="Título del día"
                          onChange={(e) =>
                            onUpdateDayContent?.(activeDay.dayNumber, { title: e.target.value })
                          }
                          className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D8D0C3] rounded-lg px-3 py-1.5 w-full"
                        />
                      ) : (
                        <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] leading-snug">
                          {activeDay.title}
                        </h2>
                      )}
                    </div>

                    {canEditContent && (
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        {onOpenEditor && (
                          <button
                            type="button"
                            onClick={() => onOpenEditor(activeDay.dayNumber)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap"
                          >
                            <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Editor completo</span>
                          </button>
                        )}
                        {isAdmin && !isPastor && onRefineDayWithAI && (
                          <button
                            type="button"
                            onClick={() => setShowRefine((v) => !v)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] border border-[#E6E0D6] rounded-lg hover:text-[#1C1917] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
                          >
                            <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Adaptar con IA</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setEditingDay((v) => !v)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] border border-[#E6E0D6] rounded-lg hover:text-[#1C1917] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{editingDay ? 'Listo' : 'Edición rápida'}</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Inline AI Refine Form (Admin only, never Pastor) */}
                  {canEditContent && isAdmin && !isPastor && showRefine && (
                    <form
                      onSubmit={handleRefineSubmit}
                      className="bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg p-4 space-y-3"
                    >
                      <label
                        htmlFor="refine-day-input"
                        className="block text-xs font-medium text-[#1C1917]"
                      >
                        ¿Cómo quieres adaptar este día con IA para tu grupo?
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="refine-day-input"
                          type="text"
                          value={refineInstruction}
                          onChange={(e) => setRefineInstruction(e.target.value)}
                          maxLength={240}
                          placeholder="Ej. Enfócalo en jóvenes universitarios o en la vida familiar"
                          className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#DCD5C9] rounded-lg text-[#1C1917] focus:outline-none focus:border-[#234232]"
                        />
                        <button
                          type="submit"
                          disabled={isRefiningDay}
                          className="px-4 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 whitespace-nowrap shrink-0"
                        >
                          {isRefiningDay ? 'Adaptando...' : 'Aplicar cambio'}
                        </button>
                      </div>
                      {refineError && (
                        <p className="text-xs text-[#8C2D19]">{refineError}</p>
                      )}
                    </form>
                  )}

                  {/* Key Verse Block with Personal Highlight Controls */}
                  <div className="border-y border-[#E6E0D6] py-6 space-y-4">
                    <div
                      className={`rounded-xl transition-colors px-4 sm:px-6 py-4 sm:py-5 ${
                        activeDay.highlighted ? toneConfig.bg : 'bg-[#FAF8F4]'
                      }`}
                    >
                      {canEditContent && editingDay ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={activeDay.keyVerseRef}
                            maxLength={80}
                            aria-label="Cita del versículo clave"
                            onChange={(e) =>
                              onUpdateDayContent?.(activeDay.dayNumber, {
                                keyVerseRef: e.target.value,
                              })
                            }
                            className="w-full px-3 py-1.5 text-xs font-medium bg-white border border-[#D8D0C3] rounded-md"
                          />
                          <textarea
                            value={activeDay.keyVerseText}
                            maxLength={600}
                            rows={3}
                            aria-label="Texto del versículo clave"
                            onChange={(e) =>
                              onUpdateDayContent?.(activeDay.dayNumber, {
                                keyVerseText: e.target.value,
                              })
                            }
                            className="w-full px-3 py-2 font-editorial text-lg bg-white border border-[#D8D0C3] rounded-md"
                          />
                        </div>
                      ) : (
                        <blockquote className="space-y-2">
                          <p className="font-editorial italic text-lg sm:text-2xl text-[#1C1917] leading-relaxed">
                            “{activeDay.keyVerseText}”
                          </p>
                          <footer className="text-xs font-medium tracking-wide text-[#57534E]">
                            — {activeDay.keyVerseRef} ({plan.bibleVersion})
                          </footer>
                        </blockquote>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() =>
                            onUpdateDayProgress(activeDay.dayNumber, {
                              highlighted: !activeDay.highlighted,
                            })
                          }
                          aria-pressed={activeDay.highlighted}
                          className={`inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                            activeDay.highlighted
                              ? 'bg-[#234232] border-[#234232] text-white'
                              : 'bg-white border-[#D8D0C3] text-[#1C1917] hover:bg-[#FAF8F4]'
                          }`}
                        >
                          <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            {activeDay.highlighted ? 'Versículo destacado' : 'Destacar para mí'}
                          </span>
                        </motion.button>

                        <motion.button
                          type="button"
                          whileTap={{ scale: 0.97 }}
                          onClick={() => void handleShareVerse()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium rounded-lg border border-[#D8D0C3] bg-white text-[#57534E] hover:text-[#1C1917] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
                        >
                          {verseCopied ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                              <span className="text-[#234232]">Copiado</span>
                            </>
                          ) : (
                            <>
                              <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Compartir</span>
                            </>
                          )}
                        </motion.button>
                      </div>

                      {activeDay.highlighted && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#57534E]">
                          <span>Tono:</span>
                          {TONE_OPTIONS.map((tone) => (
                            <button
                              key={tone.id}
                              type="button"
                              onClick={() =>
                                onUpdateDayProgress(activeDay.dayNumber, {
                                  highlightTone: tone.id,
                                })
                              }
                              aria-label={`Color de resaltado ${tone.label}`}
                              aria-pressed={activeDay.highlightTone === tone.id}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[34px] rounded-md border text-xs transition-colors ${
                                activeDay.highlightTone === tone.id
                                  ? 'border-[#1C1917] text-[#1C1917] font-medium bg-[#FAF8F4]'
                                  : 'border-transparent hover:bg-[#FAF8F4]'
                              }`}
                            >
                              <span className={`w-2.5 h-2.5 rounded-full ${tone.swatch}`} />
                              <span>{tone.label}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Historical & Biblical Context */}
                  {(activeDay.passageContext || (canEditContent && editingDay)) && (
                    <div className="space-y-2.5 max-w-3xl">
                      <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                        Contexto histórico y bíblico
                      </h3>
                      {canEditContent && editingDay ? (
                        <textarea
                          value={activeDay.passageContext}
                          maxLength={1500}
                          rows={4}
                          aria-label="Contexto histórico y bíblico"
                          onChange={(e) =>
                            onUpdateDayContent?.(activeDay.dayNumber, {
                              passageContext: e.target.value,
                            })
                          }
                          placeholder="Contexto literario, audiencia original o término bíblico clave..."
                          className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-[#FAF8F4] border border-[#D8D0C3] rounded-lg"
                        />
                      ) : (
                        <p className="text-[15px] sm:text-base text-[#44403C] leading-[1.72] bg-[#FAF8F4] rounded-xl px-4 sm:px-5 py-3.5 border border-[#EFEAE0]">
                          {activeDay.passageContext}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Main Reflection Prose */}
                  <div ref={reflectionSectionRef} className="space-y-4 max-w-3xl scroll-mt-32">
                    <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                      Reflexión
                    </h3>
                    {canEditContent && editingDay ? (
                      <textarea
                        value={activeDay.reflection}
                        maxLength={6000}
                        rows={10}
                        aria-label="Reflexión del día"
                        onChange={(e) =>
                          onUpdateDayContent?.(activeDay.dayNumber, { reflection: e.target.value })
                        }
                        className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-[#FAF8F4] border border-[#D8D0C3] rounded-lg"
                      />
                    ) : (
                      <div className={`space-y-4 text-[#292524] ${proseSizeClass}`}>
                        {activeDay.reflection.split('\n\n').map((para, idx) => (
                          <p key={idx}>{para}</p>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Complementary Cross References */}
                  {activeDay.crossReferences && activeDay.crossReferences.length > 0 && (
                    <div className="space-y-2.5 max-w-3xl border-t border-[#F0ECE4] pt-5">
                      <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                        Pasajes complementarios
                      </h3>
                      <ul className="space-y-1.5 text-sm sm:text-[15px] text-[#44403C]">
                        {activeDay.crossReferences.map((ref, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span aria-hidden="true" className="text-[#8C847A] mt-0.5">
                              ·
                            </span>
                            <span className="leading-relaxed">{ref}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* 3 Reflection Questions with Private Answer Spaces */}
                  {activeDay.questions.length > 0 && (
                    <div ref={meditationSectionRef} className="space-y-4 pt-2 max-w-3xl scroll-mt-32">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                            Preguntas para meditar
                          </h3>
                          <span className="text-[11px] font-medium text-[#234232] tabular-nums">
                            {answeredReflectionsCount}/{totalReflectionsCount} respondidas en privado
                          </span>
                        </div>
                        <p className="text-xs text-[#8C847A]">
                          {isAdmin && !isPastor
                            ? 'Solo tú como administrador y cada miembro pueden ver estas respuestas (los encargados y pastores no tienen acceso).'
                            : 'Tus respuestas se mantienen privadas frente a otros miembros, encargados y pastores; solo tú y el administrador pueden verlas.'}
                        </p>
                      </div>
                      <ol className="space-y-4 text-sm sm:text-[15px] text-[#292524]">
                        {activeDay.questions.map((q, idx) => {
                          const currentAnswer = activeDay.reflectionAnswers?.[idx] || '';
                          const hasAnswer = currentAnswer.trim().length > 0;
                          const getPlaceholder = (i: number) => {
                            switch (i) {
                              case 0:
                                return '¿Qué verdad, promesa o principio bíblico te enseñó Dios hoy?...';
                              case 1:
                                return '¿En qué actitud, hábito o pensamiento te redarguyó o confrontó el texto?...';
                              case 2:
                                return '¿Qué corrección práctica o ajuste vas a realizar hoy con la ayuda de Dios?...';
                              default:
                                return 'Escribe tu respuesta personal aquí...';
                            }
                          };

                          return (
                            <li
                              key={idx}
                              className={`border rounded-xl p-3.5 sm:p-5 space-y-2.5 transition-colors ${
                                hasAnswer
                                  ? 'bg-[#F6FAF7] border-[#C3D7C7]'
                                  : 'bg-[#FAF8F4] border-[#E6E0D6]'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-start gap-2.5 sm:gap-3">
                                  <span className="font-semibold text-[#234232] tabular-nums shrink-0 mt-0.5">
                                    0{idx + 1}.
                                  </span>
                                  <span className="leading-relaxed font-medium text-[#1C1917]">{q}</span>
                                </div>
                                {hasAnswer && (
                                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#234232] shrink-0">
                                    <Check className="w-3 h-3" aria-hidden="true" />
                                    Guardado
                                  </span>
                                )}
                              </div>
                              <div className="pl-0 sm:pl-6 space-y-1">
                                <textarea
                                  value={currentAnswer}
                                  onChange={(e) => {
                                    const nextAnswers = [...(activeDay.reflectionAnswers || [])];
                                    nextAnswers[idx] = e.target.value;
                                    onUpdateDayProgress(activeDay.dayNumber, {
                                      reflectionAnswers: nextAnswers,
                                    });
                                  }}
                                  rows={3}
                                  maxLength={1000}
                                  placeholder={getPlaceholder(idx)}
                                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8D0C3] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232] focus:ring-1 focus:ring-[#234232]"
                                />
                                <div className="text-right text-[10px] text-[#8C847A] tabular-nums">
                                  {currentAnswer.length}/1000
                                </div>
                              </div>
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}

                  {/* 5-Question Comprehension Quiz */}
                  {activeDay.comprehensionQuiz && activeDay.comprehensionQuiz.length > 0 ? (
                    <div ref={quizSectionRef} className="scroll-mt-32 space-y-3">
                      <ComprehensionQuiz
                        quizKey={`${userScopeId}_${plan.id}_day_${activeDay.dayNumber}`}
                        questions={activeDay.comprehensionQuiz}
                        quizAnswers={activeDay.quizAnswers}
                        onQuizAnswersChange={(selections) => {
                          const nextQuizAnswers = recordToQuizAnswers(
                            selections,
                            activeDay.comprehensionQuiz.length
                          );
                          onUpdateDayProgress(activeDay.dayNumber, { quizAnswers: nextQuizAnswers });
                        }}
                      />
                      {isAdmin && !isPastor && activeDay.comprehensionQuiz.length < 5 && onRepairPlanQuizzes && (
                        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#FAF8F4] border border-[#E6E0D6] rounded-xl px-4 py-3 text-xs text-[#57534E]">
                          <span>
                            Este día tiene {activeDay.comprehensionQuiz.length} de 5 preguntas de comprensión.
                          </span>
                          <button
                            type="button"
                            disabled={isRepairingQuizzes}
                            onClick={() => void onRepairPlanQuizzes(plan.id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60"
                          >
                            {isRepairingQuizzes && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                            <span>{isRepairingQuizzes ? 'Generando...' : 'Completar 5 preguntas'}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    isAdmin && !isPastor && onRepairPlanQuizzes && (
                      <div
                        ref={quizSectionRef}
                        className="scroll-mt-32 rounded-xl border border-dashed border-[#D8D0C3] bg-[#FAF8F4] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1">
                          <h3 className="text-xs font-semibold text-[#1C1917] uppercase tracking-wider">
                            Cuestionario de comprensión pendiente
                          </h3>
                          <p className="text-xs text-[#57534E]">
                            Este día aún no tiene sus 5 preguntas de comprensión guardadas.
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={isRepairingQuizzes}
                          onClick={() => void onRepairPlanQuizzes(plan.id)}
                          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 shrink-0"
                        >
                          {isRepairingQuizzes && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
                          <span>{isRepairingQuizzes ? 'Generando preguntas...' : 'Generar 5 preguntas faltantes'}</span>
                        </button>
                      </div>
                    )
                  )}

                  {/* Prayer & Action Step */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#E6E0D6] pt-6">
                    <div className="space-y-2 bg-[#FAF8F4] rounded-xl p-4 border border-[#EFEAE0]">
                      <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                        Oración
                      </h3>
                      <p className="font-editorial italic text-base text-[#1C1917] leading-relaxed">
                        {activeDay.prayer}
                      </p>
                    </div>
                    <div className="space-y-2 bg-[#FAF8F4] rounded-xl p-4 border border-[#EFEAE0]">
                      <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                        Paso práctico para hoy
                      </h3>
                      <p className="text-sm text-[#292524] leading-relaxed">
                        {activeDay.actionStep}
                      </p>
                    </div>
                  </div>

                  {/* Personal Note (Strictly private to the current user) */}
                  <div className="space-y-2 border-t border-[#E6E0D6] pt-6">
                    <label
                      htmlFor={`personal-note-${activeDay.dayNumber}`}
                      className="block text-xs font-semibold text-[#6B655E]"
                    >
                      Tu nota personal (solo visible para ti)
                    </label>
                    <textarea
                      id={`personal-note-${activeDay.dayNumber}`}
                      value={activeDay.personalNote}
                      maxLength={600}
                      rows={3}
                      onChange={(e) =>
                        onUpdateDayProgress(activeDay.dayNumber, {
                          personalNote: e.target.value,
                        })
                      }
                      placeholder="Anota aquí lo que te llamó la atención, una oración o un compromiso para hoy..."
                      className="w-full px-4 py-3 text-sm bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232]"
                    />
                  </div>

                  {/* Completion Celebration & Next Day Prompt */}
                  <AnimatePresence>
                    {activeDay.completed && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4 }}
                        className="rounded-xl bg-[#ECF2ED] border border-[#C3D7C7] p-4 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="p-2 rounded-lg bg-[#234232] text-white shrink-0">
                            <Sparkles className="w-4 h-4" aria-hidden="true" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-[#1C1917]">
                              ¡Devocional del {getDevotionalWeekdayName(activeDay.dayNumber)} cumplido!
                            </p>
                            <p className="text-xs text-[#57534E]">
                              Este día permanecerá guardado y disponible para que lo consultes cuando quieras.
                            </p>
                          </div>
                        </div>
                        {nextUnlockedDay && (
                          <button
                            type="button"
                            onClick={() => onSelectDay(nextUnlockedDay.dayNumber)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
                          >
                            <span>Ir al {nextUnlockedDay.dayLabel}</span>
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Interactive Daily Checklist Summary */}
                  <div className="border-t border-[#E6E0D6] pt-6 space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          reflectionSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                        }
                        className="flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border border-[#C3D7C7] bg-[#F4F8F5] text-left text-xs transition-colors hover:bg-[#ECF2ED]"
                      >
                        <span className="font-medium text-[#1C1917]">1. Lectura</span>
                        <CheckCircle2 className="w-4 h-4 text-[#234232] shrink-0" aria-hidden="true" />
                      </button>

                      {totalReflectionsCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            meditationSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          }
                          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-left text-xs transition-colors ${
                            answeredReflectionsCount === totalReflectionsCount
                              ? 'border-[#C3D7C7] bg-[#F4F8F5] hover:bg-[#ECF2ED]'
                              : 'border-[#E6E0D6] bg-[#FAF8F4] hover:bg-[#F3EFE6]'
                          }`}
                        >
                          <span className="font-medium text-[#1C1917] tabular-nums">
                            2. Meditar ({answeredReflectionsCount}/{totalReflectionsCount})
                          </span>
                          {answeredReflectionsCount === totalReflectionsCount ? (
                            <CheckCircle2 className="w-4 h-4 text-[#234232] shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 text-[#6B655E] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      )}

                      {quizScore.totalCount > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            quizSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                          }
                          className={`flex items-center justify-between gap-2 px-3.5 py-2.5 min-h-[44px] rounded-xl border text-left text-xs transition-colors ${
                            quizScore.isComplete
                              ? 'border-[#C3D7C7] bg-[#F4F8F5] hover:bg-[#ECF2ED]'
                              : 'border-[#E6E0D6] bg-[#FAF8F4] hover:bg-[#F3EFE6]'
                          }`}
                        >
                          <span className="font-medium text-[#1C1917] tabular-nums">
                            3. Cuestionario ({quizScore.answeredCount}/{quizScore.totalCount})
                          </span>
                          {quizScore.isComplete ? (
                            <CheckCircle2 className="w-4 h-4 text-[#234232] shrink-0" aria-hidden="true" />
                          ) : (
                            <ArrowRight className="w-3.5 h-3.5 text-[#6B655E] shrink-0" aria-hidden="true" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Bottom Day Footer Controls */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.97 }}
                        onClick={() =>
                          onUpdateDayProgress(activeDay.dayNumber, {
                            completed: !activeDay.completed,
                          })
                        }
                        aria-pressed={activeDay.completed}
                        className={`w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
                          activeDay.completed
                            ? 'bg-[#ECF2ED] text-[#234232] border border-[#C3D7C7]'
                            : 'bg-[#234232] text-white hover:bg-[#1A3326] shadow-xs'
                        }`}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        <span>
                          {activeDay.completed ? 'Día completado' : 'Marcar como completado'}
                        </span>
                      </motion.button>

                      <div className="grid grid-cols-2 sm:flex items-center gap-2">
                        <button
                          type="button"
                          disabled={!prevUnlockedDay}
                          onClick={() => prevUnlockedDay && onSelectDay(prevUnlockedDay.dayNumber)}
                          className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 min-h-[44px] text-xs font-medium border border-[#D8D0C3] rounded-xl text-[#1C1917] hover:bg-[#FAF8F4] disabled:opacity-40 transition-colors whitespace-nowrap"
                        >
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                          <span>Anterior</span>
                        </button>
                        <button
                          type="button"
                          disabled={!nextUnlockedDay}
                          onClick={() => nextUnlockedDay && onSelectDay(nextUnlockedDay.dayNumber)}
                          className="inline-flex items-center justify-center gap-1 px-3.5 py-2.5 min-h-[44px] text-xs font-medium border border-[#D8D0C3] rounded-xl text-[#1C1917] hover:bg-[#FAF8F4] disabled:opacity-40 transition-colors whitespace-nowrap"
                        >
                          <span>Siguiente</span>
                          <ChevronRight className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                </motion.div>
              </AnimatePresence>
            </>
          )}
        </article>
      </div>
    </section>
  );
}
