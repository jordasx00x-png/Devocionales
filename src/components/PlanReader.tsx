import { useState } from 'react';
import {
  Bell,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Edit3,
  Eye,
  EyeOff,
  Loader2,
  Wand2,
} from 'lucide-react';
import type { DevotionalDay, DevotionalPlan, HighlightTone } from '../types/devotional';
import { calculatePlanProgress, getFocusLabel, recordToQuizAnswers } from '../utils/planLogic';
import { ComprehensionQuiz } from './ComprehensionQuiz';

interface PlanReaderProps {
  plan: DevotionalPlan | null;
  selectedDayNumber: number;
  userScopeId: string;
  isAdmin: boolean;
  onSelectDay: (dayNumber: number) => void;
  onUpdateDayProgress: (dayNumber: number, patch: Partial<DevotionalDay>) => void;
  onUpdateDayContent?: (dayNumber: number, patch: Partial<DevotionalDay>) => void;
  onTogglePublished?: (plan: DevotionalPlan) => Promise<void>;
  onOpenReminders: () => void;
  onRefineDayWithAI?: (day: DevotionalDay, instruction: string) => Promise<void>;
  isTogglingPublish?: boolean;
  isRefiningDay: boolean;
  onFallbackAction: () => void;
}

const TONE_OPTIONS: Array<{ id: HighlightTone; label: string; bg: string; swatch: string }> = [
  { id: 'amber', label: 'Ámbar', bg: 'bg-[#FBF3DC]', swatch: 'bg-[#E9D18B]' },
  { id: 'sage', label: 'Salvia', bg: 'bg-[#ECF2ED]', swatch: 'bg-[#A6C4AD]' },
  { id: 'stone', label: 'Piedra', bg: 'bg-[#F0ECE4]', swatch: 'bg-[#C8BFB0]' },
];

