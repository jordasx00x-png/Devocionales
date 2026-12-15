import { ArrowRight, Bell, BellRing, CalendarClock, Check, Clock } from 'lucide-react';
import type {
  DevotionalPlan,
  ReminderConfig,
  RoleNotificationAudience,
  RoleWeeklyNotification,
} from '../types/devotional';
import type { PushPermissionState } from '../utils/notifications';
import { WEEKDAY_SHORT_LABELS } from '../utils/planLogic';

interface RemindersCenterProps {
  role?: RoleNotificationAudience;
  plans: DevotionalPlan[];
  permissionState: PushPermissionState;
  onRequestPermission: () => Promise<void>;
  onTestPushNotification: (plan: DevotionalPlan | null) => Promise<void>;
  onUpdatePlanReminder: (planId: string, reminder: ReminderConfig) => void;
  lastNotificationPreview: { title: string; body: string } | null;
  roleNotifications?: RoleWeeklyNotification[];
  onNavigateNotification?: (notification: RoleWeeklyNotification) => void;
  onTestRoleNotification?: (audience: RoleNotificationAudience) => Promise<void>;
}

const PERMISSION_LABELS: Record<PushPermissionState, { label: string; detail: string }> = {
  granted: {
    label: 'Notificaciones push activas',
    detail: 'Recibirás avisos semanales aunque la página esté cerrada, si permitiste las notificaciones en este dispositivo.',
  },
  default: {
    label: 'Permiso pendiente',
    detail: 'Activa las notificaciones para recibir avisos semanales aunque el teléfono esté bloqueado.',
  },
  denied: {
    label: 'Bloqueadas en el navegador',
    detail: 'Habilita el permiso de notificaciones en la barra de direcciones para activarlas.',
  },
  unsupported: {
    label: 'Sin soporte en este navegador',
    detail: 'Mostraremos los avisos directamente dentro de la aplicación.',
  },
  'setup-required': {
    label: 'Falta configurar el envío al teléfono',
    detail: 'La página necesita terminar la conexión segura con Firebase antes de poder enviar avisos con la pantalla bloqueada.',
  },
};

