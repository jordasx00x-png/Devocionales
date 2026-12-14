import { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Bell,
  BookOpen,
  Bookmark,
  Check,
  ChevronDown,
  Compass,
  Eye,
  FilePlus2,
  FolderTree,
  Library,
  LogOut,
  Settings,
  Sparkles,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { AdminPreviewRole, AppTab, RoleWeeklyNotification } from '../types/devotional';

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isPastor?: boolean;
  isAreaLeader: boolean;
  canPreviewRoles?: boolean;
  previewRole?: AdminPreviewRole | null;
  onSelectPreviewRole?: (role: AdminPreviewRole | null) => void;
  unreadNotificationsCount?: number;
  roleNotifications?: RoleWeeklyNotification[];
  onSelectNotification?: (notification: RoleWeeklyNotification) => void;
  userDisplayLabel: string | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

type NavItem = {
  id: AppTab;
  label: string;
  mobileLabel: string;
  icon: typeof BookOpen;
};

const ADMIN_NAV_ITEMS: NavItem[] = [
  { id: 'create', label: 'Crear devocional', mobileLabel: 'Crear', icon: Sparkles },
  { id: 'library', label: 'Devocionales', mobileLabel: 'Planes', icon: Library },
  { id: 'reader', label: 'Lector', mobileLabel: 'Leer', icon: BookOpen },
  { id: 'members', label: 'Miembros', mobileLabel: 'Grupo', icon: Users },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes', icon: Settings },
  { id: 'reminders', label: 'Recordatorios', mobileLabel: 'Avisos', icon: Bell },
];

const PASTOR_NAV_ITEMS: NavItem[] = [
  { id: 'create', label: 'Crear plantilla', mobileLabel: 'Plantilla', icon: FilePlus2 },
  { id: 'library', label: 'Devocionales', mobileLabel: 'Planes', icon: Library },
  { id: 'members', label: 'Miembros', mobileLabel: 'Avance', icon: Users },
  { id: 'areas', label: 'Áreas', mobileLabel: 'Áreas', icon: FolderTree },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes', icon: Settings },
];

const AREA_LEADER_NAV_ITEMS: NavItem[] = [
  { id: 'library', label: 'Devocional del área', mobileLabel: 'Equipo', icon: Library },
  { id: 'area-selection', label: 'Elegir devocional', mobileLabel: 'Elegir', icon: Compass },
  { id: 'reader', label: 'Mi lectura', mobileLabel: 'Leer', icon: BookOpen },
  { id: 'members', label: 'Seguimiento', mobileLabel: 'Avance', icon: Users },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes', icon: Settings },
];

const MEMBER_NAV_ITEMS: NavItem[] = [
  { id: 'library', label: 'Devocionales', mobileLabel: 'Planes', icon: Library },
  { id: 'reader', label: 'Lectura de hoy', mobileLabel: 'Hoy', icon: BookOpen },
  { id: 'verses', label: 'Mis versículos', mobileLabel: 'Citas', icon: Bookmark },
  { id: 'reminders', label: 'Recordatorios', mobileLabel: 'Avisos', icon: Bell },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes', icon: Settings },
];

const PREVIEW_OPTIONS: Array<{
  id: AdminPreviewRole | null;
  label: string;
  desc: string;
}> = [
  { id: null, label: 'Administrador (real)', desc: 'Vista completa con IA, ajustes y meditación' },
  { id: 'pastor', label: 'Pastor', desc: 'Plantilla manual sin IA, áreas y comprensión' },
  { id: 'leader', label: 'Encargado', desc: 'Elegir devocional y seguimiento de su área' },
  { id: 'member', label: 'Miembro', desc: 'Lectura diaria, versículos y bloqueo Día 6' },
];

export function TopNav({
  activeTab,
  onSelectTab,
  isAuthenticated,
  isAdmin,
  isPastor = false,
  isAreaLeader,
  canPreviewRoles = false,
  previewRole = null,
  onSelectPreviewRole,
  unreadNotificationsCount = 0,
  roleNotifications = [],
  onSelectNotification,
  userDisplayLabel,
  authReady,
  onSignIn,
  onSignOut,
}: TopNavProps) {
  const [previewMenuOpen, setPreviewMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const previewMenuRef = useRef<HTMLDivElement | null>(null);
  const notifMenuRef = useRef<HTMLDivElement | null>(null);
  const effectiveNotifCount = roleNotifications.length || unreadNotificationsCount;

  useEffect(() => {
    if (!previewMenuOpen && !notifMenuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (previewMenuRef.current && !previewMenuRef.current.contains(event.target as Node)) {
        setPreviewMenuOpen(false);
      }
      if (notifMenuRef.current && !notifMenuRef.current.contains(event.target as Node)) {
        setNotifMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPreviewMenuOpen(false);
        setNotifMenuOpen(false);
      }
    };
    window.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [previewMenuOpen, notifMenuOpen]);

  const navItems = isAuthenticated
    ? isAdmin
      ? ADMIN_NAV_ITEMS
      : isPastor
        ? PASTOR_NAV_ITEMS
        : isAreaLeader
          ? AREA_LEADER_NAV_ITEMS
          : MEMBER_NAV_ITEMS
    : [];
  const defaultTab: AppTab = isAdmin || isPastor ? 'create' : 'library';
  const showMobileDock =
    navItems.length > 0 && activeTab !== 'editor' && !(isPastor && activeTab === 'create');
  const activePreviewLabel =
    previewRole === 'pastor'
      ? 'Pastor'
      : previewRole === 'leader'
        ? 'Encargado'
        : previewRole === 'member'
          ? 'Miembro'
          : null;

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-[#E6E0D6] bg-[#FAF8F4]/95 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 md:h-16 flex items-center justify-between gap-3 sm:gap-5">
          {/* Zone 1: Brand Wordmark + subtle role label */}
          <div className="flex items-baseline gap-2.5 shrink-0 min-w-0">
            <button
              type="button"
              onClick={() => isAuthenticated && onSelectTab(defaultTab)}
              className="font-editorial text-xl sm:text-2xl font-medium tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 hover:text-[#234232] transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234232]"
            >
              Fuego Nuevo
            </button>
            {isAuthenticated && (
              <span className="text-[11px] sm:text-xs text-[#6B655E] whitespace-nowrap">
                {isAdmin ? 'Admin' : isPastor ? 'Pastor' : isAreaLeader ? 'Encargado' : 'Miembro'}
              </span>
            )}
          </div>

          {/* Zone 2: Desktop role-scoped single-line nav links */}
          {navItems.length > 0 && (
            <nav
              aria-label="Navegación principal"
              className="hidden md:flex items-center gap-4 lg:gap-6 text-sm"
            >
              {navItems.map((item) => {
                const isActive =
                  activeTab === item.id || (activeTab === 'editor' && item.id === 'library');
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onSelectTab(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                    className={`relative py-2 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234232] ${
                      isActive
                        ? 'text-[#1C1917] font-semibold'
                        : 'text-[#6B655E] hover:text-[#1C1917] font-medium'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <span>{item.label}</span>
                      {item.id === 'reminders' && effectiveNotifCount > 0 && (
                        <span
                          aria-label={`${effectiveNotifCount} avisos pendientes`}
                          className="w-2 h-2 rounded-full bg-[#B45309]"
                        />
                      )}
                    </span>
                    {isActive && (
                      <motion.span
                        layoutId="nav-active-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                        className="absolute inset-x-0 bottom-0 h-0.5 bg-[#234232] rounded-full"
                      />
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Admin role preview switcher + auth action */}
          <div className="flex items-center gap-2 shrink-0">
            {isAuthenticated && canPreviewRoles && onSelectPreviewRole && (
              <div className="relative" ref={previewMenuRef}>
                <button
                  type="button"
                  onClick={() => setPreviewMenuOpen((open) => !open)}
                  aria-haspopup="menu"
                  aria-expanded={previewMenuOpen}
                  title="Probar vista como Pastor, Encargado o Miembro"
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 min-h-[40px] text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    previewRole
                      ? 'bg-[#ECF2ED] border-[#234232] text-[#234232]'
                      : 'bg-white border-[#D8D0C3] text-[#1C1917] hover:bg-[#F2EDE4]'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5 text-[#234232] shrink-0" aria-hidden="true" />
                  <span className="hidden sm:inline">
                    {activePreviewLabel ? `Prueba: ${activePreviewLabel}` : 'Probar vista'}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-[#6B655E] shrink-0" aria-hidden="true" />
                </button>

                {previewMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Seleccionar vista de prueba"
                    className="absolute right-0 mt-2 w-72 bg-white border border-[#E6E0D6] rounded-xl shadow-xl py-1.5 z-50"
                  >
                    <div className="px-3.5 py-2 border-b border-[#F0EBE1]">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655E]">
                        Probar sistema como
                      </p>
                    </div>
                    {PREVIEW_OPTIONS.map((option) => {
                      const selected = previewRole === option.id;
                      return (
                        <button
                          key={option.id ?? 'admin'}
                          type="button"
                          role="menuitemradio"
                          aria-checked={selected}
                          onClick={() => {
                            setPreviewMenuOpen(false);
                            onSelectPreviewRole(option.id);
                          }}
                          className={`w-full px-3.5 py-2.5 text-left flex items-start justify-between gap-2 transition-colors ${
                            selected ? 'bg-[#F4F8F5]' : 'hover:bg-[#FAF8F4]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#1C1917]">{option.label}</p>
                            <p className="text-[11px] text-[#6B655E] leading-snug">{option.desc}</p>
                          </div>
                          {selected && (
                            <Check className="w-4 h-4 text-[#234232] shrink-0 mt-0.5" aria-hidden="true" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {isAuthenticated && (
              <div className="relative" ref={notifMenuRef}>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewMenuOpen(false);
                    setNotifMenuOpen((open) => !open);
                  }}
                  aria-haspopup="menu"
                  aria-expanded={notifMenuOpen}
                  aria-label="Notificaciones semanales y recordatorios"
                  title="Notificaciones semanales y recordatorios"
                  className={`relative p-2 min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg border transition-colors ${
                    activeTab === 'reminders' || notifMenuOpen
                      ? 'bg-[#234232] border-[#234232] text-white'
                      : 'border-[#D8D0C3] bg-white text-[#57534E] hover:bg-[#F2EDE4]'
                  }`}
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {effectiveNotifCount > 0 && (
                    <span
                      aria-label={`${effectiveNotifCount} avisos pendientes`}
                      className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#B45309] text-white text-[10px] font-semibold flex items-center justify-center leading-none shadow-xs"
                    >
                      {effectiveNotifCount}
                    </span>
                  )}
                </button>

                {notifMenuOpen && (
                  <div
                    role="menu"
                    aria-label="Notificaciones semanales"
                    className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-[#E6E0D6] rounded-xl shadow-xl overflow-hidden z-50"
                  >
                    <div className="px-4 py-3 border-b border-[#F0EBE1] flex items-center justify-between gap-2 bg-[#FAF8F4]">
                      <p className="text-xs font-semibold text-[#1C1917]">
                        Avisos semanales
                      </p>
                      <span className="text-[11px] text-[#6B655E]">
                        {isAdmin ? 'Admin' : isPastor ? 'Pastor' : isAreaLeader ? 'Encargado' : 'Miembro'}
                      </span>
                    </div>

                    <div className="max-h-80 overflow-y-auto divide-y divide-[#F0EBE1]">
                      {roleNotifications.length > 0 ? (
                        roleNotifications.map((notif) => (
                          <div key={notif.id} className="p-3.5 space-y-2 hover:bg-[#FAF8F4] transition-colors">
                            <div className="space-y-0.5">
                              <p className="text-[10px] font-semibold uppercase tracking-wider text-[#7A5912]">
                                {notif.scheduledLabel}
                              </p>
                              <p className="text-xs font-semibold text-[#1C1917] leading-snug">
                                {notif.title}
                              </p>
                              <p className="text-xs text-[#57534E] leading-relaxed">
                                {notif.body}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setNotifMenuOpen(false);
                                if (onSelectNotification) {
                                  onSelectNotification(notif);
                                } else {
                                  onSelectTab(notif.targetTab);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
                            >
                              <span>{notif.ctaLabel}</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        ))
                      ) : (
                        <div className="p-4 text-xs text-[#57534E] leading-relaxed">
                          No tienes avisos semanales pendientes hoy.{' '}
                          {isAdmin || isPastor
                            ? 'Se activan 2 días antes de concluir el devocional (desde el jueves).'
                            : isAreaLeader
                              ? 'Se activan 1 día antes (desde el viernes) para programar la siguiente semana.'
                              : 'Se activan cada lunes para iniciar el Día 1 de tu devocional.'}
                        </div>
                      )}
                    </div>

                    <div className="px-4 py-2.5 border-t border-[#F0EBE1] bg-[#FAF8F4]">
                      <button
                        type="button"
                        onClick={() => {
                          setNotifMenuOpen(false);
                          onSelectTab('reminders');
                        }}
                        className="w-full inline-flex items-center justify-between text-xs font-medium text-[#234232] hover:text-[#1A3326] py-1"
                      >
                        <span>Configurar avisos y notificaciones push</span>
                        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
            {!authReady ? (
              <span className="text-xs text-[#6B655E] whitespace-nowrap shrink-0">
                Cargando...
              </span>
            ) : isAuthenticated ? (
              <button
                type="button"
                onClick={onSignOut}
                aria-label={`Cerrar sesión de ${userDisplayLabel || 'usuario'}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 sm:px-3.5 sm:py-2 min-h-[40px] text-xs font-medium text-[#1C1917] border border-[#D8D0C3] rounded-lg hover:bg-[#F2EDE4] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                <span className="max-w-[96px] sm:max-w-[130px] truncate">
                  {userDisplayLabel || 'Mi cuenta'}
                </span>
                <LogOut className="w-3.5 h-3.5 text-[#6B655E]" aria-hidden="true" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] active:scale-[0.98] transition-all whitespace-nowrap shrink-0"
              >
                Iniciar sesión
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Fixed Mobile Bottom Tab Dock (Thumb-Zone Navigation) */}
      {showMobileDock && (
        <nav
          aria-label="Navegación móvil"
          className="md:hidden fixed bottom-0 left-0 right-0 z-30 border-t border-[#E6E0D6] bg-[#FAF8F4]/95 backdrop-blur-md pb-[env(safe-area-inset-bottom)] shadow-[0_-4px_20px_rgba(28,25,23,0.06)]"
        >
          <div className="flex items-stretch justify-around px-1 h-16">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 transition-colors active:scale-95 ${
                    isActive ? 'text-[#234232]' : 'text-[#6B655E]'
                  }`}
                >
                  {isActive && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                      className="absolute top-1 w-8 h-1 rounded-full bg-[#234232]"
                    />
                  )}
                  <div className="relative">
                    <Icon
                      className={`w-[19px] h-[19px] transition-transform ${
                        isActive ? 'scale-110 stroke-[2.25]' : ''
                      }`}
                      aria-hidden="true"
                    />
                    {item.id === 'reminders' && effectiveNotifCount > 0 && !isActive && (
                      <span
                        aria-hidden="true"
                        className="absolute -top-0.5 -right-1 w-2 h-2 rounded-full bg-[#B45309]"
                      />
                    )}
                  </div>
                  <span
                    className={`text-[10px] tracking-tight truncate max-w-full ${
                      isActive ? 'font-semibold' : 'font-medium'
                    }`}
                  >
                    {item.mobileLabel}
                  </span>
                </button>
              );
            })}
          </div>
        </nav>
      )}
    </>
  );
}
