import { useMemo, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type { ChurchArea, GroupDevotional, MemberComplianceSummary } from '../types/devotional';
import { downloadWeeklyReportPdf, type WeeklyReportEntry } from '../utils/weeklyReportPdf';

const REPORT_TIME_ZONE = 'America/Mexico_City';

function getLocalDate(date: Date): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: REPORT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const values: Record<string, string> = {};
  for (const part of parts) if (part.type !== 'literal') values[part.type] = part.value;
  return values.year + '-' + values.month + '-' + values.day;
}

function shiftDay(day: string, offset: number): string {
  const date = new Date(day + 'T12:00:00Z');
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function lastCompletedWeek() {
  const today = getLocalDate(new Date());
  const todayDate = new Date(today + 'T12:00:00Z');
  const dayOfWeek = todayDate.getUTCDay();
  const daysSinceMonday = (dayOfWeek + 6) % 7;
  const thisMonday = shiftDay(today, -daysSinceMonday);
  const start = shiftDay(thisMonday, -7);
  const end = shiftDay(start, 5);
  const format = (day: string) => new Date(day + 'T12:00:00Z').toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return { start, end, label: format(start) + '–' + format(end) };
}

function isWithinWeek(timestamp: string | undefined, start: string, end: string): boolean {
  if (!timestamp) return false;
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return false;
  const localDate = getLocalDate(date);
  return localDate >= start && localDate <= end;
}

function buildEntries(
  summaries: MemberComplianceSummary[],
  plans: GroupDevotional[],
  areas: ChurchArea[],
  start: string,
  end: string,
): WeeklyReportEntry[] {
  const publishedPlans = plans.filter((plan) => plan.published);
  return summaries.flatMap(({ member, progressByPlanId }) => {
    const area = areas.find((item) => item.id === member.areaId) || areas.find((item) => item.leaderUid === member.uid);
    const assignedId = area?.assignedDevotionalId || '';
    const activePlan = publishedPlans.find((plan) => plan.id === assignedId);
    const plansWithActivity = publishedPlans.filter((plan) => {
      const progress = progressByPlanId[plan.id];
      if (!progress) return false;
      return progress.days.some((day) =>
        isWithinWeek(day.completedAt, start, end) ||
        isWithinWeek(day.reflectionCompletedAt, start, end) ||
        (day.quizAnsweredAt || []).some((answerAt) => isWithinWeek(answerAt, start, end))
      );
    });
    const relevantPlanMap = new Map<string, GroupDevotional>(
      [...plansWithActivity, ...(activePlan ? [activePlan] : [])].map((plan) => [plan.id, plan] as const)
    );
    const relevantPlans = Array.from(relevantPlanMap.values());

    if (relevantPlans.length === 0) {
      return [{
        memberName: member.displayName,
        areaName: area?.name || 'Sin área',
        accessStatus: member.active ? 'Acceso activo' : 'Acceso pausado',
        planTitle: 'Sin devocional asignado',
        completedDays: [],
        meditationCompleted: 0,
        meditationTotal: 0,
        comprehensionCorrect: 0,
        comprehensionAnswered: 0,
      }];
    }

    return relevantPlans.map((plan) => {
      const progress = progressByPlanId[plan.id];
      const completedDays: WeeklyReportEntry['completedDays'] = [];
      let meditationCompleted = 0;
      let meditationTotal = 0;
      let comprehensionCorrect = 0;
      let comprehensionAnswered = 0;

      for (const day of plan.days.slice(0, 6)) {
        const state = progress?.days.find((item) => item.dayNumber === day.dayNumber);
        if (state?.completed && isWithinWeek(state.completedAt, start, end)) {
          const dateLabel = new Date(state.completedAt as string).toLocaleDateString('es-MX', {
            weekday: 'short',
            day: 'numeric',
            month: 'short',
            timeZone: REPORT_TIME_ZONE,
          });
          completedDays.push({ dayNumber: day.dayNumber, title: day.title || 'Lectura', dateLabel });
        }

        if (day.questions.length > 0) {
          meditationTotal += 1;
          if (state?.reflectionCompleted && isWithinWeek(state.reflectionCompletedAt, start, end)) {
            meditationCompleted += 1;
          }
        }

        day.comprehensionQuiz.forEach((question, index) => {
          const answer = state?.quizAnswers[index] ?? -1;
          const answerAt = state?.quizAnsweredAt?.[index];
          if (answer >= 0 && isWithinWeek(answerAt, start, end)) {
            comprehensionAnswered += 1;
            if (answer === question.correctIndex) comprehensionCorrect += 1;
          }
        });
      }

      return {
        memberName: member.displayName,
        areaName: area?.name || 'Sin área',
        accessStatus: member.active ? 'Acceso activo' : 'Acceso pausado',
        planTitle: plan.title,
        completedDays,
        meditationCompleted,
        meditationTotal,
        comprehensionCorrect,
        comprehensionAnswered,
      };
    });
  }).sort((left, right) =>
    left.areaName.localeCompare(right.areaName, 'es') || left.memberName.localeCompare(right.memberName, 'es')
  );
}

interface WeeklyReportDownloadProps {
  summaries: MemberComplianceSummary[];
  devotionals: GroupDevotional[];
  areas: ChurchArea[];
  title: string;
  isLoading: boolean;
}

export function WeeklyReportDownload({
  summaries,
  devotionals,
  areas,
  title,
  isLoading,
}: WeeklyReportDownloadProps) {
  const [isPreparing, setIsPreparing] = useState(false);
  const week = useMemo(() => lastCompletedWeek(), []);
  const entries = useMemo(
    () => buildEntries(summaries, devotionals, areas, week.start, week.end),
    [summaries, devotionals, areas, week.start, week.end],
  );

  const handleDownload = () => {
    setIsPreparing(true);
    try {
      downloadWeeklyReportPdf({
        title,
        periodLabel: 'Semana del ' + week.label,
        fileDate: week.start,
        entries,
      });
    } finally {
      window.setTimeout(() => setIsPreparing(false), 400);
    }
  };

  return (
    <button
      type="button"
      onClick={handleDownload}
      disabled={isLoading || isPreparing}
      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 transition-colors whitespace-nowrap"
      aria-label={'Descargar reporte PDF de ' + week.label}
    >
      {isPreparing ? (
        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
      ) : (
        <Download className="w-4 h-4" aria-hidden="true" />
      )}
      <span>Descargar reporte PDF · {week.label}</span>
    </button>
  );
}
