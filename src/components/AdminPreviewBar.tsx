import { Eye, RotateCcw } from 'lucide-react';
import type { AdminPreviewRole, ChurchArea } from '../types/devotional';

interface AdminPreviewBarProps {
  previewRole: AdminPreviewRole;
  areas: ChurchArea[];
  selectedAreaId: string;
  onChangeAreaId: (areaId: string) => void;
  onSelectPreviewRole: (role: AdminPreviewRole | null) => void;
}

const ROLE_OPTIONS: Array<{ id: AdminPreviewRole; label: string }> = [
  { id: 'pastor', label: 'Pastor' },
  { id: 'leader', label: 'Encargado' },
  { id: 'member', label: 'Miembro' },
];

export function AdminPreviewBar({
  previewRole,
  areas,
  selectedAreaId,
  onChangeAreaId,
  onSelectPreviewRole,
}: AdminPreviewBarProps) {
  const showAreaPicker = previewRole === 'leader' || previewRole === 'member';
  const activeRoleLabel = ROLE_OPTIONS.find((opt) => opt.id === previewRole)?.label || 'Usuario';

  return (
    <div
      role="region"
      aria-label="Barra de vista previa de administrador"
      className="bg-[#234232] text-[#FAF8F4] border-b border-[#1A3326]"
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="inline-flex items-center gap-1.5 font-semibold text-[#E9D18B]">
            <Eye className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Modo prueba · Viendo como {activeRoleLabel}</span>
          </span>
          <span className="hidden sm:inline text-[#D5E1D9]">
            · Simulación local sin modificar datos reales de Firebase
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {showAreaPicker && (
            <label className="inline-flex items-center gap-1.5 text-xs">
              <span className="text-[#D5E1D9] whitespace-nowrap">Área:</span>
              <select
                value={selectedAreaId}
                onChange={(e) => onChangeAreaId(e.target.value)}
                aria-label="Seleccionar área simulada"
                className="px-2.5 py-1.5 min-h-[34px] text-xs bg-[#1A3326] text-white border border-[#3E6450] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#E9D18B]"
              >
                {areas.length === 0 ? (
                  <option value="preview_area_demo">Área de prueba</option>
                ) : (
                  areas.map((area) => (
                    <option key={area.id} value={area.id}>
                      {area.name}
                      {area.assignedDevotionalId ? '' : ' (sin devocional)'}
                    </option>
                  ))
                )}
                {previewRole === 'member' && (
                  <option value="__none__">Sin área asignada</option>
                )}
              </select>
            </label>
          )}

          <div
            className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#1A3326] border border-[#3E6450]"
            role="group"
            aria-label="Cambiar rol de prueba"
          >
            {ROLE_OPTIONS.map((option) => {
              const active = previewRole === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectPreviewRole(option.id)}
                  aria-pressed={active}
                  className={`px-2.5 py-1 min-h-[30px] text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white text-[#1C1917] shadow-2xs'
                      : 'text-[#E6E0D6] hover:text-white hover:bg-[#2A4D3B]'
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => onSelectPreviewRole(null)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold bg-[#E9D18B] text-[#1C1917] rounded-lg hover:bg-[#F3DF9F] transition-colors whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Volver a Admin</span>
          </button>
        </div>
      </div>
    </div>
  );
}
