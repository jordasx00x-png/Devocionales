import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Eye,
  EyeOff,
  FileEdit,
  Lock,
  Plus,
  Search,
  Trash2,
  UsersRound,
  X,
} from 'lucide-react';
import type { DevotionalPlan, PlanFocus } from '../types/devotional';
import {
  calculatePlanProgress,
  getDevotionalWeekdayName,
  getFirstAccessibleDay,
  getFocusLabel,
  getGroupDevotionalWeekStatus,
  isDevotionalDayLocked,
} from '../utils/planLogic';

interface PlanLibraryProps {
  plans: DevotionalPlan[];
  activePlanId: string | null;
  isAdmin: boolean;
  isPastor?: boolean;
  currentUserId?: string;
  isAreaLeader?: boolean;
  isAreaSelectionPage?: boolean;
  assignedPlanId?: string;
  assignedWeekStart?: string;
  nextAssignedPlanId?: string;
  nextWeekStart?: string;
  assignForNextWeek?: boolean;
  onOpenAreaSelection?: () => void;
  onAssignToArea?: (planId: string) => Promise<void>;
  onRemoveFromArea?: () => Promise<void>;
  onRemoveNextFromArea?: () => Promise<void>;
  onSelectPlan: (planId: string, dayNumber?: number) => void;
  onEditPlan?: (planId: string) => void;
  onTogglePublished?: (plan: DevotionalPlan) => Promise<void>;
  onDeletePlan?: (planId: string) => void;
  onCreateNew?: () => void;
}

