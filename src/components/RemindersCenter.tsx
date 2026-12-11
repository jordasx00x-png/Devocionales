import { Bell, BellRing, Check, Clock } from 'lucide-react';
import type { DevotionalPlan, ReminderConfig } from '../types/devotional';
import type { PushPermissionState } from '../utils/notifications';
import { WEEKDAY_SHORT_LABELS } from '../utils/planLogic';

interface RemindersCenterProps {
  plans: DevotionalPlan[];
  permissionState: PushPermissionState;
  onRequestPermission: () => Promise<void>;
  onTestPushNotification: (plan: DevotionalPlan | null) => Promise<void>;
  onUpdatePlanReminder: (planId: string, reminder: ReminderConfig) => void;
  lastNotificationPreview: { title: string; body: string } | null;
}

const PERMISSION_LABELS: Record<PushPermissionState, { label: string; detail: string }> = {
  granted: {
    label: 'Notificaciones push activas',
    detail: 'Recibirás recordatorios diarios del navegador en el horario que elijas.',
  },
  default: {
    label: 'Permiso pendiente',
    detail: 'Activa las notificaciones push para recibir el versículo del día puntualmente.',
  },
  denied: {
    label: 'Bloqueadas en el navegador',
    detail: 'Habilita el permiso de notificaciones en la barra de direcciones para activarlas.',
  },
  unsupported: {
    label: 'Sin soporte en este navegador',
    detail: 'Mostraremos un aviso dentro de la aplicación cuando llegue tu hora programada.',
  },
};

export function RemindersCenter({
  plans,
  permissionState,
  onRequestPermission,
  onTestPushNotification,
  onUpdatePlanReminder,
  lastNotificationPreview,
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

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-8">
      <div className="border-b border-[#E6E0D6] pb-6 space-y-1.5">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
          Recordatorios diarios
        </h1>
        <p className="text-sm text-[#57534E]">
          Configura horarios tranquilos y notificaciones push para mantener tu ritmo de lectura.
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
          {permissionState !== 'granted' && permissionState !== 'unsupported' && (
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

      {/* Per-plan Reminder Schedules */}
      {plans.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-10 text-center text-sm text-[#57534E]">
          Cuando haya un devocional semanal publicado, podrás programar aquí tus recordatorios diarios.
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