export function PlanReader({
  plan,
  selectedDayNumber,
  userScopeId,
  isAdmin,
  onSelectDay,
  onUpdateDayProgress,
  onUpdateDayContent,
  onTogglePublished,
  onOpenReminders,
  onRefineDayWithAI,
  isTogglingPublish = false,
  isRefiningDay,
  onFallbackAction,
}: PlanReaderProps) {
  const [editingDay, setEditingDay] = useState(false);
  const [showRefine, setShowRefine] = useState(false);
  const [refineInstruction, setRefineInstruction] = useState('');
  const [refineError, setRefineError] = useState<string | null>(null);

  if (!plan) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-medium text-[#1C1917]">
          {isAdmin
            ? 'Aún no hay un devocional seleccionado'
            : 'Aún no hay devocionales publicados para tu grupo'}
        </h1>
        <p className="text-sm text-[#57534E]">
          {isAdmin
            ? 'Crea un devocional semanal con inteligencia artificial o elige uno de tu biblioteca.'
            : 'Cuando el administrador publique el devocional de la semana, podrás leerlo y cumplirlo aquí.'}
        </p>
        <button
          type="button"
          onClick={onFallbackAction}
          className="px-5 py-2.5 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors"
        >
          {isAdmin ? 'Crear devocional semanal' : 'Ver devocionales del grupo'}
        </button>
      </section>
    );
  }

  const activeDay =
    plan.days.find((d) => d.dayNumber === selectedDayNumber) || plan.days[0];
  const progress = calculatePlanProgress(plan.days);
  const toneConfig =
    TONE_OPTIONS.find((t) => t.id === activeDay.highlightTone) || TONE_OPTIONS[0];
  const canEditContent = isAdmin && Boolean(onUpdateDayContent);

  const handleRefineSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !onRefineDayWithAI) return;
    if (refineInstruction.trim().length < 2) {
      setRefineError('Describe cómo quieres adaptar este día.');
      return;
    }
    setRefineError(null);
    await onRefineDayWithAI(activeDay, refineInstruction.trim());
    setRefineInstruction('');
    setShowRefine(false);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-8">
      {/* Plan Header */}
      <div className="border-b border-[#E6E0D6] pb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="space-y-2 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
            <span>{getFocusLabel(plan.focus)}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{plan.estimatedMinutes} min/día</span>
            <span aria-hidden="true">·</span>
            <span>{plan.bibleVersion}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {progress.completedCount} de {progress.totalCount} completados
            </span>
            {isAdmin && (
              <>
                <span aria-hidden="true">·</span>
                <span className={`font-semibold ${plan.published ? 'text-[#234232]' : 'text-[#8C6D1F]'}`}>
                  {plan.published ? 'Publicado al grupo' : 'Borrador privado'}
                </span>
              </>
            )}
          </div>
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917] leading-tight">
            {plan.title}
          </h1>
          {plan.subtitle && (
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              {plan.subtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenReminders}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs sm:text-sm font-medium border border-[#D8D0C3] bg-white text-[#1C1917] rounded-lg hover:bg-[#F3EFE6] transition-colors whitespace-nowrap shrink-0"
          >
            <Bell className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
            <span className="tabular-nums">
              {plan.reminder.enabled ? `Recordatorio ${plan.reminder.time}` : 'Recordatorio'}
            </span>
          </button>

          {isAdmin && onTogglePublished && (
            <button
              type="button"
              disabled={isTogglingPublish}
              onClick={() => void onTogglePublished(plan)}
              className={`inline-flex items-center gap-1.5 px-4 py-2 min-h-[40px] text-xs sm:text-sm font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                plan.published
                  ? 'border border-[#D8D0C3] bg-white text-[#1C1917] hover:bg-[#F3EFE6]'
                  : 'bg-[#234232] text-white hover:bg-[#1A3326]'
              }`}
            >
              {isTogglingPublish ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : plan.published ? (
                <EyeOff className="w-3.5 h-3.5 text-[#6B655E]" aria-hidden="true" />
              ) : (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{plan.published ? 'Pasar a borrador' : 'Publicar a los encargados'}</span>
            </button>
          )}
        </div>
      </div>

      {/* 2-Column Workspace: 7-day Rail + Reading Canvas */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        {/* Left Day Index Rail */}
        <aside className="lg:col-span-4 space-y-3" aria-label="Días del devocional semanal">
          <div className="flex items-center justify-between text-xs text-[#6B655E] px-1">
            <span>Tu avance semanal</span>
            <span className="tabular-nums">{progress.percentage}%</span>
          </div>
          <div className="h-1 bg-[#E8E2D7] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#234232] transition-all duration-300"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-1 gap-1.5 pt-1">
            {plan.days.map((day) => {
              const isSelected = day.dayNumber === activeDay.dayNumber;
              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => {
                    onSelectDay(day.dayNumber);
                    setEditingDay(false);
                    setShowRefine(false);
                  }}
                  aria-current={isSelected ? 'step' : undefined}
                  className={`w-full text-left px-3.5 py-3 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                    isSelected
                      ? 'bg-white border-[#234232] text-[#1C1917]'
                      : 'bg-transparent border-transparent hover:bg-[#F2EDE4] text-[#57534E]'
                  }`}
                >
                  <div className="min-w-0">
                    <span className="block text-[11px] font-medium text-[#6B655E] tabular-nums">
                      0{day.dayNumber} · {day.passageRef}
                    </span>
                    <span className="block text-sm font-medium truncate text-[#1C1917]">
                      {day.title}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {day.highlighted && (
                      <Bookmark
                        className="w-3.5 h-3.5 text-[#A16207]"
                        aria-label="Versículo destacado"
                      />
                    )}
                    {day.completed && (
                      <Check
                        className="w-4 h-4 text-[#234232]"
                        aria-label="Completado"
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </aside>

        {/* Right Reading Canvas */}
        <article className="lg:col-span-8 bg-white border border-[#E6E0D6] rounded-xl p-6 sm:p-10 space-y-8">
          {/* Day Top Bar */}
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-[#6B655E]">
                {activeDay.dayLabel} · Lectura sugerida: {activeDay.passageRef}
              </p>
              {canEditContent && editingDay ? (
                <input
                  type="text"
                  value={activeDay.title}
                  maxLength={140}
                  aria-label="Título del día"
                  onChange={(e) =>
                    onUpdateDayContent?.(activeDay.dayNumber, { title: e.target.value })
                  }
                  className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#D8D0C3] rounded-lg px-3 py-1.5 w-full"
                />
              ) : (
                <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] leading-snug">
                  {activeDay.title}
                </h2>
              )}
            </div>

            {canEditContent && (
              <div className="flex items-center gap-2 shrink-0">
                {onRefineDayWithAI && (
                  <button
                    type="button"
                    onClick={() => setShowRefine((v) => !v)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] border border-[#E6E0D6] rounded-lg hover:text-[#1C1917] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
                  >
                    <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Adaptar con IA</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingDay((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] border border-[#E6E0D6] rounded-lg hover:text-[#1C1917] hover:bg-[#FAF8F4] transition-colors whitespace-nowrap"
                >
                  <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editingDay ? 'Listo' : 'Editar contenido'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Inline AI Refine Form (Admin only) */}
          {canEditContent && showRefine && (
            <form
              onSubmit={handleRefineSubmit}
              className="bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg p-4 space-y-3"
            >
              <label
                htmlFor="refine-day-input"
                className="block text-xs font-medium text-[#1C1917]"
              >
                ¿Cómo quieres adaptar este día con IA para tu grupo?
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="refine-day-input"
                  type="text"
                  value={refineInstruction}
                  onChange={(e) => setRefineInstruction(e.target.value)}
                  maxLength={240}
                  placeholder="Ej. Enfócalo en jóvenes universitarios o en la vida familiar"
                  className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#DCD5C9] rounded-lg text-[#1C1917] focus:outline-none focus:border-[#234232]"
                />
                <button
                  type="submit"
                  disabled={isRefiningDay}
                  className="px-4 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  {isRefiningDay ? 'Adaptando...' : 'Aplicar cambio'}
                </button>
              </div>
              {refineError && (
                <p className="text-xs text-[#8C2D19]">{refineError}</p>
              )}
            </form>
          )}

          {/* Key Verse Block with Personal Highlight Controls */}
          <div className="border-y border-[#E6E0D6] py-6 space-y-4">
            <div
              className={`rounded-lg transition-colors px-4 py-4 ${
                activeDay.highlighted ? toneConfig.bg : 'bg-[#FAF8F4]'
              }`}
            >
              {canEditContent && editingDay ? (
                <div className="space-y-3">
                  <input
                    type="text"
                    value={activeDay.keyVerseRef}
                    maxLength={80}
                    aria-label="Cita del versículo clave"
                    onChange={(e) =>
                      onUpdateDayContent?.(activeDay.dayNumber, {
                        keyVerseRef: e.target.value,
                      })
                    }
                    className="w-full px-3 py-1.5 text-xs font-medium bg-white border border-[#D8D0C3] rounded-md"
                  />
                  <textarea
                    value={activeDay.keyVerseText}
                    maxLength={600}
                    rows={3}
                    aria-label="Texto del versículo clave"
                    onChange={(e) =>
                      onUpdateDayContent?.(activeDay.dayNumber, {
                        keyVerseText: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 font-editorial text-lg bg-white border border-[#D8D0C3] rounded-md"
                  />
                </div>
              ) : (
                <blockquote className="space-y-2">
                  <p className="font-editorial italic text-xl sm:text-2xl text-[#1C1917] leading-relaxed">
                    “{activeDay.keyVerseText}”
                  </p>
                  <footer className="text-xs font-medium tracking-wide text-[#57534E]">
                    — {activeDay.keyVerseRef} ({plan.bibleVersion})
                  </footer>
                </blockquote>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() =>
                  onUpdateDayProgress(activeDay.dayNumber, {
                    highlighted: !activeDay.highlighted,
                  })
                }
                aria-pressed={activeDay.highlighted}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                  activeDay.highlighted
                    ? 'bg-[#234232] border-[#234232] text-white'
                    : 'bg-white border-[#D8D0C3] text-[#1C1917] hover:bg-[#FAF8F4]'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {activeDay.highlighted ? 'Versículo destacado' : 'Destacar para mí'}
                </span>
              </button>

              {activeDay.highlighted && (
                <div className="flex items-center gap-2 text-xs text-[#57534E]">
                  <span>Tono:</span>
                  {TONE_OPTIONS.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      onClick={() =>
                        onUpdateDayProgress(activeDay.dayNumber, {
                          highlightTone: tone.id,
                        })
                      }
                      aria-label={`Color de resaltado ${tone.label}`}
                      aria-pressed={activeDay.highlightTone === tone.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs transition-colors ${
                        activeDay.highlightTone === tone.id
                          ? 'border-[#1C1917] text-[#1C1917] font-medium bg-[#FAF8F4]'
                          : 'border-transparent hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <span className={`w-2.5 h-2.5 rounded-full ${tone.swatch}`} />
                      <span>{tone.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Historical & Biblical Context */}
          {(activeDay.passageContext || (canEditContent && editingDay)) && (
            <div className="space-y-2.5 max-w-prose">
              <h3 className="text-xs font-semibold text-[#6B655E]">
                Contexto histórico y bíblico
              </h3>
              {canEditContent && editingDay ? (
                <textarea
                  value={activeDay.passageContext}
                  maxLength={1500}
                  rows={4}
                  aria-label="Contexto histórico y bíblico"
                  onChange={(e) =>
                    onUpdateDayContent?.(activeDay.dayNumber, {
                      passageContext: e.target.value,
                    })
                  }
                  placeholder="Contexto literario, audiencia original o término bíblico clave..."
                  className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-[#FAF8F4] border border-[#D8D0C3] rounded-lg"
                />
              ) : (
                <p className="text-sm sm:text-[15px] text-[#44403C] leading-[1.7] bg-[#FAF8F4] rounded-lg px-4 py-3.5">
                  {activeDay.passageContext}
                </p>
              )}
            </div>
          )}

          {/* Main Reflection Prose */}
          <div className="space-y-4 max-w-prose">
            <h3 className="text-xs font-semibold text-[#6B655E]">
              Reflexión
            </h3>
            {canEditContent && editingDay ? (
              <textarea
                value={activeDay.reflection}
                maxLength={6000}
                rows={10}
                aria-label="Reflexión del día"
                onChange={(e) =>
                  onUpdateDayContent?.(activeDay.dayNumber, { reflection: e.target.value })
                }
                className="w-full px-3.5 py-2.5 text-sm leading-relaxed bg-[#FAF8F4] border border-[#D8D0C3] rounded-lg"
              />
            ) : (
              <div className="space-y-4 text-[15px] sm:text-base text-[#292524] leading-[1.75]">
                {activeDay.reflection.split('\n\n').map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
            )}
          </div>

          {/* Complementary Cross References */}
          {activeDay.crossReferences && activeDay.crossReferences.length > 0 && (
            <div className="space-y-2.5 max-w-prose border-t border-[#F0ECE4] pt-5">
              <h3 className="text-xs font-semibold text-[#6B655E]">
                Pasajes complementarios
              </h3>
              <ul className="space-y-1.5 text-sm text-[#44403C]">
                {activeDay.crossReferences.map((ref, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span aria-hidden="true" className="text-[#8C847A] mt-0.5">
                      ·
                    </span>
                    <span className="leading-relaxed">{ref}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* 3 Reflection Questions with Private Answer Spaces */}
          {activeDay.questions.length > 0 && (
            <div className="space-y-4 pt-2 max-w-prose">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider">
                    Preguntas para meditar
                  </h3>
                  <span className="text-[11px] font-medium text-[#234232] bg-[#EBF3ED] px-2 py-0.5 rounded">
                    3 preguntas privadas
                  </span>
                </div>
                <p className="text-xs text-[#8C847A]">
                  Tus respuestas son estrictamente personales; solo tú puedes verlas en tu perfil y el administrador no tiene acceso a ellas.
                </p>
              </div>
              <ol className="space-y-4 text-sm sm:text-[15px] text-[#292524]">
                {activeDay.questions.map((q, idx) => {
                  const currentAnswer = activeDay.reflectionAnswers?.[idx] || '';
                  const getPlaceholder = (i: number) => {
                    switch (i) {
                      case 0:
                        return '¿Qué verdad, promesa o principio bíblico te enseñó Dios hoy?...';
                      case 1:
                        return '¿En qué actitud, hábito o pensamiento te redarguyó o confrontó el texto?...';
                      case 2:
                        return '¿Qué corrección práctica o ajuste vas a realizar hoy con la ayuda de Dios?...';
                      default:
                        return 'Escribe tu respuesta personal aquí...';
                    }
                  };

                  return (
                    <li
                      key={idx}
                      className="bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg p-4 space-y-2.5"
                    >
                      <div className="flex items-start gap-3">
                        <span className="font-semibold text-[#234232] tabular-nums shrink-0 mt-0.5">
                          0{idx + 1}.
                        </span>
                        <span className="leading-relaxed font-medium text-[#1C1917]">{q}</span>
                      </div>
                      <div className="pl-6">
                        <textarea
                          value={currentAnswer}
                          onChange={(e) => {
                            const nextAnswers = [...(activeDay.reflectionAnswers || [])];
                            nextAnswers[idx] = e.target.value;
                            onUpdateDayProgress(activeDay.dayNumber, {
                              reflectionAnswers: nextAnswers,
                            });
                          }}
                          rows={3}
                          maxLength={1000}
                          placeholder={getPlaceholder(idx)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#D8D0C3] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232] focus:ring-1 focus:ring-[#234232]"
                        />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* 5-Question Comprehension Quiz */}
          {activeDay.comprehensionQuiz && activeDay.comprehensionQuiz.length > 0 && (
            <ComprehensionQuiz
              quizKey={`${userScopeId}_${plan.id}_day_${activeDay.dayNumber}`}
              questions={activeDay.comprehensionQuiz}
              quizAnswers={activeDay.quizAnswers}
              onQuizAnswersChange={(selections) => {
                const nextQuizAnswers = recordToQuizAnswers(
                  selections,
                  activeDay.comprehensionQuiz.length
                );
                onUpdateDayProgress(activeDay.dayNumber, { quizAnswers: nextQuizAnswers });
              }}
            />
          )}

          {/* Prayer & Action Step */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-[#E6E0D6] pt-6">
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#6B655E]">
                Oración
              </h3>
              <p className="font-editorial italic text-base text-[#1C1917] leading-relaxed">
                {activeDay.prayer}
              </p>
            </div>
            <div className="space-y-2">
              <h3 className="text-xs font-semibold text-[#6B655E]">
                Paso práctico para hoy
              </h3>
              <p className="text-sm text-[#292524] leading-relaxed">
                {activeDay.actionStep}
              </p>
            </div>
          </div>

          {/* Personal Note (Strictly private to the current user) */}
          <div className="space-y-2 border-t border-[#E6E0D6] pt-6">
            <label
              htmlFor={`personal-note-${activeDay.dayNumber}`}
              className="block text-xs font-semibold text-[#6B655E]"
            >
              Tu nota personal (solo visible para ti)
            </label>
            <textarea
              id={`personal-note-${activeDay.dayNumber}`}
              value={activeDay.personalNote}
              maxLength={600}
              rows={3}
              onChange={(e) =>
                onUpdateDayProgress(activeDay.dayNumber, {
                  personalNote: e.target.value,
                })
              }
              placeholder="Anota aquí lo que te llamó la atención, una oración o un compromiso para hoy..."
              className="w-full px-4 py-3 text-sm bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232]"
            />
          </div>

          {/* Bottom Day Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#E6E0D6] pt-6">
            <button
              type="button"
              onClick={() =>
                onUpdateDayProgress(activeDay.dayNumber, {
                  completed: !activeDay.completed,
                })
              }
              aria-pressed={activeDay.completed}
              className={`inline-flex items-center gap-2 px-4 py-2.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors whitespace-nowrap ${
                activeDay.completed
                  ? 'bg-[#ECF2ED] text-[#234232] border border-[#C3D7C7]'
                  : 'bg-[#234232] text-white hover:bg-[#1A3326]'
              }`}
            >
              <Check className="w-4 h-4" aria-hidden="true" />
              <span>
                {activeDay.completed ? 'Día completado' : 'Marcar como completado'}
              </span>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={activeDay.dayNumber <= 1}
                onClick={() => onSelectDay(activeDay.dayNumber - 1)}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#1C1917] hover:bg-[#FAF8F4] disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={activeDay.dayNumber >= plan.days.length}
                onClick={() => onSelectDay(activeDay.dayNumber + 1)}
                className="inline-flex items-center gap-1 px-3 py-2 min-h-[40px] text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#1C1917] hover:bg-[#FAF8F4] disabled:opacity-40 transition-colors whitespace-nowrap"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </article>
      </div>
    </section>
  );
}
