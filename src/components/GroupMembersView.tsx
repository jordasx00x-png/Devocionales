import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  CheckSquare,
  Eye,
  Loader2,
  MessageSquareQuote,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  UserX,
  X,
  XCircle,
} from 'lucide-react';
import type { ChurchArea, GroupDevotional, GroupMemberRecord, MemberComplianceSummary } from '../types/devotional';
import { WeeklyReportDownload } from './WeeklyReportDownload';
import { summarizeMemberPlanMeditations, summarizeMemberPlanQuiz } from '../utils/planLogic';

interface GroupMembersViewProps {
  summaries: MemberComplianceSummary[];
  devotionals: GroupDevotional[];
  reportDevotionals?: GroupDevotional[];
  areas?: ChurchArea[];
  isAdmin?: boolean;
  isPastor?: boolean;
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onToggleMemberActive?: (uid: string, nextActive: boolean) => Promise<void>;
  onDeleteMember?: (uid: string) => Promise<void>;
  onRepairPlanQuizzes?: (planId: string) => Promise<void>;
  repairingPlanId?: string | null;
  title?: string;
  description?: string;
}

export function GroupMembersView({
  summaries,
  devotionals,
  reportDevotionals = [],
  areas = [],
  isAdmin = false,
  isPastor = false,
  isLoading,
  onRefresh,
  onToggleMemberActive,
  onDeleteMember,
  onRepairPlanQuizzes,
  repairingPlanId = null,
  title = 'Miembros del grupo',
  description = 'Revisa el avance de los miembros.',
}: GroupMembersViewProps) {
  const canViewAllAreas = isAdmin || isPastor;
  const canViewMeditation = isAdmin && !isPastor;
  const publishedPlans = devotionals.filter((d) => isAdmin || d.published);
  const [searchQuery, setSearchQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'paused'>('all');
  const [memberToDelete, setMemberToDelete] = useState<GroupMemberRecord | null>(null);
  const [deletingMemberUid, setDeletingMemberUid] = useState<string | null>(null);
  const [selectedAuditRef, setSelectedAuditRef] = useState<{
    memberUid: string;
    planId: string;
  } | null>(null);
  const [modalTab, setModalTab] = useState<'comprehension' | 'meditation'>('comprehension');
  const autoRepairedPlansRef = useRef<Set<string>>(new Set());
  const reportPlanList = reportDevotionals.length > 0 ? reportDevotionals : devotionals;

  const selectedAudit = useMemo(() => {
    if (!selectedAuditRef) return null;
    const summary = summaries.find((s) => s.member.uid === selectedAuditRef.memberUid);
    const plan = publishedPlans.find((p) => p.id === selectedAuditRef.planId);
    if (!summary || !plan) return null;

    const progress = summary.progressByPlanId[plan.id];
    const privateReflections = canViewMeditation ? summary.privateReflectionsByPlanId?.[plan.id] : undefined;
    const audit = summarizeMemberPlanQuiz(plan, progress);
    const meditationAudit = canViewMeditation
      ? summarizeMemberPlanMeditations(plan, privateReflections)
      : null;
    const hasMissingDayQuizzes = audit.days.some((d) => d.totalCount < 5);

    return {
      memberUid: summary.member.uid,
      memberName: summary.member.displayName,
      planId: plan.id,
      planTitle: plan.title,
      audit,
      meditationAudit,
      hasMissingDayQuizzes,
    };
  }, [selectedAuditRef, summaries, publishedPlans, canViewMeditation]);

  useEffect(() => {
    if (!canViewMeditation) {
      setModalTab('comprehension');
    }
  }, [canViewMeditation]);

  // Automatically repair plans whose days are missing comprehension questions (Admin only, never Pastor)
  useEffect(() => {
    if (!canViewMeditation || !selectedAudit || !onRepairPlanQuizzes) return;
    if (selectedAudit.hasMissingDayQuizzes && !autoRepairedPlansRef.current.has(selectedAudit.planId)) {
      autoRepairedPlansRef.current.add(selectedAudit.planId);
      void onRepairPlanQuizzes(selectedAudit.planId);
    }
  }, [canViewMeditation, selectedAudit, onRepairPlanQuizzes]);

  const enrichedSummaries = useMemo(() => {
    return summaries.map((entry) => {
      const memberArea =
        areas.find((item) => item.id === entry.member.areaId) ||
        areas.find((item) => item.leaderUid === entry.member.uid);
      const assignedDevotionalId = memberArea?.assignedDevotionalId || '';
      const assignedPlans = assignedDevotionalId
        ? publishedPlans.filter((plan) => plan.id === assignedDevotionalId)
        : [];
      const totalDaysTarget = assignedPlans.reduce(
        (sum, plan) => sum + (plan.days.length || 6),
        0
      );
      const totalCompletedDays = assignedPlans.reduce((sum, plan) => {
        const prog = entry.progressByPlanId[plan.id];
        return sum + (prog?.completedCount ?? 0);
      }, 0);

      let quizCorrect = 0;
      let quizTotal = 0;
      for (const plan of assignedPlans) {
        const quizSummary = summarizeMemberPlanQuiz(plan, entry.progressByPlanId[plan.id]);
        quizCorrect += quizSummary.correctCount;
        quizTotal += quizSummary.totalQuestions;
      }

      return {
        ...entry,
        memberArea,
        assignedDevotionalId,
        assignedPlans,
        totalDaysTarget,
        totalCompletedDays,
        quizCorrect,
        quizTotal,
      };
    });
  }, [summaries, areas, publishedPlans]);

  const kpiStats = useMemo(() => {
    const totalMembers = enrichedSummaries.length;
    const activeMembers = enrichedSummaries.filter((s) => s.member.active).length;
    const completedDaysSum = enrichedSummaries.reduce((acc, s) => acc + s.totalCompletedDays, 0);
    const totalDaysTargetSum = enrichedSummaries.reduce((acc, s) => acc + s.totalDaysTarget, 0);
    const totalQuizCorrect = enrichedSummaries.reduce((acc, s) => acc + s.quizCorrect, 0);
    const totalQuizQuestions = enrichedSummaries.reduce((acc, s) => acc + s.quizTotal, 0);
    const quizAveragePct =
      totalQuizQuestions > 0 ? Math.round((totalQuizCorrect / totalQuizQuestions) * 100) : 0;
    return {
      totalMembers,
      activeMembers,
      completedDaysSum,
      totalDaysTargetSum,
      quizAveragePct,
    };
  }, [enrichedSummaries]);

  const hasUnassignedMembers = useMemo(
    () => enrichedSummaries.some((s) => !s.memberArea),
    [enrichedSummaries]
  );

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return enrichedSummaries.filter((s) => {
      if (statusFilter === 'active' && !s.member.active) return false;
      if (statusFilter === 'paused' && s.member.active) return false;
      if (areaFilter === 'unassigned' && s.memberArea) return false;
      if (areaFilter !== 'all' && areaFilter !== 'unassigned' && s.memberArea?.id !== areaFilter) {
        return false;
      }
      if (q) {
        const nameMatch = s.member.displayName.toLowerCase().includes(q);
        const areaMatch = s.memberArea?.name.toLowerCase().includes(q) ?? false;
        if (!nameMatch && !areaMatch) return false;
      }
      return true;
    });
  }, [enrichedSummaries, searchQuery, areaFilter, statusFilter]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E0D6] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
            {title}
          </h1>
          <p className="text-sm text-[#57534E]">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WeeklyReportDownload
            summaries={summaries}
            devotionals={reportPlanList}
            areas={areas}
            title={canViewAllAreas ? 'Fuego Nuevo · Reporte general' : 'Fuego Nuevo · ' + title}
            isLoading={isLoading}
          />
          <button
            type="button"
            onClick={() => void onRefresh()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-[#D8D0C3] bg-white text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>Actualizar lista</span>
          </button>
        </div>
      </div>

      {summaries.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-12 text-center space-y-3">
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
            Aún no hay miembros registrados
          </h2>
          <p className="text-sm text-[#57534E] max-w-md mx-auto">
            Cuando las personas de tu grupo inicien sesión con Google para leer los devocionales publicados, aparecerán aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* KPI Summary Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            {[
              {
                label: 'Total miembros',
                value: String(kpiStats.totalMembers),
                sub: `${areas.length} ${areas.length === 1 ? 'grupo' : 'grupos'}`,
                icon: Users,
              },
              {
                label: 'Acceso activo',
                value: String(kpiStats.activeMembers),
                sub: `${kpiStats.totalMembers - kpiStats.activeMembers} pausados`,
                icon: UserCheck,
              },
              {
                label: 'Días cumplidos',
                value: String(kpiStats.completedDaysSum),
                sub:
                  kpiStats.totalDaysTargetSum > 0
                    ? `de ${kpiStats.totalDaysTargetSum} programados`
                    : 'Sin plan asignado aún',
                icon: CheckSquare,
              },
              {
                label: 'Promedio aciertos',
                value: `${kpiStats.quizAveragePct}%`,
                sub: 'En cuestionarios',
                icon: Award,
              },
            ].map((stat, idx) => {
              const Icon = stat.icon;
              return (
                <motion.div
                  key={stat.label}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22, delay: idx * 0.04 }}
                  whileHover={{ y: -2 }}
                  className="bg-white border border-[#E6E0D6] rounded-xl p-4 flex items-start justify-between gap-3 shadow-2xs"
                >
                  <div className="space-y-1 min-w-0">
                    <span className="text-xs font-medium text-[#6B655E] block truncate">
                      {stat.label}
                    </span>
                    <span className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] tabular-nums block">
                      {stat.value}
                    </span>
                    <span className="text-[11px] text-[#8C847A] block truncate">{stat.sub}</span>
                  </div>
                  <div className="p-2 rounded-lg bg-[#F4F7F5] text-[#234232] shrink-0">
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </div>
                </motion.div>
              );
            })}
          </div>

          {/* Search & Interactive Filters */}
          <div className="flex flex-col gap-3 bg-white border border-[#E6E0D6] rounded-xl p-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1 max-w-md">
                <Search
                  className="w-4 h-4 text-[#8C847A] absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar miembro o grupo por nombre..."
                  aria-label="Buscar miembro o grupo"
                  className="w-full pl-10 pr-4 py-2 text-sm bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232] focus:bg-white transition-colors"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg w-full sm:w-auto">
                {(
                  [
                    { id: 'all', label: 'Todos' },
                    { id: 'active', label: 'Activos' },
                    { id: 'paused', label: 'Pausados' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStatusFilter(st.id)}
                    aria-pressed={statusFilter === st.id}
                    className={`flex-1 sm:flex-initial px-3 py-2 min-h-[38px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      statusFilter === st.id
                        ? 'bg-white text-[#1C1917] shadow-xs'
                        : 'text-[#57534E] hover:text-[#1C1917]'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            {(areas.length > 1 || (canViewAllAreas && areas.length > 0)) && (
              <div className="flex items-center gap-1.5 pt-2 border-t border-[#F0EBE1] overflow-x-auto no-scrollbar sm:flex-wrap">
                <span className="text-[11px] font-medium text-[#6B655E] mr-1 shrink-0">Grupo:</span>
                <button
                  type="button"
                  onClick={() => setAreaFilter('all')}
                  className={`px-3 py-1.5 min-h-[34px] text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    areaFilter === 'all'
                      ? 'bg-[#234232] text-white font-medium'
                      : 'bg-[#FAF8F4] text-[#57534E] hover:text-[#1C1917] border border-[#E6E0D6]'
                  }`}
                >
                  Todos ({enrichedSummaries.length})
                </button>
                {areas.map((area) => {
                  const count = enrichedSummaries.filter((s) => s.memberArea?.id === area.id).length;
                  return (
                    <button
                      key={area.id}
                      type="button"
                      onClick={() => setAreaFilter(area.id)}
                      className={`px-3 py-1.5 min-h-[34px] text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        areaFilter === area.id
                          ? 'bg-[#234232] text-white font-medium'
                          : 'bg-[#FAF8F4] text-[#57534E] hover:text-[#1C1917] border border-[#E6E0D6]'
                      }`}
                    >
                      {area.name} ({count})
                    </button>
                  );
                })}
                {hasUnassignedMembers && (
                  <button
                    type="button"
                    onClick={() => setAreaFilter('unassigned')}
                    className={`px-3 py-1.5 min-h-[34px] text-xs rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      areaFilter === 'unassigned'
                        ? 'bg-[#234232] text-white font-medium'
                        : 'bg-[#FAF8F4] text-[#57534E] hover:text-[#1C1917] border border-[#E6E0D6]'
                    }`}
                  >
                    Sin grupo
                  </button>
                )}
              </div>
            )}
          </div>

          {filteredSummaries.length === 0 ? (
            <div className="bg-white border border-[#E6E0D6] rounded-xl p-10 text-center space-y-2">
              <p className="font-editorial text-xl text-[#1C1917]">
                No hay miembros con los filtros actuales
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setAreaFilter('all');
                  setStatusFilter('all');
                }}
                className="text-xs font-medium text-[#234232] underline underline-offset-2 hover:text-[#1A3326]"
              >
                Limpiar filtros
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredSummaries.map(
                (
                  {
                    member,
                    progressByPlanId,
                    memberArea,
                    assignedDevotionalId,
                    assignedPlans,
                    totalDaysTarget,
                    totalCompletedDays,
                  },
                  idx
                ) => (
                  <motion.div
                    key={member.uid}
                    layout
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, delay: Math.min(idx * 0.03, 0.2) }}
                    className="bg-white border border-[#E6E0D6] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6 hover:border-[#D8D0C3] transition-colors"
                  >
                    <div className="space-y-3 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-3">
                        <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                          {member.displayName}
                        </h2>
                        {memberArea && (
                          <>
                            <span className="text-xs text-[#6B655E]" aria-hidden="true">·</span>
                            <span className="text-xs font-medium text-[#57534E]">
                              {memberArea.name}
                            </span>
                          </>
                        )}
                        <span className="text-xs text-[#6B655E]" aria-hidden="true">·</span>
                        <span
                          className={`text-xs font-medium ${
                            member.active ? 'text-[#234232]' : 'text-[#8C2D19]'
                          }`}
                        >
                          {member.active ? 'Acceso activo' : 'Acceso pausado'}
                        </span>
                        {totalDaysTarget > 0 && (
                          <>
                            <span className="text-xs text-[#6B655E]" aria-hidden="true">·</span>
                            <span className="text-xs text-[#57534E] tabular-nums">
                              {totalCompletedDays} de {totalDaysTarget} días cumplidos
                            </span>
                          </>
                        )}
                      </div>

                      {assignedPlans.length > 0 ? (
                        <div className={`grid gap-3 pt-1 ${assignedPlans.length > 1 ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1'}`}>
                          {assignedPlans.map((plan) => {
                            const prog = progressByPlanId[plan.id];
                            const refl = canViewMeditation ? summaries.find((s) => s.member.uid === member.uid)?.privateReflectionsByPlanId?.[plan.id] : undefined;
                            const done = prog?.completedCount ?? 0;
                            const total = plan.days.length || 6;
                            const pct = Math.round((done / total) * 100);
                            const quizSummary = summarizeMemberPlanQuiz(plan, prog);
                            const meditationSummary = canViewMeditation ? summarizeMemberPlanMeditations(plan, refl) : null;
                            const missingQuestionsCount = quizSummary.days.filter((d) => d.totalCount < 5).length;
                            const isRepairingThisPlan = repairingPlanId === plan.id;
                            return (
                              <div
                                key={plan.id}
                                className="bg-[#FAF8F4] border border-[#EAE5DC] rounded-lg px-3.5 py-2.5 space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2 text-xs">
                                  <span className="font-medium text-[#1C1917] truncate">
                                    {plan.title}
                                  </span>
                                  <span className="text-[#57534E] tabular-nums shrink-0">
                                    {done}/{total} días
                                  </span>
                                </div>
                                <div className="h-1.5 bg-[#E6E0D6] rounded-full overflow-hidden">
                                  <motion.div
                                    className="h-full bg-[#234232]"
                                    initial={{ width: 0 }}
                                    animate={{ width: `${pct}%` }}
                                    transition={{ duration: 0.4, ease: 'easeOut' }}
                                  />
                                </div>
                                {!isPastor && plan.days.some((day) => day.questions.length > 0) && (
                                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#57534E]">
                                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                                      <span>Para meditar:</span>
                                      {plan.days.filter((day) => day.questions.length > 0).map((day) => {
                                        const answeredInProg = Boolean(prog?.days.find((entry) => entry.dayNumber === day.dayNumber)?.reflectionCompleted);
                                        const answeredInRefl = Boolean(meditationSummary?.days.find((d) => d.dayNumber === day.dayNumber)?.answeredCount);
                                        const answered = answeredInProg || answeredInRefl;
                                        return (
                                          <span
                                            key={day.dayNumber}
                                            className={answered ? 'inline-flex items-center gap-1 text-[#234232] font-medium' : 'text-[#8A8176]'}
                                            aria-label={`Día ${day.dayNumber}: ${answered ? 'respondidas' : 'pendientes'}`}
                                          >
                                            {answered && <Check className="w-3 h-3" aria-hidden="true" />}
                                            Día {day.dayNumber}
                                          </span>
                                        );
                                      })}
                                    </div>
                                    {canViewMeditation && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setModalTab('meditation');
                                          setSelectedAuditRef({
                                            memberUid: member.uid,
                                            planId: plan.id,
                                          });
                                        }}
                                        className="inline-flex items-center gap-1 text-[#234232] hover:text-[#1A3326] font-medium shrink-0 underline decoration-[#A8C5B5] underline-offset-2"
                                      >
                                        <MessageSquareQuote className="w-3 h-3" aria-hidden="true" />
                                        <span>Ver meditación</span>
                                      </button>
                                    )}
                                  </div>
                                )}
                                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] text-[#57534E]">
                                  <span className="truncate">
                                    Cuestionario: <strong className="font-medium text-[#1C1917]">{quizSummary.correctCount}/{quizSummary.totalQuestions}</strong> aciertos
                                  </span>
                                  <div className="flex items-center gap-3 shrink-0">
                                    {canViewMeditation && missingQuestionsCount > 0 && onRepairPlanQuizzes && (
                                      <button
                                        type="button"
                                        disabled={isRepairingThisPlan}
                                        onClick={() => void onRepairPlanQuizzes(plan.id)}
                                        className="inline-flex items-center gap-1 text-[#8C5A19] hover:text-[#6B4310] font-medium disabled:opacity-60"
                                      >
                                        {isRepairingThisPlan && <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />}
                                        <span>{isRepairingThisPlan ? 'Completando…' : 'Completar preguntas'}</span>
                                      </button>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setModalTab('comprehension');
                                        setSelectedAuditRef({
                                          memberUid: member.uid,
                                          planId: plan.id,
                                        });
                                      }}
                                      className="inline-flex items-center gap-1 text-[#234232] hover:text-[#1A3326] font-medium shrink-0 underline decoration-[#A8C5B5] underline-offset-2"
                                    >
                                      <Eye className="w-3 h-3" aria-hidden="true" />
                                      <span>{canViewAllAreas ? 'Ver comprensión' : 'Ver respuestas'}</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : !memberArea ? (
                        <p className="text-xs text-[#6B655E]">
                          Sin grupo asignado. Asigna este miembro a un grupo en Configuración para seguir el devocional elegido por su encargado.
                        </p>
                      ) : !assignedDevotionalId ? (
                        <p className="text-xs text-[#6B655E]">
                          El encargado de <strong className="font-medium text-[#1C1917]">{memberArea.name}</strong> aún no ha asignado un devocional para su grupo.
                        </p>
                      ) : (
                        <p className="text-xs text-[#6B655E]">
                          El devocional asignado a <strong className="font-medium text-[#1C1917]">{memberArea.name}</strong> no está disponible actualmente.
                        </p>
                      )}
                    </div>

                    {onToggleMemberActive && (
                      <div className="shrink-0 flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onToggleMemberActive && void onToggleMemberActive(member.uid, !member.active)}
                          className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                            member.active
                              ? 'border-[#D8D0C3] bg-white text-[#57534E] hover:text-[#8C2D19] hover:border-[#ECCBC2]'
                              : 'border-[#234232] bg-[#234232] text-white hover:bg-[#1A3326]'
                          }`}
                        >
                          {member.active ? (
                            <>
                              <UserX className="w-4 h-4" aria-hidden="true" />
                              <span>Pausar acceso</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-4 h-4" aria-hidden="true" />
                              <span>Reactivar acceso</span>
                            </>
                          )}
                        </button>
                        {onDeleteMember && (
                          <button
                            type="button"
                            onClick={() => setMemberToDelete(member)}
                            className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-xs sm:text-sm font-medium rounded-lg border border-[#ECCBC2] bg-white text-[#8C2D19] hover:bg-[#FDF3F0] transition-colors whitespace-nowrap"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Eliminar miembro</span>
                          </button>
                        )}
                      </div>
                    )}
                  </motion.div>
                )
              )}
            </div>
          )}
        </div>
      )}

      <AnimatePresence>
        {memberToDelete && onDeleteMember && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-member-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
            onClick={() => deletingMemberUid !== memberToDelete.uid && setMemberToDelete(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E6E0D6] space-y-5"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-2">
                  <h3 id="delete-member-title" className="font-editorial text-xl font-medium text-[#1C1917]">
                    ¿Eliminar a {memberToDelete.displayName}?
                  </h3>
                  <p className="text-sm text-[#57534E]">
                    Se quitará de la lista y se bloqueará su acceso. Si es encargado, también se retirará de su área. Su progreso e historial se conservarán.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={deletingMemberUid === memberToDelete.uid}
                  onClick={() => setMemberToDelete(null)}
                  aria-label="Cerrar ventana"
                  className="p-1.5 text-[#8C847A] hover:text-[#1C1917] rounded-lg hover:bg-[#F5F2EC] transition-colors disabled:opacity-50"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex justify-end gap-3 pt-1">
                <button
                  type="button"
                  disabled={deletingMemberUid === memberToDelete.uid}
                  onClick={() => setMemberToDelete(null)}
                  className="px-4 py-2.5 min-h-[44px] text-sm font-medium border border-[#D8D0C3] rounded-lg text-[#57534E] hover:bg-[#F5F2EC] disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingMemberUid === memberToDelete.uid}
                  onClick={async () => {
                    setDeletingMemberUid(memberToDelete.uid);
                    try {
                      await onDeleteMember(memberToDelete.uid);
                      setMemberToDelete(null);
                    } catch {
                      // The parent displays the save error.
                    } finally {
                      setDeletingMemberUid(null);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium bg-[#8C2D19] text-white rounded-lg hover:bg-[#702414] disabled:opacity-60"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  {deletingMemberUid === memberToDelete.uid ? 'Eliminando…' : 'Eliminar miembro'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {selectedAudit && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="audit-modal-title"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/40 backdrop-blur-xs"
            onClick={() => setSelectedAuditRef(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.98, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.98, y: 20 }}
              transition={{ duration: 0.18 }}
              className="bg-white rounded-t-3xl sm:rounded-2xl max-w-2xl w-full max-h-[90vh] sm:max-h-[85vh] flex flex-col shadow-xl border border-[#E6E0D6] overflow-hidden"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="sm:hidden w-10 h-1 bg-[#D8D0C3] rounded-full mx-auto mt-2.5 shrink-0" aria-hidden="true" />
              <div className="shrink-0 flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-[#E6E0D6]">
                <div>
                  <h3 id="audit-modal-title" className="font-editorial text-xl sm:text-2xl font-medium text-[#1C1917]">
                    {canViewMeditation ? 'Respuestas del miembro' : 'Cuestionarios de comprensión'}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
                    Lector: <strong className="text-[#1C1917]">{selectedAudit.memberName}</strong> · Plan: {selectedAudit.planTitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedAuditRef(null)}
                  className="p-1.5 text-[#57534E] hover:text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] transition-colors shrink-0"
                  aria-label="Cerrar ventana"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              {canViewMeditation && (
                <div className="shrink-0 px-5 sm:px-6 py-3 border-b border-[#E6E0D6] bg-[#F5F1E9] grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalTab('comprehension')}
                    aria-pressed={modalTab === 'comprehension'}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                      modalTab === 'comprehension'
                        ? 'bg-[#234232] border-[#234232] text-white shadow-sm'
                        : 'bg-white border-[#E6E0D6] text-[#1C1917] hover:border-[#C5BDB0] hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${
                          modalTab === 'comprehension'
                            ? 'bg-white/15 text-white'
                            : 'bg-[#F4F7F5] text-[#234232]'
                        }`}
                      >
                        <BookOpen className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs sm:text-sm font-semibold truncate">
                          Cuestionario de comprensión
                        </span>
                        <span
                          className={`block text-[11px] truncate ${
                            modalTab === 'comprehension' ? 'text-white/80' : 'text-[#6B655E]'
                          }`}
                        >
                          Preguntas sobre la lectura
                        </span>
                      </div>
                    </div>
                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                        modalTab === 'comprehension'
                          ? 'bg-white/20 text-white'
                          : 'bg-[#F3EFE6] text-[#1C1917]'
                      }`}
                    >
                      {selectedAudit.audit.correctCount}/{selectedAudit.audit.totalQuestions}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setModalTab('meditation')}
                    aria-pressed={modalTab === 'meditation'}
                    className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all ${
                      modalTab === 'meditation'
                        ? 'bg-[#234232] border-[#234232] text-white shadow-sm'
                        : 'bg-white border-[#E6E0D6] text-[#1C1917] hover:border-[#C5BDB0] hover:bg-[#FAF8F4]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`p-1.5 rounded-lg shrink-0 ${
                          modalTab === 'meditation'
                            ? 'bg-white/15 text-white'
                            : 'bg-[#F4F7F5] text-[#234232]'
                        }`}
                      >
                        <MessageSquareQuote className="w-4 h-4" aria-hidden="true" />
                      </div>
                      <div className="min-w-0">
                        <span className="block text-xs sm:text-sm font-semibold truncate">
                          Cuestionario para meditar
                        </span>
                        <span
                          className={`block text-[11px] truncate ${
                            modalTab === 'meditation' ? 'text-white/80' : 'text-[#6B655E]'
                          }`}
                        >
                          Reflexión escrita personal
                        </span>
                      </div>
                    </div>
                    {selectedAudit.meditationAudit && (
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md tabular-nums shrink-0 ${
                          modalTab === 'meditation'
                            ? 'bg-white/20 text-white'
                            : 'bg-[#F3EFE6] text-[#1C1917]'
                        }`}
                      >
                        {selectedAudit.meditationAudit.answeredQuestionsCount}/{selectedAudit.meditationAudit.totalQuestions}
                      </span>
                    )}
                  </button>
                </div>
              )}

              <div className="shrink-0 px-5 sm:px-6 py-2.5 bg-[#FAF8F4] border-b border-[#E6E0D6] flex items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2 text-[#234232] font-medium">
                  <ShieldCheck className="w-4 h-4 shrink-0 text-[#234232]" aria-hidden="true" />
                  <span>
                    {canViewMeditation && modalTab === 'meditation'
                      ? 'Solo visible para el administrador: aquí ves sus respuestas personales de meditación (los encargados y pastores no las ven).'
                      : 'Cuestionario de comprensión: respuestas de opción múltiple sobre la lectura y reflexión.'}
                  </span>
                </div>
                <span className="font-medium text-[#1C1917] shrink-0 tabular-nums">
                  {canViewMeditation && modalTab === 'meditation' && selectedAudit.meditationAudit
                    ? `${selectedAudit.meditationAudit.completedDaysCount} / ${selectedAudit.meditationAudit.totalMeditationDays} días`
                    : `${selectedAudit.audit.correctCount} / ${selectedAudit.audit.totalQuestions} aciertos`}
                </span>
              </div>

              <div className="flex-1 min-h-0 p-5 sm:p-6 overflow-y-auto space-y-6">
                {canViewMeditation && modalTab === 'comprehension' && repairingPlanId === selectedAudit.planId && (
                  <div className="flex items-center gap-2.5 rounded-xl bg-[#ECF2ED] border border-[#C3D7C7] px-4 py-3 text-xs text-[#234232]">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
                    <span>Completando automáticamente las 5 preguntas de los días sin cuestionario…</span>
                  </div>
                )}

                {(!canViewMeditation || modalTab === 'comprehension') ? (
                  selectedAudit.audit.days.map((day) => (
                    <div key={day.dayNumber} className="border border-[#EAE5DC] rounded-xl p-4 bg-white space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-[#F0EBE1] pb-2">
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                            Día {day.dayNumber} · Lectura: {day.passageRef}
                          </span>
                          <h4 className="text-sm font-medium text-[#1C1917]">{day.dayTitle}</h4>
                        </div>
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#F3EFE6] text-[#57534E] tabular-nums shrink-0">
                          {day.correctCount} / {day.totalCount} aciertos
                        </span>
                      </div>

                      {day.items.length === 0 ? (
                        <div className="rounded-lg border border-dashed border-[#D8D0C3] bg-[#FAF8F4] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="flex items-start gap-2.5 text-xs text-[#57534E]">
                            <AlertCircle className="w-4 h-4 text-[#8C5A19] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>
                              {repairingPlanId === selectedAudit.planId
                                ? 'Generando las 5 preguntas de comprensión para este día…'
                                : 'Este día no tiene preguntas de comprensión registradas.'}
                            </span>
                          </div>
                          {canViewMeditation && onRepairPlanQuizzes && (
                            <button
                              type="button"
                              disabled={repairingPlanId === selectedAudit.planId}
                              onClick={() => void onRepairPlanQuizzes(selectedAudit.planId)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 shrink-0"
                            >
                              {repairingPlanId === selectedAudit.planId && (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              )}
                              <span>
                                {repairingPlanId === selectedAudit.planId
                                  ? 'Generando…'
                                  : 'Generar 5 preguntas'}
                              </span>
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {day.items.map((item, qIdx) => (
                            <div key={qIdx} className="text-xs space-y-1.5 bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE5DC]">
                              <p className="font-medium text-[#1C1917]">
                                {qIdx + 1}. {item.question}
                              </p>
                              <div>
                                {item.selectedIndex < 0 ? (
                                  <span className="text-[#8C847A] italic">Sin responder aún por el miembro</span>
                                ) : item.isCorrect ? (
                                  <span className="inline-flex items-center gap-1.5 text-[#234232] font-medium">
                                    <CheckCircle2 className="w-3.5 h-3.5 text-[#234232] shrink-0" aria-hidden="true" />
                                    <span>{item.selectedText} (Correcta)</span>
                                  </span>
                                ) : (
                                  <div className="space-y-1">
                                    <span className="inline-flex items-center gap-1.5 text-[#8C2D19] font-medium">
                                      <XCircle className="w-3.5 h-3.5 text-[#8C2D19] shrink-0" aria-hidden="true" />
                                      <span>Respondió: {item.selectedText}</span>
                                    </span>
                                    <div className="text-[#57534E] text-[11px] pl-5">
                                      Opción correcta: <span className="font-medium text-[#234232]">{item.correctText}</span>
                                    </div>
                                  </div>
                                )}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                ) : (
                  selectedAudit.meditationAudit?.days.map((day) => (
                    <div key={day.dayNumber} className="border border-[#EAE5DC] rounded-xl p-4 bg-white space-y-3">
                      <div className="flex items-center justify-between gap-2 border-b border-[#F0EBE1] pb-2">
                        <div className="space-y-0.5">
                          <span className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                            Día {day.dayNumber} · Lectura: {day.passageRef}
                          </span>
                          <h4 className="text-sm font-medium text-[#1C1917]">{day.dayTitle}</h4>
                        </div>
                        <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#F3EFE6] text-[#57534E] tabular-nums shrink-0">
                          {day.answeredCount} / {day.totalCount} respondidas
                        </span>
                      </div>

                      <div className="space-y-3">
                        {day.items.map((item, qIdx) => (
                          <div key={qIdx} className="text-xs space-y-1.5 bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE5DC]">
                            <p className="font-medium text-[#1C1917]">
                              {qIdx + 1}. {item.question}
                            </p>
                            {item.answer ? (
                              <p className="text-[#292524] leading-relaxed whitespace-pre-wrap bg-white border border-[#EAE5DC] rounded-md p-2.5">
                                {item.answer}
                              </p>
                            ) : (
                              <span className="text-[#8C847A] italic block">Sin responder aún por el miembro</span>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="shrink-0 p-4 border-t border-[#E6E0D6] flex justify-end bg-[#FAF8F4]">
                <button
                  type="button"
                  onClick={() => setSelectedAuditRef(null)}
                  className="px-4 py-2 text-sm font-medium border border-[#D8D0C3] bg-white rounded-lg text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
