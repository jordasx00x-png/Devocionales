import { useMemo, useState } from 'react';
import {
  BriefcaseBusiness,
  Lock,
  RefreshCw,
  Search,
  UserCheck,
  Users,
  UserX,
} from 'lucide-react';
import type {
  ChurchArea,
  GroupDevotional,
  GroupMemberRecord,
} from '../types/devotional';
import { isAreaDevotionalExpired } from '../utils/planLogic';

interface PastorAreasViewProps {
  areas: ChurchArea[];
  members: GroupMemberRecord[];
  devotionals: GroupDevotional[];
  isLoading: boolean;
  onRefresh: () => Promise<void>;
}

export function PastorAreasView({
  areas,
  members,
  devotionals,
  isLoading,
  onRefresh,
}: PastorAreasViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const memberByUid = useMemo(() => {
    const map = new Map<string, GroupMemberRecord>();
    for (const m of members) map.set(m.uid, m);
    return map;
  }, [members]);

  const devotionalById = useMemo(() => {
    const map = new Map<string, GroupDevotional>();
    for (const d of devotionals) map.set(d.id, d);
    return map;
  }, [devotionals]);

  const areaCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return areas
      .map((area) => {
        const leader = area.leaderUid ? memberByUid.get(area.leaderUid) || null : null;
        const areaMembers = members
          .filter((m) => m.areaId === area.id && m.uid !== area.leaderUid)
          .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
        const assignedDevotional = area.assignedDevotionalId
          ? devotionalById.get(area.assignedDevotionalId) || null
          : null;
        const nextDevotional = area.nextDevotionalId
          ? devotionalById.get(area.nextDevotionalId) || null
          : null;
        const isExpired = isAreaDevotionalExpired(area);
        return {
          area,
          leader,
          areaMembers,
          assignedDevotional,
          nextDevotional,
          isExpired,
        };
      })
      .filter(({ area, leader, areaMembers }) => {
        if (!q) return true;
        if (area.name.toLowerCase().includes(q)) return true;
        if (leader?.displayName.toLowerCase().includes(q)) return true;
        return areaMembers.some((m) => m.displayName.toLowerCase().includes(q));
      });
  }, [areas, members, memberByUid, devotionalById, searchQuery]);

  const unassignedMembers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const leaderUids = new Set(areas.map((a) => a.leaderUid).filter(Boolean));
    return members
      .filter((m) => !m.areaId && !leaderUids.has(m.uid))
      .filter((m) => (!q ? true : m.displayName.toLowerCase().includes(q)))
      .sort((a, b) => a.displayName.localeCompare(b.displayName, 'es'));
  }, [areas, members, searchQuery]);

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E0D6] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
            Áreas, encargados y miembros
          </h1>
          <p className="text-sm text-[#57534E]">
            Consulta cómo están organizadas las áreas de la iglesia, quién está como encargado, qué devocional semanal tienen asignado y qué miembros pertenecen a cada grupo.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-[#D8D0C3] bg-white text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Actualizar áreas</span>
        </button>
      </div>

      <div className="relative max-w-md">
        <Search
          className="w-4 h-4 text-[#8C847A] absolute left-3.5 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Buscar por área, encargado o miembro..."
          aria-label="Buscar área, encargado o miembro"
          className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#E6E0D6] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232] transition-colors"
        />
      </div>

      {areas.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-10 text-center space-y-2">
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
            Aún no hay áreas creadas
          </h2>
          <p className="text-sm text-[#57534E]">
            Cuando el administrador cree áreas y asigne encargados y miembros, aparecerán aquí organizadas.
          </p>
        </div>
      ) : areaCards.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-10 text-center space-y-2">
          <p className="font-editorial text-xl text-[#1C1917]">
            No se encontraron áreas o personas con esa búsqueda
          </p>
          <button
            type="button"
            onClick={() => setSearchQuery('')}
            className="text-xs font-medium text-[#234232] underline underline-offset-2"
          >
            Limpiar búsqueda
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {areaCards.map(({ area, leader, areaMembers, assignedDevotional, nextDevotional, isExpired }) => {
            const totalInArea = (leader ? 1 : 0) + areaMembers.length;
            return (
              <article
                key={area.id}
                className="bg-white border border-[#E6E0D6] rounded-2xl p-6 space-y-5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-3 border-b border-[#EFEAE0] pb-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="p-2.5 rounded-xl bg-[#ECF2ED] text-[#234232] shrink-0">
                      <BriefcaseBusiness className="w-5 h-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <h2 className="font-editorial text-2xl font-medium text-[#1C1917] truncate">
                        {area.name}
                      </h2>
                      <p className="text-xs text-[#6B655E] tabular-nums">
                        {totalInArea} {totalInArea === 1 ? 'integrante' : 'integrantes'} en el área
                      </p>
                    </div>
                  </div>
                </div>

                {/* Encargado */}
                <div className="rounded-xl border border-[#DCE6DF] bg-[#F4F8F5] px-4 py-3 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#234232]">
                    Encargado del área
                  </span>
                  {leader ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#1C1917]">
                        {leader.displayName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                          leader.active ? 'text-[#234232]' : 'text-[#8C2D19]'
                        }`}
                      >
                        {leader.active ? (
                          <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        {leader.active ? 'Activo' : 'Pausado'}
                      </span>
                    </div>
                  ) : (
                    <p className="text-sm text-[#6B655E] italic">Sin encargado asignado</p>
                  )}
                </div>

                {/* Devocional asignado */}
                <div className="rounded-xl border border-[#EAE5DC] bg-[#FAF8F4] px-4 py-3 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#6B655E]">
                    Devocional semanal
                  </span>
                  {area.assignedDevotionalId ? (
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-medium text-[#1C1917]">
                        {assignedDevotional?.title || 'Devocional asignado'}
                      </span>
                      {isExpired && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C2D19]">
                          <Lock className="w-3 h-3" aria-hidden="true" />
                          Bloqueado (Día 6)
                        </span>
                      )}
                    </div>
                  ) : (
                    <p className="text-sm text-[#6B655E] italic">Sin devocional asignado aún</p>
                  )}
                  {area.nextDevotionalId && (
                    <p className="text-xs font-medium text-[#234232] pt-1">
                      Siguiente semana (lunes): {nextDevotional?.title || 'Programado'}
                    </p>
                  )}
                </div>

                {/* Miembros del área */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#6B655E]">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Users className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                      Miembros ({areaMembers.length})
                    </span>
                  </div>

                  {areaMembers.length === 0 ? (
                    <p className="text-xs text-[#8C847A] italic bg-[#FAF8F4] border border-dashed border-[#E6E0D6] rounded-lg px-3.5 py-3">
                      Todavía no hay miembros asignados a esta área.
                    </p>
                  ) : (
                    <ul className="divide-y divide-[#F0EBE1] border border-[#EAE5DC] rounded-xl overflow-hidden bg-white">
                      {areaMembers.map((member) => (
                        <li
                          key={member.uid}
                          className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm"
                        >
                          <span className="text-[#1C1917] font-medium truncate">
                            {member.displayName}
                          </span>
                          <span
                            className={`text-xs font-medium shrink-0 ${
                              member.active ? 'text-[#234232]' : 'text-[#8C2D19]'
                            }`}
                          >
                            {member.active ? 'Activo' : 'Pausado'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {unassignedMembers.length > 0 && (
        <section className="bg-white border border-[#E6E0D6] rounded-2xl p-6 space-y-3">
          <div className="space-y-1">
            <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
              Miembros sin área asignada ({unassignedMembers.length})
            </h2>
            <p className="text-xs text-[#57534E]">
              Personas registradas que todavía no han sido asignadas a un grupo por el administrador.
            </p>
          </div>
          <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
            {unassignedMembers.map((member) => (
              <li
                key={member.uid}
                className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] text-sm"
              >
                <span className="text-[#1C1917] truncate">{member.displayName}</span>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    member.active ? 'text-[#234232]' : 'text-[#8C2D19]'
                  }`}
                >
                  {member.active ? 'Activo' : 'Pausado'}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </section>
  );
}
