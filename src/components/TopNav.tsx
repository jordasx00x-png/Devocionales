import { LogOut } from 'lucide-react';
import type { AppTab } from '../types/devotional';

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  isAuthenticated: boolean;
  isAdmin: boolean;
  isAreaLeader: boolean;
  userDisplayLabel: string | null;
  authReady: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const ADMIN_NAV_ITEMS: Array<{ id: AppTab; label: string; mobileLabel: string }> = [
  { id: 'create', label: 'Crear devocional', mobileLabel: 'Crear' },
  { id: 'library', label: 'Devocionales', mobileLabel: 'Grupo' },
  { id: 'reader', label: 'Lector', mobileLabel: 'Lectura' },
  { id: 'members', label: 'Miembros', mobileLabel: 'Miembros' },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes' },
  { id: 'reminders', label: 'Recordatorios', mobileLabel: 'Avisos' },
];

const AREA_LEADER_NAV_ITEMS: Array<{ id: AppTab; label: string; mobileLabel: string }> = [
  { id: 'library', label: 'Devocional del área', mobileLabel: 'Mi equipo' },
  { id: 'area-selection', label: 'Elegir devocional', mobileLabel: 'Elegir' },
  { id: 'reader', label: 'Mi lectura', mobileLabel: 'Lectura' },
  { id: 'members', label: 'Seguimiento', mobileLabel: 'Seguimiento' },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes' },
  { id: 'reminders', label: 'Recordatorios', mobileLabel: 'Avisos' },
];

const MEMBER_NAV_ITEMS: Array<{ id: AppTab; label: string; mobileLabel: string }> = [
  { id: 'library', label: 'Devocionales', mobileLabel: 'Devocionales' },
  { id: 'reader', label: 'Lectura de hoy', mobileLabel: 'Lectura' },
  { id: 'verses', label: 'Mis versículos', mobileLabel: 'Versículos' },
  { id: 'reminders', label: 'Recordatorios', mobileLabel: 'Avisos' },
  { id: 'settings', label: 'Configuración', mobileLabel: 'Ajustes' },
];

export function TopNav({
  activeTab,
  onSelectTab,
  isAuthenticated,
  isAdmin,
  isAreaLeader,
  userDisplayLabel,
  authReady,
  onSignIn,
  onSignOut,
}: TopNavProps) {
  const navItems = isAuthenticated ? (isAdmin ? ADMIN_NAV_ITEMS : isAreaLeader ? AREA_LEADER_NAV_ITEMS : MEMBER_NAV_ITEMS) : [];
  const defaultTab: AppTab = isAdmin ? 'create' : 'library';

  return (
    <header className="border-b border-[#E6E0D6] bg-[#FAF8F4]">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-6">
        {/* Zone 1: Brand Wordmark + optional subtle role text for Admin */}
        <div className="flex items-baseline gap-3 shrink-0">
          <button
            type="button"
            onClick={() => isAuthenticated && onSelectTab(defaultTab)}
            className="font-editorial text-2xl font-medium tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234232]"
          >
            Fuego Nuevo
          </button>
          {isAuthenticated && (
            <span className="hidden sm:inline text-xs text-[#6B655E] whitespace-nowrap">
              {isAdmin ? 'Administrador' : isAreaLeader ? 'Encargado' : 'Miembro'}
            </span>
          )}
        </div>

        {/* Zone 2: Role-scoped single-line nav links */}
        {navItems.length > 0 && (
          <nav
            aria-label="Navegación principal"
            className="hidden md:flex items-center gap-6 text-sm"
          >
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#234232] ${
                    isActive
                      ? 'border-[#234232] text-[#1C1917] font-semibold'
                      : 'border-transparent text-[#6B655E] hover:text-[#1C1917] font-medium'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>
        )}

        {/* Zone 3: Single auth action */}
        <div className="flex items-center shrink-0">
          {!authReady ? (
            <span className="text-xs text-[#6B655E] whitespace-nowrap shrink-0">
              Cargando...
            </span>
          ) : isAuthenticated ? (
            <button
              type="button"
              onClick={onSignOut}
              aria-label={`Cerrar sesión de ${userDisplayLabel || 'usuario'}`}
              className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] text-xs font-medium text-[#1C1917] border border-[#D8D0C3] rounded-lg hover:bg-[#F2EDE4] transition-colors whitespace-nowrap shrink-0"
            >
              <span className="max-w-[130px] truncate">
                {userDisplayLabel || 'Mi cuenta'}
              </span>
              <LogOut className="w-3.5 h-3.5 text-[#6B655E]" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap shrink-0"
            >
              Iniciar sesión
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile navigation row */}
      {navItems.length > 0 && (
        <nav
          aria-label="Navegación móvil"
          className="md:hidden border-t border-[#EAE5DC] px-4 py-2 flex items-center justify-between gap-2 overflow-x-auto"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`py-1.5 text-xs whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                  isActive
                    ? 'border-[#234232] text-[#1C1917] font-semibold'
                    : 'border-transparent text-[#6B655E] font-medium'
                }`}
              >
                {item.mobileLabel}
              </button>
            );
          })}
        </nav>
      )}
    </header>
  );
}
