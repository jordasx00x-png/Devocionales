import { useEffect, useState } from 'react';
import { BriefcaseBusiness, Eye, Plus, Save, Shield, Trash2, UserPlus, UsersRound, X } from 'lucide-react';
import type { AdminPreviewRole, ChurchArea, GroupDevotional, GroupMemberRecord, PastorRecord } from '../types/devotional';
import { isAreaDevotionalExpired } from '../utils/planLogic';
import { InstallAppCard } from './InstallAppCard';

interface SettingsViewProps {
  isAdmin: boolean;
  isPastor?: boolean;
  currentName: string;
  isSavingName: boolean;
  onSaveName: (name: string) => Promise<void>;
  areas: ChurchArea[];
  members: GroupMemberRecord[];
  pastors?: PastorRecord[];
  devotionals: GroupDevotional[];
  onCreateArea: (name: string) => Promise<void>;
  onAssignAreaLeader: (areaId: string, leaderUid: string) => Promise<void>;
  onAssignMemberArea: (memberUid: string, areaId: string) => Promise<void>;
  onClearAreaDevotional: (areaId: string) => Promise<void>;
  onAddPastor?: (memberUid: string) => Promise<void>;
  onRemovePastor?: (pastorUid: string) => Promise<void>;
  onSelectPreviewRole?: (role: AdminPreviewRole | null) => void;
}

