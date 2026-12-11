import { useEffect, useState } from 'react';
import { BriefcaseBusiness, BookOpen, Plus, Save, UsersRound, X } from 'lucide-react';
import type { ChurchArea, GroupDevotional, GroupMemberRecord } from '../types/devotional';

interface SettingsViewProps {
  isAdmin: boolean;
  currentName: string;
  isSavingName: boolean;
  onSaveName: (name: string) => Promise<void>;
  areas: ChurchArea[];
  members: GroupMemberRecord[];
  devotionals: GroupDevotional[];
  onCreateArea: (name: string) => Promise<void>;
  onAssignAreaLeader: (areaId: string, leaderUid: string) => Promise<void>;
  onAssignMemberArea: (memberUid: string, areaId: string) => Promise<void>;
  onClearAreaDevotional: (areaId: string) => Promise<void>;
}

export function SettingsView({
  isAdmin,
  currentName,
  isSavingName,
  onSaveName,
  areas,
  members,
  devotionals,
  onCreateArea,
  onAssignAreaLeader,
  onAssignMemberArea,
  onClearAreaDevotional,
}: SettingsViewProps) {
  const [name, setName] = useState(currentName);
  const [areaName, setAreaName] = useState('');
  const [isCreatingArea, setIsCreatingArea] = useState(false);

  useEffect(() => setName(currentName), [currentName]);

  const saveName = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSaveName(name.trim());
  };

  const createArea = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = areaName.trim();
    if (!cleaned) return;
    setIsCreatingArea(true);
    try {
      await onCreateArea(cleaned);
      setAreaName('');
    } catch {
      // The parent shows the save error; keep the entered area name for retry.
    } finally {
      setIsCreatingArea(false);
    }
  };

  const activeMembers = members.filter((member) => member.active);

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-8">
      <div className="border-b border-[#E6E0D6] pb-6">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">Configuración</h1>
        <p className="mt-2 text-sm text-[#57534E]">Actualiza el nombre de tu cuenta y administra las áreas de la iglesia.</p>
      </div>

      <section className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-4">
        <div>
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">Nombre de la cuenta</h2>
          <p className="mt-1 text-sm text-[#57534E]">Este nombre se mostrará en la aplicación y al administrador.</p>
        </div>
        <form onSubmit={(event) => void saveName(event)} className="flex flex-col sm:flex-row gap-3 sm:items-end">
          <label className="flex-1 space-y-1.5">
            <span className="text-sm font-medium text-[#1C1917]">Nombre y apellidos</span>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={80}
              required
              autoComplete="name"
              className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#D8D0C3] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#234232]"
            />
          </label>
          <button
            type="submit"
            disabled={isSavingName || !name.trim() || name.trim() === currentName}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#234232] text-white rounded-lg text-sm font-medium hover:bg-[#1A3326] disabled:opacity-50"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            {isSavingName ? 'Guardando…' : 'Guardar nombre'}
          </button>
        </form>
      </section>

      {isAdmin && (
        <section className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-[#ECF2ED] text-[#234232]"><UsersRound className="w-5 h-5" aria-hidden="true" /></div>
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">Áreas de la iglesia</h2>
              <p className="mt-1 text-sm text-[#57534E]">Crea áreas y asigna a un miembro activo como encargado.</p>
            </div>
          </div>

          <form onSubmit={(event) => void createArea(event)} className="flex flex-col sm:flex-row gap-3 sm:items-end border-b border-[#EAE5DC] pb-5">
            <label className="flex-1 space-y-1.5">
              <span className="text-sm font-medium text-[#1C1917]">Nueva área</span>
              <input
                value={areaName}
                onChange={(event) => setAreaName(event.target.value)}
                maxLength={80}
                placeholder="Ej. Alabanza, Jóvenes, Niños"
                required
                className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#D8D0C3] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#234232]"
              />
            </label>
            <button
              type="submit"
              disabled={isCreatingArea || !areaName.trim()}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#234232] text-white rounded-lg text-sm font-medium hover:bg-[#1A3326] disabled:opacity-50"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              {isCreatingArea ? 'Creando…' : 'Crear área'}
            </button>
          </form>

          {areas.length === 0 ? (
            <p className="text-sm text-[#6B655E]">Todavía no hay áreas creadas.</p>
          ) : (
            <div className="space-y-3">
              {areas.map((area) => {
                const leader = members.find((member) => member.uid === area.leaderUid);
                const assignedDevotional = devotionals.find((plan) => plan.id === area.assignedDevotionalId);
                return (
                  <div key={area.id} className="grid grid-cols-1 sm:grid-cols-[1fr_minmax(240px,0.8fr)] gap-3 items-center rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <BriefcaseBusiness className="w-4 h-4 text-[#234232] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[#1C1917] truncate">{area.name}</p>
                        <p className="text-xs text-[#6B655E]">{leader ? `Encargado: ${leader.displayName}` : 'Sin encargado asignado'}</p>
                        <p className="text-xs text-[#57534E] mt-1">
                          Devocional: {area.assignedDevotionalId ? assignedDevotional?.title || 'Asignado' : 'Sin devocional asignado'}
                        </p>
                        {area.assignedDevotionalId && (
                          <button
                            type="button"
                            onClick={() => void onClearAreaDevotional(area.id).catch(() => {})}
                            className="inline-flex items-center gap-1.5 mt-2 px-2.5 py-1.5 min-h-[34px] text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#8C2D19] hover:bg-[#FDF3F0] transition-colors"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Quitar devocional del grupo</span>
                          </button>
                        )}
                      </div>
                    </div>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#57534E]">Asignar encargado</span>
                      <select
                        value={area.leaderUid}
                        onChange={(event) => void onAssignAreaLeader(area.id, event.target.value)}
                        className="w-full px-3 py-2.5 min-h-[42px] border border-[#D8D0C3] rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#234232]"
                      >
                        <option value="">Sin encargado</option>
                        {activeMembers.map((member) => (
                          <option key={member.uid} value={member.uid}>{member.displayName}</option>
                        ))}
                      </select>
                    </label>
                  </div>
                );
              })}
            </div>
          )}
          {activeMembers.length > 0 && areas.length > 0 && (
            <div className="border-t border-[#EAE5DC] pt-5 space-y-3">
              <h3 className="font-medium text-sm text-[#1C1917]">Área de cada miembro</h3>
              {activeMembers.map((member) => (
                <label key={member.uid} className="flex flex-col sm:flex-row sm:items-center gap-2 sm:justify-between text-sm">
                  <span className="text-[#57534E]">{member.displayName}</span>
                  <select
                    value={member.areaId || ''}
                    onChange={(event) => void onAssignMemberArea(member.uid, event.target.value)}
                    className="w-full sm:w-64 px-3 py-2 min-h-[40px] border border-[#D8D0C3] rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#234232]"
                  >
                    <option value="">Sin área</option>
                    {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
          {activeMembers.length === 0 && (
            <p className="text-xs text-[#8A8176]">Aún no hay miembros activos para asignar.</p>
          )}
        </section>
      )}
    </section>
  );
}
