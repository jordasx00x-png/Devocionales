import { useState } from 'react';
import { Check, CheckCircle2, Eye, Loader2, RefreshCw, ShieldCheck, Trash2, UserCheck, UserX, X, XCircle } from 'lucide-react';
import type { ChurchArea, GroupDevotional, GroupMemberRecord, MemberComplianceSummary, MemberPrivateReflections } from '../types/devotional';
import { WeeklyReportDownload } from './WeeklyReportDownload';
import { summarizeMemberPlanQuiz } from '../utils/planLogic';

interface GroupMembersViewProps {
  summaries: MemberComplianceSummary[];
  devotionals: GroupDevotional[];
  reportDevotionals?: GroupDevotional[];
  areas?: ChurchArea[];
  isAdmin?: boolean;
  isLoading: boolean;
  onRefresh: () => Promise<void>;
  onToggleMemberActive?: (uid: string, nextActive: boolean) => Promise<void>;
  onDeleteMember?: (uid: string) => Promise<void>;
  onViewMeditationAnswers?: (uid: string) => Promise<Record<string, MemberPrivateReflections>>;
  title?: string;
  description?: string;
}

export function GroupMembersView({
  summaries,
  devotionals,
  reportDevotionals = [],
  areas = [],
  isAdmin = false,
  isLoading,
  onRefresh,
  onToggleMemberActive,
  onDeleteMember,
  onViewMeditationAnswers,
  title = 'Miembros del grupo',
  description = 'Revisa el avance de los miembros.',
}: GroupMembersViewProps) {
  const publishedPlans = devotionals.filter((d) => isAdmin || d.published);
  const [memberToDelete, setMemberToDelete] = useState<GroupMemberRecord | null>(null);
  const [deletingMemberUid, setDeletingMemberUid] = useState<string | null>(null);
  const [selectedAudit, setSelectedAudit] = useState<{
    memberName: string;
    planTitle: string;
    audit: ReturnType<typeof summarizeMemberPlanQuiz>;
  } | null>(null);
  const [selectedMeditation, setSelectedMeditation] = useState<{
    memberName: string;
    plan: GroupDevotional;
    reflections?: MemberPrivateReflections;
    error?: string;
  } | null>(null);
  const [loadingMeditationUid, setLoadingMeditationUid] = useState<string | null>(null);
  const reportPlanList = reportDevotionals.length > 0 ? reportDevotionals : devotionals;

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E0D6] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
            {title}
          </h1>
          <p className="text-sm text-[#57534E]">
            {description}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <WeeklyReportDownload
            summaries={summaries}
            devotionals={reportPlanList}
            areas={areas}
            title={isAdmin ? 'Fuego Nuevo · Reporte general' : 'Fuego Nuevo · ' + title}
            isLoading={isLoading}
          />
          <button
          type="button"
          onClick={() => void onRefresh()}
          disabled={isLoading}
          className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium border border-[#D8D0C3] bg-white text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Actualizar lista</span>
          </button>
        </div>
      </div>

      {summaries.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-12 text-center space-y-3">
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
            Aún no hay miembros registrados
          </h2>
          <p className="text-sm text-[#57534E] max-w-md mx-auto">
            Cuando las personas de tu grupo inicien sesión con Google para leer los devocionales publicados, aparecerán aquí automáticamente.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {summaries.map(({ member, progressByPlanId }) => {
            const totalPublished = publishedPlans.length;
            const totalDaysTarget = totalPublished * 6;
            const totalCompletedDays = publishedPlans.reduce((sum, plan) => {
              const prog = progressByPlanId[plan.id];
              return sum + (prog?.completedCount ?? 0);
            }, 0);

            return (
              <div
                key={member.uid}
                className="bg-white border border-[#E6E0D6] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                <div className="space-y-3 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-3">
                    <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                      {member.displayName}
                    </h2>
                    <span className="text-xs text-[#6B655E]" aria-hidden="true">·</span>
                    <span
                      className={`text-xs font-medium ${
                        member.active ? 'text-[#234232]' : 'text-[#8C2D19]'
                      }`}
                    >
                      {member.active ? 'Acceso activo' : 'Acceso pausado'}
                    </span>
                    {totalDaysTarget > 0 && (
                      <>
                        <span className="text-xs text-[#6B655E]" aria-hidden="true">·</span>
                        <span className="text-xs text-[#57534E] tabular-nums">
                          {totalCompletedDays} de {totalDaysTarget} días cumplidos
                        </span>
                      </>
                    )}
                  </div>

                  {publishedPlans.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                      {publishedPlans.map((plan) => {
                        const prog = progressByPlanId[plan.id];
                        const done = prog?.completedCount ?? 0;
                        const total = plan.days.length || 6;
                        const pct = Math.round((done / total) * 100);
                        const quizSummary = summarizeMemberPlanQuiz(plan, prog);
                        return (
                          <div
                            key={plan.id}
                            className="bg-[#FAF8F4] border border-[#EAE5DC] rounded-lg px-3.5 py-2.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="font-medium text-[#1C1917] truncate">
                                {plan.title}
                              </span>
                              <span className="text-[#57534E] tabular-nums shrink-0">
                                {done}/{total} días
                              </span>
                            </div>
                            <div className="h-1 bg-[#E6E0D6] rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#234232] transition-all"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            {plan.days.some((day) => day.questions.length > 0) && (
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#57534E]">
                                <span>Preguntas para meditar:</span>
                                {plan.days.filter((day) => day.questions.length > 0).map((day) => {
                                  const answered = Boolean(prog?.days.find((entry) => entry.dayNumber === day.dayNumber)?.reflectionCompleted);
                                  return (
                                    <span key={day.dayNumber} className={answered ? 'inline-flex items-center gap-1 text-[#234232]' : 'text-[#8A8176]'} aria-label={`Día ${day.dayNumber}: ${answered ? 'respondidas' : 'pendientes'}`}>
                                      {answered && <Check className="w-3 h-3" aria-hidden="true" />}
                                      Día {day.dayNumber}
                                    </span>
                                  );
                                })}
                              </div>
                            )}
                            <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-[#57534E]">
                              <span className="truncate">
                                Cuestionario: <strong className="font-medium text-[#1C1917]">{quizSummary.correctCount}/{quizSummary.totalQuestions}</strong> aciertos
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  setSelectedAudit({
                                    memberName: member.displayName,
                                    planTitle: plan.title,
                                    audit: quizSummary,
                                  })
                                }
                                className="inline-flex items-center gap-1 text-[#234232] hover:text-[#1A3326] font-medium shrink-0 underline decoration-[#A8C5B5] underline-offset-2"
                              >
                                <Eye className="w-3 h-3" aria-hidden="true" />
                                <span>Ver respuestas</span>
                              </button>
                              {isAdmin && onViewMeditationAnswers && (
                                <button
                                  type="button"
                                  disabled={loadingMeditationUid === member.uid}
                                  onClick={async () => {
                                    setLoadingMeditationUid(member.uid);
                                    try {
                                      const privateMap = await onViewMeditationAnswers(member.uid);
                                      setSelectedMeditation({
                                        memberName: member.displayName,
                                        plan,
                                        reflections: privateMap[plan.id],
                                      });
                                    } catch (error) {
                                      console.error('Could not load private meditation answers:', error);
                                      setSelectedMeditation({
                                        memberName: member.displayName,
                                        plan,
                                        error: 'No se pudieron cargar las respuestas. Revisa los permisos de Firebase y vuelve a intentar.',
                                      });
                                    } finally {
                                      setLoadingMeditationUid(null);
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 text-[#234232] hover:text-[#1A3326] font-medium shrink-0 underline decoration-[#A8C5B5] underline-offset-2 disabled:opacity-60"
                                >
                                  {loadingMeditationUid === member.uid ? (
                                    <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <Eye className="w-3 h-3" aria-hidden="true" />
                                  )}
                                  <span>{loadingMeditationUid === member.uid ? 'Cargando…' : 'Ver meditación'}</span>
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-xs text-[#6B655E]">
                      Publica al menos un devocional semanal para seguir su cumplimiento.
                    </p>
                  )}
                </div>

                {onToggleMemberActive && <div className="shrink-0 flex items-center">
                  <button
                    type="button"
                    onClick={() => onToggleMemberActive && void onToggleMemberActive(member.uid, !member.active)}
                    className={`inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap ${
                      member.active
                        ? 'border-[#D8D0C3] bg-white text-[#57534E] hover:text-[#8C2D19] hover:border-[#ECCBC2]'
                        : 'border-[#234232] bg-[#234232] text-white hover:bg-[#1A3326]'
                    }`}
                  >
                    {member.active ? (
                      <>
                        <UserX className="w-4 h-4" aria-hidden="true" />
                        <span>Pausar acceso</span>
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Reactivar acceso</span>
                      </>
                    )}
                  </button>
                  {onDeleteMember && (
                    <button
                      type="button"
                      onClick={() => setMemberToDelete(member)}
                      className="inline-flex items-center gap-2 px-4 py-2 min-h-[44px] text-xs sm:text-sm font-medium rounded-lg border border-[#ECCBC2] bg-white text-[#8C2D19] hover:bg-[#FDF3F0] transition-colors whitespace-nowrap"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                      <span>Eliminar miembro</span>
                    </button>
                  )}
                </div>}
              </div>
            );
          })}
        </div>
      )}

      {memberToDelete && onDeleteMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-member-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          onClick={() => deletingMemberUid !== memberToDelete.uid && setMemberToDelete(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[#E6E0D6] space-y-5"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-2">
                <h3 id="delete-member-title" className="font-editorial text-xl font-medium text-[#1C1917]">
                  ¿Eliminar a {memberToDelete.displayName}?
                </h3>
                <p className="text-sm text-[#57534E]">
                  Se quitará de la lista y se bloqueará su acceso. Si es encargado, también se retirará de su área. Su progreso e historial se conservarán.
                </p>
              </div>
              <button
                type="button"
                disabled={deletingMemberUid === memberToDelete.uid}
                onClick={() => setMemberToDelete(null)}
                aria-label="Cerrar ventana"
                className="p-1.5 text-[#8C847A] hover:text-[#1C1917] rounded-lg hover:bg-[#F5F2EC] transition-colors disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <div className="flex justify-end gap-3 pt-1">
              <button
                type="button"
                disabled={deletingMemberUid === memberToDelete.uid}
                onClick={() => setMemberToDelete(null)}
                className="px-4 py-2.5 min-h-[44px] text-sm font-medium border border-[#D8D0C3] rounded-lg text-[#57534E] hover:bg-[#F5F2EC] disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={deletingMemberUid === memberToDelete.uid}
                onClick={async () => {
                  setDeletingMemberUid(memberToDelete.uid);
                  try {
                    await onDeleteMember(memberToDelete.uid);
                    setMemberToDelete(null);
                  } catch {
                    // The parent displays the save error.
                  } finally {
                    setDeletingMemberUid(null);
                  }
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium bg-[#8C2D19] text-white rounded-lg hover:bg-[#702414] disabled:opacity-60"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                {deletingMemberUid === memberToDelete.uid ? 'Eliminando…' : 'Eliminar miembro'}
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedAudit && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-xl border border-[#E6E0D6] overflow-hidden">
            <div className="flex items-start justify-between gap-4 p-5 sm:p-6 border-b border-[#E6E0D6]">
              <div>
                <h3 id="audit-modal-title" className="font-editorial text-xl sm:text-2xl font-medium text-[#1C1917]">
                  Cuestionarios de comprensión
                </h3>
                <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
                  Lector: <strong className="text-[#1C1917]">{selectedAudit.memberName}</strong> · Plan: {selectedAudit.planTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedAudit(null)}
                className="p-1.5 text-[#57534E] hover:text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] transition-colors"
                aria-label="Cerrar ventana"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="px-5 sm:px-6 py-3 bg-[#FAF8F4] border-b border-[#E6E0D6] flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#234232] font-medium">
                <ShieldCheck className="w-4 h-4 shrink-0 text-[#234232]" aria-hidden="true" />
                <span>Este panel muestra respuestas de comprensión. Las respuestas escritas de meditación se consultan aparte y solo las ve administración.</span>
              </div>
              <span className="font-medium text-[#1C1917] shrink-0 tabular-nums">
                {selectedAudit.audit.correctCount} / {selectedAudit.audit.totalQuestions} aciertos
              </span>
            </div>

            <div className="p-5 sm:p-6 overflow-y-auto space-y-6">
              {selectedAudit.audit.days.map((day) => (
                <div key={day.dayNumber} className="border border-[#EAE5DC] rounded-xl p-4 bg-white space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-[#F0EBE1] pb-2">
                    <div className="space-y-0.5">
                      <span className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                        Día {day.dayNumber} · Lectura: {day.passageRef}
                      </span>
                      <h4 className="text-sm font-medium text-[#1C1917]">{day.dayTitle}</h4>
                    </div>
                    <span className="text-xs font-medium px-2 py-0.5 rounded bg-[#F3EFE6] text-[#57534E] tabular-nums shrink-0">
                      {day.correctCount} / {day.totalCount} aciertos
                    </span>
                  </div>

                  <div className="space-y-3">
                    {day.items.map((item, qIdx) => (
                      <div key={qIdx} className="text-xs space-y-1.5 bg-[#FAF8F4] p-3 rounded-lg border border-[#EAE5DC]">
                        <p className="font-medium text-[#1C1917]">
                          {qIdx + 1}. {item.question}
                        </p>
                        <div>
                          {item.selectedIndex < 0 ? (
                            <span className="text-[#8C847A] italic">Sin responder aún por el miembro</span>
                          ) : item.isCorrect ? (
                            <span className="inline-flex items-center gap-1.5 text-[#234232] font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#234232] shrink-0" aria-hidden="true" />
                              <span>{item.selectedText} (Correcta)</span>
                            </span>
                          ) : (
                            <div className="space-y-1">
                              <span className="inline-flex items-center gap-1.5 text-[#8C2D19] font-medium">
                                <XCircle className="w-3.5 h-3.5 text-[#8C2D19] shrink-0" aria-hidden="true" />
                                <span>Respondió: {item.selectedText}</span>
                              </span>
                              <div className="text-[#57534E] text-[11px] pl-5">
                                Opción correcta: <span className="font-medium text-[#234232]">{item.correctText}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-4 border-t border-[#E6E0D6] flex justify-end bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setSelectedAudit(null)}
                className="px-4 py-2 text-sm font-medium border border-[#D8D0C3] bg-white rounded-lg text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && selectedMeditation && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="meditation-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs"
          onClick={() => setSelectedMeditation(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-3xl w-full max-h-[88vh] overflow-hidden shadow-2xl border border-[#E6E0D6] flex flex-col"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-5 sm:p-6 border-b border-[#E6E0D6] flex items-start justify-between gap-4">
              <div>
                <h3 id="meditation-modal-title" className="font-editorial text-xl sm:text-2xl font-medium text-[#1C1917]">
                  Respuestas para meditar
                </h3>
                <p className="text-xs sm:text-sm text-[#57534E] mt-0.5">
                  Miembro: <strong className="text-[#1C1917]">{selectedMeditation.memberName}</strong> · Devocional: {selectedMeditation.plan.title}
                </p>
                <p className="text-xs text-[#6B655E] mt-2">Vista exclusiva para administración. No se incluyen estas respuestas en los reportes PDF.</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMeditation(null)}
                aria-label="Cerrar ventana"
                className="p-1.5 text-[#57534E] hover:text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] transition-colors"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
              {selectedMeditation.error ? (
                <p role="alert" className="text-sm text-[#8C2D19]">{selectedMeditation.error}</p>
              ) : selectedMeditation.plan.days.filter((day) => day.questions.length > 0).map((day) => {
                const answerSet = selectedMeditation.reflections?.days.find((entry) => entry.dayNumber === day.dayNumber)?.answers || [];
                return (
                  <section key={day.dayNumber} className="border border-[#EAE5DC] rounded-xl p-4 space-y-3">
                    <h4 className="font-medium text-[#1C1917]">Día {day.dayNumber} · {day.title}</h4>
                    {day.questions.map((question, index) => (
                      <div key={index} className="rounded-lg bg-[#FAF8F4] p-3 space-y-1.5">
                        <p className="text-xs font-medium text-[#57534E]">Pregunta {index + 1}: {question}</p>
                        <p className="text-sm text-[#1C1917] whitespace-pre-wrap">{answerSet[index]?.trim() || 'Sin respuesta registrada.'}</p>
                      </div>
                    ))}
                  </section>
                );
              })}
              {!selectedMeditation.error && selectedMeditation.plan.days.every((day) => day.questions.length === 0) && (
                <p className="text-sm text-[#57534E]">Este devocional no tiene preguntas para meditar.</p>
              )}
            </div>
            <div className="p-4 border-t border-[#E6E0D6] flex justify-end bg-[#FAF8F4]">
              <button
                type="button"
                onClick={() => setSelectedMeditation(null)}
                className="px-4 py-2 text-sm font-medium border border-[#D8D0C3] bg-white rounded-lg text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