export function SettingsView({
  isAdmin,
  isPastor = false,
  currentName,
  isSavingName,
  onSaveName,
  areas,
  members,
  pastors = [],
  devotionals,
  onCreateArea,
  onAssignAreaLeader,
  onAssignMemberArea,
  onClearAreaDevotional,
  onAddPastor,
  onRemovePastor,
  onSelectPreviewRole,
}: SettingsViewProps) {
  const [name, setName] = useState(currentName);
  const [areaName, setAreaName] = useState('');
  const [isCreatingArea, setIsCreatingArea] = useState(false);
  const [selectedPastorCandidate, setSelectedPastorCandidate] = useState('');
  const [isUpdatingPastor, setIsUpdatingPastor] = useState(false);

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

  const handleAddPastor = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!onAddPastor || !selectedPastorCandidate) return;
    setIsUpdatingPastor(true);
    try {
      await onAddPastor(selectedPastorCandidate);
      setSelectedPastorCandidate('');
    } catch {
      // The parent shows the error toast.
    } finally {
      setIsUpdatingPastor(false);
    }
  };

  const pastorUidSet = new Set(pastors.map((p) => p.uid));
  const activeMembers = members.filter((member) => member.active && !pastorUidSet.has(member.uid));

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-8">
      <div className="border-b border-[#E6E0D6] pb-6">
        <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">Configuración</h1>
        <p className="mt-2 text-sm text-[#57534E]">
          {isAdmin
            ? 'Actualiza el nombre de tu cuenta, administra a los pastores y organiza las áreas de la iglesia.'
            : isPastor
              ? 'Actualiza el nombre de tu cuenta pastoral.'
              : 'Actualiza el nombre de tu cuenta.'}
        </p>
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

      <InstallAppCard />

      {isAdmin && onSelectPreviewRole && (
        <section className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-[#ECF2ED] text-[#234232]">
              <Eye className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                Probar vista de otros roles
              </h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Recorre el sistema exactamente como lo ven los pastores, encargados de área o miembros. Es una simulación local y no altera tus datos en Firebase.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {(
              [
                {
                  role: 'pastor' as const,
                  title: 'Vista de Pastor',
                  desc: 'Plantilla manual sin IA, apartado de áreas, seguimiento sin meditación privada y reportes semanales.',
                  cta: 'Probar como Pastor',
                },
                {
                  role: 'leader' as const,
                  title: 'Vista de Encargado',
                  desc: 'Elegir devocional semanal para su equipo, lectura del área y seguimiento de sus miembros.',
                  cta: 'Probar como Encargado',
                },
                {
                  role: 'member' as const,
                  title: 'Vista de Miembro',
                  desc: 'Lectura diaria con bloqueo por fecha y Día 6, versículos destacados y recordatorios.',
                  cta: 'Probar como Miembro',
                },
              ]
            ).map((card) => (
              <div
                key={card.role}
                className="flex flex-col justify-between gap-4 rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] p-4"
              >
                <div className="space-y-1">
                  <h3 className="font-medium text-sm text-[#1C1917]">{card.title}</h3>
                  <p className="text-xs text-[#57534E] leading-relaxed">{card.desc}</p>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectPreviewRole(card.role)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{card.cta}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {isAdmin && onAddPastor && onRemovePastor && (
        <section className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-5">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-[#ECF2ED] text-[#234232]">
              <Shield className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">Pastores</h2>
              <p className="mt-1 text-sm text-[#57534E]">
                Categoría independiente fuera de áreas y encargados. Los pastores pueden ver miembros, respuestas de comprensión, áreas con sus encargados, descargar reportes semanales y crear devocionales con plantilla manual (sin IA). No ven respuestas de meditación.
              </p>
            </div>
          </div>

          <form onSubmit={(event) => void handleAddPastor(event)} className="flex flex-col sm:flex-row gap-3 sm:items-end border-b border-[#EAE5DC] pb-5">
            <label className="flex-1 space-y-1.5">
              <span className="text-sm font-medium text-[#1C1917]">Añadir usuario a Pastores</span>
              <select
                value={selectedPastorCandidate}
                onChange={(event) => setSelectedPastorCandidate(event.target.value)}
                disabled={isUpdatingPastor || activeMembers.length === 0}
                className="w-full px-3.5 py-2.5 min-h-[44px] border border-[#D8D0C3] rounded-lg bg-white text-sm focus:outline-none focus:ring-2 focus:ring-[#234232]"
              >
                <option value="">
                  {activeMembers.length === 0
                    ? 'No hay usuarios disponibles para añadir'
                    : 'Selecciona un usuario registrado...'}
                </option>
                {activeMembers.map((member) => (
                  <option key={member.uid} value={member.uid}>
                    {member.displayName}
                    {member.areaId
                      ? ` (${areas.find((a) => a.id === member.areaId)?.name || 'Con área'})`
                      : ''}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              disabled={isUpdatingPastor || !selectedPastorCandidate}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#234232] text-white rounded-lg text-sm font-medium hover:bg-[#1A3326] disabled:opacity-50 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" aria-hidden="true" />
              <span>{isUpdatingPastor ? 'Agregando…' : 'Añadir Pastor'}</span>
            </button>
          </form>

          {pastors.length === 0 ? (
            <p className="text-sm text-[#6B655E]">
              Aún no hay pastores registrados en esta categoría.
            </p>
          ) : (
            <div className="space-y-2.5">
              {pastors.map((pastor) => (
                <div
                  key={pastor.uid}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-[#1C1917] truncate">
                      {pastor.displayName}
                    </p>
                    <p className="text-xs text-[#234232]">
                      Rol pastoral · Sin área asignada ni cargo de encargado
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isUpdatingPastor}
                    onClick={async () => {
                      setIsUpdatingPastor(true);
                      try {
                        await onRemovePastor(pastor.uid);
                      } catch {
                        // parent shows error
                      } finally {
                        setIsUpdatingPastor(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-2 min-h-[38px] text-xs font-medium border border-[#ECCBC2] bg-white text-[#8C2D19] rounded-lg hover:bg-[#FDF3F0] disabled:opacity-50 transition-colors whitespace-nowrap"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Quitar de pastores</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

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
                const leader = activeMembers.find((member) => member.uid === area.leaderUid);
                const assignedDevotional = devotionals.find((plan) => plan.id === area.assignedDevotionalId);
                const nextDevotional = area.nextDevotionalId
                  ? devotionals.find((plan) => plan.id === area.nextDevotionalId)
                  : undefined;
                return (
                  <div key={area.id} className="grid grid-cols-1 sm:grid-cols-[1fr_minmax(240px,0.8fr)] gap-3 items-center rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-4">
                    <div className="flex items-center gap-3 min-w-0">
                      <BriefcaseBusiness className="w-4 h-4 text-[#234232] shrink-0" aria-hidden="true" />
                      <div className="min-w-0">
                        <p className="font-medium text-sm text-[#1C1917] truncate">{area.name}</p>
                        <p className="text-xs text-[#6B655E]">{leader ? `Encargado: ${leader.displayName}` : 'Sin encargado asignado'}</p>
                        <p className="text-xs text-[#57534E] mt-1">
                          Devocional: {area.assignedDevotionalId ? assignedDevotional?.title || 'Asignado' : 'Sin devocional asignado'}
                          {area.assignedDevotionalId && isAreaDevotionalExpired(area) && (
                            <span className="ml-1.5 font-semibold text-[#8C2D19]">
                              · Bloqueado al término del Día 6
                            </span>
                          )}
                        </p>
                        {area.nextDevotionalId && (
                          <p className="text-xs text-[#234232] mt-0.5">
                            Siguiente semana (lunes): {nextDevotional?.title || 'Programado'}
                          </p>
                        )}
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