export function RemindersCenter({
  role = 'member',
  plans,
  permissionState,
  onRequestPermission,
  onTestPushNotification,
  onUpdatePlanReminder,
  lastNotificationPreview,
  roleNotifications = [],
  onNavigateNotification,
  onTestRoleNotification,
}: RemindersCenterProps) {
  const permInfo = PERMISSION_LABELS[permissionState];

  const toggleDay = (plan: DevotionalPlan, dayNum: number) => {
    const exists = plan.reminder.daysOfWeek.includes(dayNum);
    const nextDays = exists
      ? plan.reminder.daysOfWeek.filter((d) => d !== dayNum)
      : [...plan.reminder.daysOfWeek, dayNum];
    onUpdatePlanReminder(plan.id, {
      ...plan.reminder,
      daysOfWeek: nextDays,
    });
  };

  const roleScheduleText =
    role === 'admin' || role === 'pastor'
      ? 'Recibirás un aviso automático cada jueves, dos días antes de terminar la semana, para crear uno o varios devocionales nuevos.'
      : role === 'leader'
        ? 'Recibirás un aviso cada viernes, un día antes de terminar la semana, para elegir el devocional de la próxima semana.'
        : 'Recibirás un aviso automático cada lunes para iniciar el Día 1 del devocional semanal de tu grupo.';

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-8">
      <div className="border-b border-[#E6E0D6] pb-6 space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
          Notificaciones y recordatorios
        </h1>
        <p className="text-sm text-[#57534E]">
          Recibe los avisos semanales en el teléfono y configura tus recordatorios de lectura diaria. En iPhone, instala Fuego Nuevo en la pantalla de inicio y permite las notificaciones.
        </p>
      </div>

      {/* Browser Push Permission Card */}
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 text-sm font-semibold text-[#1C1917]">
            <BellRing className="w-4 h-4 text-[#234232]" aria-hidden="true" />
            <span>{permInfo.label}</span>
          </div>
          <p className="text-sm text-[#57534E] leading-relaxed">{permInfo.detail}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {permissionState !== 'granted' && permissionState !== 'unsupported' && permissionState !== 'setup-required' && (
            <button
              type="button"
              onClick={onRequestPermission}
              className="px-4 py-2 text-xs sm:text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap"
            >
              Activar notificaciones
            </button>
          )}
          <button
            type="button"
            onClick={() => onTestPushNotification(plans[0] || null)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-medium border border-[#D8D0C3] bg-[#FAF8F4] text-[#1C1917] rounded-lg hover:bg-[#F2EDE4] transition-colors whitespace-nowrap"
          >
            <Bell className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
            <span>Probar notificación</span>
          </button>
        </div>
      </div>

      {/* Live Notification Preview Feedback */}
      {lastNotificationPreview && (
        <div
          role="status"
          className="bg-[#ECF2ED] border border-[#C3D7C7] rounded-xl p-4 flex items-start gap-3"
        >
          <Check className="w-4 h-4 text-[#234232] mt-0.5 shrink-0" aria-hidden="true" />
          <div className="space-y-0.5 text-sm">
            <p className="font-semibold text-[#1C1917]">{lastNotificationPreview.title}</p>
            <p className="text-[#292524]">{lastNotificationPreview.body}</p>
          </div>
        </div>
      )}

      {/* Automatic Role Weekly Notifications */}
      <div className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-[#ECF2ED] text-[#234232] shrink-0">
            <CalendarClock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
              Avisos automáticos semanales
            </h2>
            <p className="text-sm text-[#57534E] leading-relaxed">{roleScheduleText}</p>
          </div>
        </div>

        {roleNotifications.length > 0 ? (
          <div className="space-y-3">
            {roleNotifications.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-[#E4D1A7] bg-[#FDF8EE] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7A5912]">
                    {item.scheduledLabel}
                  </p>
                  <p className="text-sm font-semibold text-[#1C1917]">{item.title}</p>
                  <p className="text-xs sm:text-sm text-[#57534E]">{item.body}</p>
                </div>
                {onNavigateNotification && (
                  <button
                    type="button"
                    onClick={() => onNavigateNotification(item)}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap shrink-0"
                  >
                    <span>{item.ctaLabel}</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] px-4 py-3 text-xs sm:text-sm text-[#57534E]">
            No tienes avisos pendientes en este momento. Se activarán automáticamente según el calendario de la semana.
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-3.5 space-y-1">
            <p className="text-xs font-semibold text-[#1C1917]">Admin y Pastores</p>
            <p className="text-xs text-[#57534E] leading-relaxed">
              2 días antes de concluir (jueves) para crear uno o más devocionales nuevos.
            </p>
          </div>
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-3.5 space-y-1">
            <p className="text-xs font-semibold text-[#1C1917]">Encargados de área</p>
            <p className="text-xs text-[#57534E] leading-relaxed">
              El viernes, para elegir el devocional que su equipo comenzará el lunes.
            </p>
          </div>
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-3.5 space-y-1">
            <p className="text-xs font-semibold text-[#1C1917]">Miembros</p>
            <p className="text-xs text-[#57534E] leading-relaxed">
              El lunes al iniciar la semana para comenzar el Día 1 de su devocional.
            </p>
          </div>
        </div>

        {onTestRoleNotification && (
          <div className="border-t border-[#EAE5DC] pt-4 space-y-2.5">
            {role === 'admin' ? (
              <>
                <p className="text-xs font-semibold text-[#1C1917]">
                  Probar avisos semanales por función
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void onTestRoleNotification('admin')}
                    className="px-3 py-2 text-xs font-medium border border-[#D8D0C3] bg-[#FAF8F4] text-[#1C1917] rounded-lg hover:bg-[#F2EDE4] transition-colors"
                  >
                    Probar aviso Admin/Pastor (2 días antes)
                  </button>
                  <button
                    type="button"
                    onClick={() => void onTestRoleNotification('leader')}
                    className="px-3 py-2 text-xs font-medium border border-[#D8D0C3] bg-[#FAF8F4] text-[#1C1917] rounded-lg hover:bg-[#F2EDE4] transition-colors"
                  >
                    Probar aviso Encargado (1 día antes)
                  </button>
                  <button
                    type="button"
                    onClick={() => void onTestRoleNotification('member')}
                    className="px-3 py-2 text-xs font-medium border border-[#D8D0C3] bg-[#FAF8F4] text-[#1C1917] rounded-lg hover:bg-[#F2EDE4] transition-colors"
                  >
                    Probar aviso Miembro (Lunes)
                  </button>
                </div>
              </>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-[#57534E]">
                  Comprueba cómo llegará tu aviso semanal en este dispositivo.
                </p>
                <button
                  type="button"
                  onClick={() => void onTestRoleNotification(role)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium border border-[#D8D0C3] bg-[#FAF8F4] text-[#1C1917] rounded-lg hover:bg-[#F2EDE4] transition-colors whitespace-nowrap"
                >
                  <Bell className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                  <span>Probar aviso semanal</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Per-plan Reminder Schedules */}
      {plans.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-10 text-center text-sm text-[#57534E]">
          Cuando haya un devocional semanal publicado, podrás programar aquí tus recordatorios diarios de lectura.
        </div>
      ) : (
        <div className="space-y-4">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                    {plan.title}
                  </h2>
                  <p className="text-xs text-[#6B655E]">
                    {plan.theme} · {plan.estimatedMinutes} min/día
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    onUpdatePlanReminder(plan.id, {
                      ...plan.reminder,
                      enabled: !plan.reminder.enabled,
                    })
                  }
                  aria-pressed={plan.reminder.enabled}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    plan.reminder.enabled
                      ? 'bg-[#234232] border-[#234232] text-white'
                      : 'bg-[#FAF8F4] border-[#D8D0C3] text-[#57534E]'
                  }`}
                >
                  {plan.reminder.enabled ? 'Recordatorio activo' : 'Pausado'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                <div className="space-y-1.5">
                  <label
                    htmlFor={`time-${plan.id}`}
                    className="flex items-center gap-1.5 text-xs font-medium text-[#1C1917]"
                  >
                    <Clock className="w-3.5 h-3.5 text-[#6B655E]" aria-hidden="true" />
                    <span>Hora del recordatorio</span>
                  </label>
                  <input
                    id={`time-${plan.id}`}
                    type="time"
                    value={plan.reminder.time}
                    onChange={(e) =>
                      onUpdatePlanReminder(plan.id, {
                        ...plan.reminder,
                        time: e.target.value,
                      })
                    }
                    className="w-full px-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg tabular-nums text-[#1C1917]"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-[#1C1917]">
                    Días de la semana
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {WEEKDAY_SHORT_LABELS.map((item) => {
                      const active = plan.reminder.daysOfWeek.includes(item.day);
                      return (
                        <button
                          key={item.day}
                          type="button"
                          onClick={() => toggleDay(plan, item.day)}
                          aria-label={item.full}
                          aria-pressed={active}
                          className={`w-10 h-10 text-xs font-medium rounded-lg border transition-colors ${
                            active
                              ? 'bg-[#234232] border-[#234232] text-white'
                              : 'bg-[#FAF8F4] border-[#DCD5C9] text-[#57534E] hover:text-[#1C1917]'
                          }`}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor={`msg-${plan.id}`}
                  className="block text-xs font-medium text-[#1C1917]"
                >
                  Mensaje de la notificación
                </label>
                <input
                  id={`msg-${plan.id}`}
                  type="text"
                  maxLength={160}
                  value={plan.reminder.customMessage}
                  onChange={(e) =>
                    onUpdatePlanReminder(plan.id, {
                      ...plan.reminder,
                      customMessage: e.target.value,
                    })
                  }
                  placeholder="Tu lectura diaria te espera."
                  className="w-full px-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg text-[#1C1917]"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
