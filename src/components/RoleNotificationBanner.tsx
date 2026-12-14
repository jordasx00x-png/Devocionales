import { ArrowRight, BellRing, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { RoleWeeklyNotification } from '../types/devotional';

interface RoleNotificationBannerProps {
  notifications: RoleWeeklyNotification[];
  onAction: (notification: RoleWeeklyNotification) => void;
  onDismiss: (id: string) => void;
}

export function RoleNotificationBanner({
  notifications,
  onAction,
  onDismiss,
}: RoleNotificationBannerProps) {
  if (notifications.length === 0) return null;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-5 space-y-3">
      <AnimatePresence initial={false}>
        {notifications.map((item) => {
          const isAction = item.urgency === 'action';
          return (
            <motion.div
              key={item.id}
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18 }}
              role="region"
              aria-label={item.title}
              className={`rounded-xl border px-4 py-3.5 sm:px-5 sm:py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 shadow-xs ${
                isAction
                  ? 'bg-[#FDF8EE] border-[#E4D1A7]'
                  : 'bg-[#F4F8F5] border-[#C6D9CB]'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0 flex-1">
                <div
                  className={`p-2 rounded-lg shrink-0 mt-0.5 ${
                    isAction
                      ? 'bg-[#F5E7C6] text-[#7A5912]'
                      : 'bg-[#E2EFE5] text-[#234232]'
                  }`}
                >
                  <BellRing className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655E]">
                    {item.scheduledLabel}
                  </p>
                  <h2 className="text-sm sm:text-base font-semibold text-[#1C1917] leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-xs sm:text-sm text-[#57534E] leading-relaxed">
                    {item.body}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 shrink-0 pl-9 sm:pl-0">
                <button
                  type="button"
                  onClick={() => onAction(item)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap"
                >
                  <span>{item.ctaLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(item.id)}
                  aria-label="Cerrar notificación"
                  title="Cerrar notificación"
                  className="p-2 min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#6B655E] hover:text-[#1C1917] hover:bg-black/5 transition-colors"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