export function PlanLibrary({
  plans,
  activePlanId,
  isAdmin,
  isPastor = false,
  currentUserId = '',
  isAreaLeader = false,
  isAreaSelectionPage = false,
  assignedPlanId = '',
  assignedWeekStart,
  nextAssignedPlanId = '',
  nextWeekStart = '',
  assignForNextWeek = false,
  onOpenAreaSelection,
  onAssignToArea,
  onRemoveFromArea,
  onRemoveNextFromArea,
  onSelectPlan,
  onEditPlan,
  onTogglePublished,
  onDeletePlan,
  onCreateNew,
}: PlanLibraryProps) {
  const canBypassLock = isAdmin || isPastor;
  const canManagePlan = (plan: DevotionalPlan) =>
    isAdmin || (isPastor && Boolean(currentUserId) && plan.ownerId === currentUserId);
  const [search, setSearch] = useState('');
  const [focusFilter, setFocusFilter] = useState<'all' | PlanFocus>('all');
  const [planToDelete, setPlanToDelete] = useState<DevotionalPlan | null>(null);
  const [assigningPlanId, setAssigningPlanId] = useState<string | null>(null);
  const [isRemovingAssignment, setIsRemovingAssignment] = useState(false);
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const interval = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const filtered = plans.filter((p) => {
    const matchesFocus = focusFilter === 'all' || p.focus === focusFilter;
    const q = search.trim().toLowerCase();
    const matchesText =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.theme.toLowerCase().includes(q) ||
      p.weeklySummary.toLowerCase().includes(q);
    return matchesFocus && matchesText;
  });

  const getLockOptions = (planId: string) => {
    if (canBypassLock) return { isAdmin: true, now };
    if (assignedPlanId && planId === assignedPlanId && assignedWeekStart) {
      return { isAdmin: false, now, assignedWeekStart };
    }
    return { isAdmin: false, now };
  };

  const getWeekStatusForPlan = (planId: string) => {
    if (canBypassLock || !assignedPlanId || planId !== assignedPlanId) return 'active' as const;
    return getGroupDevotionalWeekStatus(assignedWeekStart, now);
  };

  const spotlightPlan =
    !isAreaSelectionPage && plans.length > 0
      ? plans.find((p) => p.id === activePlanId) || plans[0]
      : null;
  const spotlightWeekStatus = spotlightPlan ? getWeekStatusForPlan(spotlightPlan.id) : 'active';
  const spotlightLockOptions = spotlightPlan ? getLockOptions(spotlightPlan.id) : { isAdmin: canBypassLock, now };
  const spotlightDay = spotlightPlan
    ? getFirstAccessibleDay(spotlightPlan, spotlightLockOptions)
    : null;
  const spotlightLocked =
    spotlightPlan && spotlightDay
      ? isDevotionalDayLocked(spotlightDay, spotlightLockOptions)
      : false;
  const spotlightLockedCount = spotlightPlan
    ? spotlightPlan.days.filter((d) => isDevotionalDayLocked(d, spotlightLockOptions)).length
    : 0;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E0D6] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
            {isAreaSelectionPage
              ? 'Devocionales disponibles'
              : isAreaLeader
                ? 'Devocional del área'
                : 'Devocionales del grupo'}
          </h1>
          <p className="text-sm text-[#57534E]">
            {isAdmin
              ? 'Administra los devocionales semanales de tu iglesia. Publícalos para que los encargados puedan elegirlos para su equipo.'
              : isPastor
                ? 'Consulta los devocionales publicados de la iglesia y redacta los tuyos manualmente con la plantilla de 6 días para que los encargados puedan elegirlos.'
                : isAreaSelectionPage
                  ? 'Revisa los devocionales disponibles y elige uno para que tu equipo lo realice esta semana. La asignación también será tu lectura.'
                  : isAreaLeader
                    ? 'Lee el devocional elegido para tu equipo. Tu propio avance también queda registrado en Mi lectura.'
                    : 'Lee los devocionales semanales asignados a tu grupo y registra tu avance personal de forma privada.'}
          </p>
        </div>

        {canBypassLock && onCreateNew && (
          <motion.button
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.98 }}
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap shrink-0 shadow-xs"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{isPastor && !isAdmin ? 'Crear plantilla manual' : 'Crear devocional con IA'}</span>
          </motion.button>
        )}
      </div>

      {(isAreaSelectionPage || isAreaLeader) && nextAssignedPlanId && (
        <div className="rounded-xl border border-[#DCE6DF] bg-[#F4F8F5] px-4 py-3.5 text-xs sm:text-sm text-[#1C1917] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <Clock className="w-4 h-4 text-[#234232] mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              Próxima semana programada{nextWeekStart ? ` (${nextWeekStart})` : ''}:{' '}
              <strong>{plans.find((p) => p.id === nextAssignedPlanId)?.title || 'Devocional seleccionado'}</strong>
              . Iniciará automáticamente el lunes.
            </span>
          </div>
          {isAreaSelectionPage && isAreaLeader && onRemoveNextFromArea && (
            <button
              type="button"
              disabled={isRemovingAssignment || assigningPlanId !== null}
              onClick={async () => {
                setIsRemovingAssignment(true);
                try {
                  await onRemoveNextFromArea();
                } catch {
                  // Parent shows toast.
                } finally {
                  setIsRemovingAssignment(false);
                }
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D0C3] bg-white rounded-lg text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isRemovingAssignment ? 'Quitando…' : 'Quitar programación'}</span>
            </button>
          )}
        </div>
      )}

      {isAreaSelectionPage && isAreaLeader && assignForNextWeek && !nextAssignedPlanId && (
        <div className="rounded-xl border border-[#C6D9CB] bg-[#F4F8F5] px-4 py-3.5 text-xs sm:text-sm text-[#1C1917] flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-[#234232] mt-0.5 shrink-0" aria-hidden="true" />
          <span>
            El devocional actual de tu equipo sigue activo hasta el sábado. El devocional que elijas hoy quedará{' '}
            <strong>programado para iniciar automáticamente el lunes</strong>
            {nextWeekStart ? ` (${nextWeekStart})` : ''}.
          </span>
        </div>
      )}

      {/* Interactive Today Spotlight Banner */}
      {spotlightPlan && spotlightDay && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className={`relative overflow-hidden rounded-2xl border p-6 sm:p-7 shadow-xs ${
            spotlightWeekStatus === 'expired'
              ? 'border-[#E6CFC9] bg-gradient-to-br from-[#FDF6F4] via-white to-[#FAF8F4]'
              : 'border-[#D4E0D8] bg-gradient-to-br from-[#F4F8F5] via-white to-[#FAF6EE]'
          }`}
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2.5 flex-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#57534E]">
                <span className={`font-semibold ${spotlightWeekStatus === 'expired' ? 'text-[#8C2D19]' : 'text-[#234232]'}`}>
                  {canBypassLock
                    ? 'Devocional activo'
                    : spotlightWeekStatus === 'expired'
                      ? 'Semana finalizada'
                      : spotlightWeekStatus === 'upcoming'
                        ? 'Próxima semana'
                        : 'Tu lectura de hoy'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#1C1917]">
                  <Calendar className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                  <span>
                    {spotlightWeekStatus === 'expired'
                      ? 'Bloqueado al término del Día 6'
                      : spotlightWeekStatus === 'upcoming'
                        ? 'Inicia el lunes (Día 1)'
                        : `${getDevotionalWeekdayName(spotlightDay.dayNumber)} · Día ${spotlightDay.dayNumber}`}
                  </span>
                </span>
                {spotlightWeekStatus === 'expired' ? null : spotlightLocked ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#8C2D19] font-medium">
                      <Lock className="w-3 h-3" aria-hidden="true" />
                      <span>Días pendientes bloqueados</span>
                    </span>
                  </>
                ) : spotlightDay.completed ? (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[#234232] font-medium">
                      <Check className="w-3 h-3" aria-hidden="true" />
                      <span>Completado</span>
                    </span>
                  </>
                ) : null}
              </div>

              <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] leading-snug">
                {spotlightWeekStatus === 'expired'
                  ? 'El devocional de esta semana terminó'
                  : spotlightDay.title}
              </h2>
              <p className="text-sm text-[#57534E]">
                <strong className="font-medium text-[#1C1917]">{spotlightPlan.title}</strong>
                {spotlightWeekStatus === 'expired'
                  ? ' · Cerrado al término del Día 6 para encargados y miembros.'
                  : (
                    <>
                      {' '}· Lectura:{' '}
                      <span className="text-[#234232] font-medium">{spotlightDay.passageRef}</span>
                    </>
                  )}
              </p>
              {!canBypassLock && spotlightWeekStatus === 'active' && spotlightLockedCount > 0 && (
                <p className="text-xs text-[#8C2D19]">
                  {spotlightLockedCount} {spotlightLockedCount === 1 ? 'día anterior quedó bloqueado' : 'días anteriores quedaron bloqueados'} por no completarse en su fecha.
                </p>
              )}
              {!canBypassLock && spotlightWeekStatus === 'expired' && (
                <p className="text-xs text-[#8C2D19]">
                  {isAreaLeader
                    ? 'Elige un nuevo devocional semanal en “Elegir devocional” para iniciar una nueva semana con tu equipo.'
                    : 'Cuando tu encargado seleccione el nuevo devocional de la semana, aparecerá aquí.'}
                </p>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0">
              {spotlightWeekStatus === 'expired' && isAreaLeader && onOpenAreaSelection ? (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={onOpenAreaSelection}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-medium bg-[#234232] text-white rounded-xl hover:bg-[#1A3326] transition-colors shadow-xs whitespace-nowrap"
                >
                  <UsersRound className="w-4 h-4" aria-hidden="true" />
                  <span>Elegir nuevo devocional</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              ) : (
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => onSelectPlan(spotlightPlan.id, spotlightDay.dayNumber)}
                  className="inline-flex items-center justify-center gap-2 px-5 py-3 min-h-[46px] text-sm font-medium bg-[#234232] text-white rounded-xl hover:bg-[#1A3326] transition-colors shadow-xs whitespace-nowrap"
                >
                  {spotlightWeekStatus === 'expired' ? (
                    <Lock className="w-4 h-4" aria-hidden="true" />
                  ) : spotlightWeekStatus === 'upcoming' ? (
                    <Clock className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <BookOpen className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>
                    {spotlightWeekStatus === 'expired'
                      ? 'Ver estado (Bloqueado)'
                      : spotlightWeekStatus === 'upcoming'
                        ? 'Inicia el lunes'
                        : spotlightLocked
                          ? 'Revisar estado del plan'
                          : spotlightDay.completed
                            ? 'Repasar lectura'
                            : 'Comenzar lectura de hoy'}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </motion.button>
              )}
            </div>
          </div>
        </motion.div>
      )}

      {/* Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#8C847A] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar devocional por título o tema..."
            aria-label="Buscar devocionales"
            className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E6E0D6] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232] transition-colors"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg w-full sm:w-auto overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'devocional', label: 'Devocional' },
              { id: 'estudio', label: 'Estudio' },
              { id: 'grupo', label: 'Grupo' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFocusFilter(tab.id)}
              aria-pressed={focusFilter === tab.id}
              className={`flex-1 sm:flex-initial px-3 py-2 min-h-[38px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                focusFilter === tab.id
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Plan List */}
      {filtered.length === 0 ? (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white border border-[#E6E0D6] rounded-xl p-12 text-center space-y-4"
        >
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
            {plans.length === 0
              ? isAdmin
                ? 'Aún no has creado devocionales para tu grupo'
                : isPastor
                  ? 'Aún no hay devocionales creados'
                  : isAreaSelectionPage
                    ? 'Todavía no hay devocionales disponibles'
                    : isAreaLeader
                      ? 'Tu equipo todavía no tiene un devocional asignado'
                      : 'Aún no hay devocionales publicados para tu grupo'
              : 'No hay devocionales que coincidan con tu búsqueda'}
          </h2>
          <p className="text-sm text-[#57534E] max-w-md mx-auto">
            {plans.length === 0
              ? isAdmin
                ? 'Genera tu primer devocional semanal de 6 días y publícalo para que los encargados puedan elegirlo. Los miembros lo verán después de que su encargado lo asigne.'
                : isPastor
                  ? 'Abre la plantilla manual para redactar un devocional semanal de 6 días con sus preguntas de comprensión y publicarlo para los encargados.'
                  : isAreaSelectionPage
                    ? 'Aquí aparecerán los devocionales publicados para los encargados. Los borradores privados no se muestran.'
                    : isAreaLeader
                      ? 'Abre “Elegir devocional” para revisar los planes disponibles y asignar uno a tu equipo.'
                      : 'Cuando el encargado seleccione un devocional para tu área, aparecerá aquí para ti.'
              : 'Prueba limpiando el filtro de búsqueda.'}
          </p>
          {canBypassLock && onCreateNew && (
            <button
              type="button"
              onClick={onCreateNew}
              className="px-4 py-2 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
            >
              {isPastor && !isAdmin ? 'Crear plantilla manual' : 'Crear devocional semanal'}
            </button>
          )}
        </motion.div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((plan, idx) => {
            const progress = calculatePlanProgress(plan.days);
            const isCurrent = plan.id === activePlanId;
            const planLockOptions = getLockOptions(plan.id);
            const planWeekStatus = getWeekStatusForPlan(plan.id);
            const firstAccessible = getFirstAccessibleDay(plan, planLockOptions);
            const lockedCount =
              canBypassLock || (isAreaSelectionPage && plan.id !== assignedPlanId)
                ? 0
                : plan.days.filter((d) => isDevotionalDayLocked(d, planLockOptions)).length;

            return (
              <motion.div
                key={plan.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.24, delay: Math.min(idx * 0.04, 0.24) }}
                whileHover={{ y: -2 }}
                className={`bg-white border rounded-xl p-6 flex flex-col justify-between gap-5 transition-shadow hover:shadow-md ${
                  planWeekStatus === 'expired'
                    ? 'border-[#E6CFC9]'
                    : isCurrent
                      ? 'border-[#234232] shadow-xs'
                      : 'border-[#E6E0D6]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#6B655E]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span>{getFocusLabel(plan.focus)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{plan.estimatedMinutes} min/día</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {progress.completedCount}/{progress.totalCount} días
                      </span>
                      {planWeekStatus === 'expired' ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#8C2D19] font-medium">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>Semana finalizada</span>
                          </span>
                        </>
                      ) : lockedCount > 0 ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-[#8C2D19] font-medium">
                            <Lock className="w-3 h-3" aria-hidden="true" />
                            <span>
                              {lockedCount} bloqueado{lockedCount === 1 ? '' : 's'}
                            </span>
                          </span>
                        </>
                      ) : null}
                    </div>
                    {canBypassLock ? (
                      <span
                        className={`font-semibold shrink-0 ${
                          plan.published ? 'text-[#234232]' : 'text-[#8C6D1F]'
                        }`}
                      >
                        {plan.published ? 'Disponible para encargados' : 'Borrador privado'}
                      </span>
                    ) : isAreaSelectionPage ? (
                      <span
                        className={`font-semibold shrink-0 ${
                          plan.id === nextAssignedPlanId
                            ? 'text-[#234232]'
                            : plan.id === assignedPlanId
                              ? planWeekStatus === 'expired'
                                ? 'text-[#8C2D19]'
                                : 'text-[#234232]'
                              : plan.published
                                ? 'text-[#57534E]'
                                : 'text-[#8C6D1F]'
                        }`}
                      >
                        {plan.id === nextAssignedPlanId
                          ? 'Programado para el lunes'
                          : plan.id === assignedPlanId
                            ? planWeekStatus === 'expired'
                              ? 'Finalizado · Bloqueado'
                              : planWeekStatus === 'upcoming'
                                ? 'Inicia el lunes'
                                : 'Elegido para tu equipo'
                            : plan.published
                              ? 'Publicado para grupos'
                              : 'Borrador disponible'}
                      </span>
                    ) : (
                      isCurrent && (
                        <span className={`font-semibold shrink-0 ${planWeekStatus === 'expired' ? 'text-[#8C2D19]' : 'text-[#234232]'}`}>
                          {planWeekStatus === 'expired' ? 'Bloqueado (Día 6)' : planWeekStatus === 'upcoming' ? 'Inicia el lunes' : 'En lectura'}
                        </span>
                      )
                    )}
                  </div>

                  <h2 className="font-editorial text-2xl font-medium text-[#1C1917] leading-snug">
                    {plan.title}
                  </h2>

                  <p className="text-sm text-[#57534E] line-clamp-2 leading-relaxed">
                    {plan.weeklySummary}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="h-1.5 bg-[#EFEAE0] rounded-full overflow-hidden">
                    <motion.div
                      className="h-full bg-[#234232]"
                      initial={{ width: 0 }}
                      animate={{ width: `${progress.percentage}%` }}
                      transition={{ duration: 0.45, ease: 'easeOut' }}
                    />
                  </div>

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onSelectPlan(plan.id, canBypassLock ? 1 : firstAccessible.dayNumber)}
                      className={`group inline-flex items-center gap-1.5 text-sm font-medium transition-colors min-h-[36px] ${
                        planWeekStatus === 'expired'
                          ? 'text-[#8C2D19] hover:text-[#6E2212]'
                          : 'text-[#234232] hover:text-[#1A3326]'
                      }`}
                    >
                      <span>
                        {canBypassLock
                          ? 'Abrir lectura'
                          : planWeekStatus === 'expired'
                            ? 'Ver estado (Bloqueado)'
                            : 'Abrir devocional'}
                      </span>
                      <ArrowRight
                        className="w-4 h-4 transition-transform group-hover:translate-x-0.5"
                        aria-hidden="true"
                      />
                    </button>

                    <div className="flex flex-wrap items-center gap-2">
                      {isAreaSelectionPage && isAreaLeader && onAssignToArea && (
                        <button
                          type="button"
                          disabled={plan.id === assignedPlanId || plan.id === nextAssignedPlanId || assigningPlanId !== null}
                          onClick={async () => {
                            setAssigningPlanId(plan.id);
                            try {
                              await onAssignToArea(plan.id);
                            } catch {
                              // The parent displays the save error.
                            } finally {
                              setAssigningPlanId(null);
                            }
                          }}
                          className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium border rounded-lg disabled:opacity-70 disabled:cursor-not-allowed transition-colors whitespace-nowrap ${
                            plan.id === assignedPlanId && planWeekStatus === 'expired'
                              ? 'border-[#E6CFC9] text-[#8C2D19] bg-[#FDF6F4]'
                              : 'border-[#234232] text-[#234232] hover:bg-[#ECF2ED]'
                          }`}
                        >
                          {plan.id === nextAssignedPlanId ? (
                            <>
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Programado para el lunes</span>
                            </>
                          ) : plan.id === assignedPlanId ? (
                            planWeekStatus === 'expired' ? (
                              <>
                                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Bloqueado (Día 6)</span>
                              </>
                            ) : (
                              <>
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Elegido para tu equipo</span>
                              </>
                            )
                          ) : assigningPlanId === plan.id ? (
                            <span>Asignando…</span>
                          ) : (
                            <>
                              <UsersRound className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>{assignForNextWeek ? 'Programar para el lunes' : 'Elegir para mi equipo'}</span>
                            </>
                          )}
                        </button>
                      )}
                      {isAreaSelectionPage && isAreaLeader && onRemoveNextFromArea && plan.id === nextAssignedPlanId && (
                        <button
                          type="button"
                          disabled={isRemovingAssignment || assigningPlanId !== null}
                          onClick={async () => {
                            setIsRemovingAssignment(true);
                            try {
                              await onRemoveNextFromArea();
                            } catch {
                              // The parent displays the save error.
                            } finally {
                              setIsRemovingAssignment(false);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isRemovingAssignment ? 'Quitando…' : 'Quitar programación'}</span>
                        </button>
                      )}
                      {isAreaSelectionPage && isAreaLeader && onRemoveFromArea && plan.id === assignedPlanId && (
                        <button
                          type="button"
                          disabled={isRemovingAssignment || assigningPlanId !== null}
                          onClick={async () => {
                            setIsRemovingAssignment(true);
                            try {
                              await onRemoveFromArea();
                            } catch {
                              // The parent displays the save error.
                            } finally {
                              setIsRemovingAssignment(false);
                            }
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#57534E] hover:bg-[#F3EFE6] disabled:opacity-60 disabled:cursor-not-allowed transition-colors whitespace-nowrap"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>{isRemovingAssignment ? 'Quitando…' : 'Quitar del equipo'}</span>
                        </button>
                      )}

                      {canManagePlan(plan) && (
                        <div className="flex flex-wrap items-center gap-2">
                          {onEditPlan && (
                            <button
                              type="button"
                              onClick={() => onEditPlan(plan.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#234232] bg-[#F4F8F5] text-[#234232] rounded-lg hover:bg-[#E7F0EA] transition-colors whitespace-nowrap"
                            >
                              <FileEdit className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Editar</span>
                            </button>
                          )}
                          {onTogglePublished && (
                            <button
                              type="button"
                              onClick={() => void onTogglePublished(plan)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#1C1917] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
                            >
                              {plan.published ? (
                                <>
                                  <EyeOff className="w-3.5 h-3.5 text-[#6B655E]" aria-hidden="true" />
                                  <span>Pasar a borrador</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                                  <span>Publicar a los encargados</span>
                                </>
                              )}
                            </button>
                          )}
                          {onDeletePlan && (
                            <button
                              type="button"
                              onClick={() => setPlanToDelete(plan)}
                              aria-label={`Eliminar devocional ${plan.title}`}
                              title="Eliminar devocional"
                              className="p-2 text-[#57534E] hover:text-[#8C2D19] rounded-lg hover:bg-[#FDF3F0] transition-colors"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Explicit Confirmation Dialog: Administrator or Authoring Pastor Can Delete */}
      <AnimatePresence>
        {planToDelete && canManagePlan(planToDelete) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="delete-dialog-title"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
            onClick={() => setPlanToDelete(null)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.18 }}
              className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E6E0D6] space-y-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3.5">
                  <div className="p-3 bg-[#FDF3F0] text-[#8C2D19] rounded-xl shrink-0">
                    <Trash2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <h3 id="delete-dialog-title" className="font-editorial text-xl font-medium text-[#1C1917]">
                      ¿Eliminar este devocional?
                    </h3>
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#FAF4E6] text-[#8C6D1F] text-[11px] font-semibold tracking-wide">
                      <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                      <span>
                        {isPastor && !isAdmin
                          ? 'Solo tú como autor o el administrador pueden borrarlo'
                          : 'Solo tú como administrador puedes borrarlo'}
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPlanToDelete(null)}
                  aria-label="Cerrar ventana"
                  className="p-1.5 text-[#8C847A] hover:text-[#1C1917] rounded-lg hover:bg-[#F5F2EC] transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="p-3.5 bg-[#FAF8F4] border border-[#E6E0D6] rounded-xl space-y-1 text-left">
                <p className="text-sm font-semibold text-[#1C1917] line-clamp-1">
                  {planToDelete.title}
                </p>
                <p className="text-xs text-[#6B655E]">
                  Tema: {planToDelete.theme} · {planToDelete.days.length} días completos
                </p>
              </div>

              <p className="text-xs text-[#57534E] leading-relaxed">
                Tus devocionales <strong>nunca se borran solos</strong>. Permanecen guardados en la nube y en tu dispositivo. Si confirmas, este devocional se eliminará definitivamente tanto para ti como para los miembros del grupo.
              </p>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanToDelete(null)}
                  className="px-4 py-2.5 text-xs sm:text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F5F2EC] hover:bg-[#EAE4D9] rounded-lg transition-colors min-h-[40px]"
                >
                  Cancelar y conservar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = planToDelete.id;
                    setPlanToDelete(null);
                    onDeletePlan?.(id);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium text-white bg-[#8C2D19] hover:bg-[#722313] rounded-lg transition-colors shadow-xs min-h-[40px]"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Sí, eliminar devocional</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
