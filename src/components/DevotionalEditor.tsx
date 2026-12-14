import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  FileText,
  HelpCircle,
  List,
  ListOrdered,
  Loader2,
  MessageSquareQuote,
  Pilcrow,
  Plus,
  Quote,
  Redo2,
  RotateCcw,
  Save,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import type {
  ComprehensionQuestion,
  DevotionalDay,
  DevotionalPlan,
  PlanFocus,
} from '../types/devotional';
import {
  BLUEPRINT_LIMITS,
  STANDARD_MEDITATION_QUESTIONS,
  getDevotionalWeekdayName,
  normalizeDay,
  sanitizePlan,
} from '../utils/planLogic';

interface DevotionalEditorProps {
  plan: DevotionalPlan | null;
  isPastor?: boolean;
  initialDayNumber?: number;
  isSaving: boolean;
  onSavePlan: (updatedPlan: DevotionalPlan) => Promise<void>;
  onClose: () => void;
}

type EditorSection = 'cover' | number;
type SheetZoom = 'compact' | 'normal' | 'large';

function createBlankQuizQuestion(blankMode = false): ComprehensionQuestion {
  if (blankMode) {
    return {
      question: '',
      options: ['', '', '', ''],
      correctIndex: 0,
      explanation: '',
    };
  }
  return {
    question: 'Nueva pregunta de comprensión sobre la lectura',
    options: ['Opción A', 'Opción B', 'Opción C', 'Opción D'],
    correctIndex: 0,
    explanation: 'Explicación breve basada en el texto bíblico.',
  };
}

function createBlankDay(dayNumber: number, blankMode = false): DevotionalDay {
  if (blankMode) {
    return {
      dayNumber,
      dayLabel: `Día ${dayNumber}`,
      title: '',
      passageRef: '',
      keyVerseRef: '',
      keyVerseText: '',
      passageContext: '',
      crossReferences: [],
      reflection: '',
      questions: [...STANDARD_MEDITATION_QUESTIONS],
      comprehensionQuiz: [createBlankQuizQuestion(true)],
      prayer: '',
      actionStep: '',
      completed: false,
      completedAt: '',
      highlighted: false,
      highlightTone: 'amber',
      personalNote: '',
      quizAnswers: [-1],
      quizAnsweredAt: [],
      reflectionCompleted: false,
      reflectionCompletedAt: '',
      reflectionAnswers: [],
    };
  }
  return normalizeDay(
    {
      dayNumber,
      dayLabel: `Día ${dayNumber}`,
      title: `Lectura del día ${dayNumber}`,
      passageRef: 'Salmos 23:1-6',
      keyVerseRef: 'Salmos 23:1',
      keyVerseText: 'Jehová es mi pastor; nada me faltará.',
      passageContext: '',
      crossReferences: [],
      reflection: 'Escribe aquí la reflexión devocional del día.',
      questions: [...STANDARD_MEDITATION_QUESTIONS],
      comprehensionQuiz: [createBlankQuizQuestion(false)],
      prayer: 'Señor, guía mis pasos hoy conforme a tu Palabra.',
      actionStep: 'Dedica unos minutos hoy a orar y aplicar esta enseñanza.',
    },
    dayNumber - 1
  );
}

function prepareEditorDraft(source: DevotionalPlan | null, preserveBlank: boolean): DevotionalPlan | null {
  if (!source) return null;
  if (preserveBlank || source.isLocalOnly) {
    return {
      ...source,
      days: (source.days || []).map((day, idx) => ({
        ...day,
        dayNumber: day.dayNumber || idx + 1,
        dayLabel: day.dayLabel || `Día ${idx + 1}`,
        crossReferences: [...(day.crossReferences || [])],
        questions: [...(day.questions || STANDARD_MEDITATION_QUESTIONS)],
        comprehensionQuiz: (day.comprehensionQuiz || []).map((q) => ({
          ...q,
          options: [...(q.options || ['', '', '', ''])],
        })),
      })),
    };
  }
  return sanitizePlan(source, source.ownerId, source.id);
}

export function DevotionalEditor({
  plan,
  isPastor = false,
  initialDayNumber = 1,
  isSaving,
  onSavePlan,
  onClose,
}: DevotionalEditorProps) {
  const preserveBlankFields = Boolean(isPastor || plan?.isLocalOnly);
  const [draft, setDraft] = useState<DevotionalPlan | null>(() =>
    prepareEditorDraft(plan, preserveBlankFields)
  );
  const [activeSection, setActiveSection] = useState<EditorSection>(() =>
    initialDayNumber >= 1 && initialDayNumber <= 6 ? initialDayNumber : 'cover'
  );
  const [sheetZoom, setSheetZoom] = useState<SheetZoom>('normal');
  const [undoStack, setUndoStack] = useState<DevotionalPlan[]>([]);
  const [redoStack, setRedoStack] = useState<DevotionalPlan[]>([]);
  const [isDirty, setIsDirty] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const reflectionRef = useRef<HTMLTextAreaElement | null>(null);
  const lastFocusedFieldRef = useRef<{
    kind: 'reflection' | 'context' | 'prayer' | 'actionStep' | 'weeklySummary';
    el: HTMLTextAreaElement | null;
  }>({ kind: 'reflection', el: null });

  useEffect(() => {
    if (!plan) {
      setDraft(null);
      return;
    }
    setDraft(prepareEditorDraft(plan, Boolean(isPastor || plan.isLocalOnly)));
    setUndoStack([]);
    setRedoStack([]);
    setIsDirty(false);
    setConfirmExit(false);
    setValidationError(null);
  }, [plan?.id, isPastor]);

  useEffect(() => {
    setActiveSection(initialDayNumber >= 1 && initialDayNumber <= 6 ? initialDayNumber : 'cover');
  }, [initialDayNumber, plan?.id]);

  const activeDay = useMemo(() => {
    if (!draft || activeSection === 'cover') return null;
    return draft.days.find((d) => d.dayNumber === activeSection) || draft.days[0] || null;
  }, [draft, activeSection]);

  if (!draft) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-medium text-[#1C1917]">
          No hay ningún devocional seleccionado para editar
        </h1>
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326]"
        >
          Volver a devocionales
        </button>
      </section>
    );
  }

  const pushDraftUpdate = (updater: (prev: DevotionalPlan) => DevotionalPlan) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      setUndoStack((hist) => [...hist.slice(-24), prev]);
      setRedoStack([]);
      setIsDirty(true);
      setConfirmExit(false);
      setValidationError(null);
      return next;
    });
  };

  const handleUndo = () => {
    if (undoStack.length === 0 || !draft) return;
    const previous = undoStack[undoStack.length - 1];
    setUndoStack((hist) => hist.slice(0, -1));
    setRedoStack((hist) => [...hist, draft]);
    setDraft(previous);
    setIsDirty(true);
  };

  const handleRedo = () => {
    if (redoStack.length === 0 || !draft) return;
    const next = redoStack[redoStack.length - 1];
    setRedoStack((hist) => hist.slice(0, -1));
    setUndoStack((hist) => [...hist, draft]);
    setDraft(next);
    setIsDirty(true);
  };

  const updateDay = (dayNumber: number, updater: (day: DevotionalDay) => DevotionalDay) => {
    pushDraftUpdate((prev) => ({
      ...prev,
      days: prev.days.map((d) => (d.dayNumber === dayNumber ? updater(d) : d)),
    }));
  };

  const updateQuizQuestion = (
    dayNumber: number,
    qIdx: number,
    updater: (q: ComprehensionQuestion) => ComprehensionQuestion
  ) => {
    updateDay(dayNumber, (day) => ({
      ...day,
      comprehensionQuiz: day.comprehensionQuiz.map((q, idx) => (idx === qIdx ? updater(q) : q)),
    }));
  };

  const applyTextFormat = (
    mode: 'paragraph' | 'bullets' | 'numbered' | 'quote' | 'uppercase' | 'clean'
  ) => {
    const targetInfo =
      lastFocusedFieldRef.current.el && document.contains(lastFocusedFieldRef.current.el)
        ? lastFocusedFieldRef.current
        : activeSection !== 'cover' && reflectionRef.current
          ? { kind: 'reflection' as const, el: reflectionRef.current }
          : null;

    if (!targetInfo?.el) return;
    const textarea = targetInfo.el;
    const value = textarea.value;
    const start = textarea.selectionStart ?? value.length;
    const end = textarea.selectionEnd ?? value.length;
    const selected = value.slice(start, end);

    let replacement = selected;
    if (mode === 'paragraph') {
      replacement = selected ? `\n\n${selected}\n\n` : '\n\n';
    } else if (mode === 'quote') {
      replacement = selected ? `«${selected}»` : '«Escribe la cita aquí»';
    } else if (mode === 'uppercase') {
      replacement = selected ? selected.toUpperCase() : '';
    } else if (mode === 'bullets') {
      if (selected) {
        replacement = selected
          .split('\n')
          .map((line) => (line.trim().startsWith('•') ? line : `• ${line.trim()}`))
          .join('\n');
      } else {
        replacement = '\n• Punto clave';
      }
    } else if (mode === 'numbered') {
      if (selected) {
        replacement = selected
          .split('\n')
          .map((line, i) => `${i + 1}. ${line.replace(/^\d+\.\s*/, '').trim()}`)
          .join('\n');
      } else {
        replacement = '\n1. Primer punto';
      }
    } else if (mode === 'clean') {
      replacement = (selected || value)
        .replace(/[ \t]+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    }

    const nextValue =
      mode === 'clean' && !selected
        ? replacement
        : `${value.slice(0, start)}${replacement}${value.slice(end)}`;

    const fieldKind = targetInfo.kind;
    if (fieldKind === 'weeklySummary') {
      pushDraftUpdate((prev) => ({
        ...prev,
        weeklySummary: nextValue.slice(0, BLUEPRINT_LIMITS.weeklySummaryMax),
      }));
    } else if (activeDay) {
      const limitMap = {
        reflection: BLUEPRINT_LIMITS.reflectionMax,
        context: BLUEPRINT_LIMITS.passageContextMax,
        prayer: BLUEPRINT_LIMITS.prayerMax,
        actionStep: BLUEPRINT_LIMITS.actionStepMax,
      };
      const fieldKeyMap = {
        reflection: 'reflection',
        context: 'passageContext',
        prayer: 'prayer',
        actionStep: 'actionStep',
      } as const;
      const field = fieldKeyMap[fieldKind];
      updateDay(activeDay.dayNumber, (d) => ({
        ...d,
        [field]: nextValue.slice(0, limitMap[fieldKind]),
      }));
    }

    window.requestAnimationFrame(() => {
      textarea.focus();
    });
  };

  const validateAndSave = async () => {
    if (draft.title.trim().length < 2) {
      setValidationError('El título del devocional debe tener al menos 2 caracteres.');
      setActiveSection('cover');
      return;
    }
    if (draft.theme.trim().length < 2) {
      setValidationError('El tema del devocional debe tener al menos 2 caracteres.');
      setActiveSection('cover');
      return;
    }
    if (draft.bibleVersion.trim().length < 2) {
      setValidationError('Indica una versión bíblica válida.');
      setActiveSection('cover');
      return;
    }
    if (draft.weeklySummary.trim().length < 1) {
      setValidationError('Escribe un resumen semanal para la portada.');
      setActiveSection('cover');
      return;
    }
    if (isPastor && draft.days.length < 6) {
      setValidationError('El devocional semanal debe incluir los 6 días completos (Lunes a Sábado).');
      return;
    }

    const sanitizedDays: DevotionalDay[] = [];
    for (const day of draft.days) {
      if (!day.title.trim()) {
        setValidationError(`El Día ${day.dayNumber} necesita un título.`);
        setActiveSection(day.dayNumber);
        return;
      }
      if (isPastor) {
        if (!day.passageRef.trim()) {
          setValidationError(`El Día ${day.dayNumber} necesita la lectura bíblica (ej. Juan 3:1-16).`);
          setActiveSection(day.dayNumber);
          return;
        }
        if (!day.keyVerseRef.trim() || !day.keyVerseText.trim()) {
          setValidationError(`El Día ${day.dayNumber} necesita la cita y el texto del versículo clave.`);
          setActiveSection(day.dayNumber);
          return;
        }
        if (!day.reflection.trim()) {
          setValidationError(`El Día ${day.dayNumber} necesita la reflexión devocional.`);
          setActiveSection(day.dayNumber);
          return;
        }
        if (!day.prayer.trim() || !day.actionStep.trim()) {
          setValidationError(`El Día ${day.dayNumber} necesita la oración y el paso práctico.`);
          setActiveSection(day.dayNumber);
          return;
        }
        if (day.comprehensionQuiz.length === 0) {
          setValidationError(`El Día ${day.dayNumber} necesita al menos 1 pregunta de comprensión.`);
          setActiveSection(day.dayNumber);
          return;
        }
      }

      const normalizedQuiz: ComprehensionQuestion[] = [];
      for (let idx = 0; idx < day.comprehensionQuiz.length; idx++) {
        const q = day.comprehensionQuiz[idx];
        const indexedValidOpts = q.options
          .map((opt, optIdx) => ({ text: opt.trim(), optIdx }))
          .filter((item) => item.text.length > 0);

        if (!q.question.trim() || indexedValidOpts.length < 2) {
          setValidationError(
            `En el Día ${day.dayNumber}, la pregunta de comprensión ${idx + 1} necesita enunciado y al menos 2 opciones.`
          );
          setActiveSection(day.dayNumber);
          return;
        }
        const selectedCorrectText = q.options[q.correctIndex]?.trim() || '';
        if (!selectedCorrectText) {
          setValidationError(
            `En el Día ${day.dayNumber}, la pregunta de comprensión ${idx + 1} tiene marcada una opción vacía como correcta.`
          );
          setActiveSection(day.dayNumber);
          return;
        }
        const remappedCorrectIndex = Math.max(
          0,
          indexedValidOpts.findIndex((item) => item.optIdx === q.correctIndex)
        );
        normalizedQuiz.push({
          ...q,
          question: q.question.trim(),
          options: indexedValidOpts.map((item) => item.text),
          correctIndex: remappedCorrectIndex,
          explanation: q.explanation.trim(),
        });
      }

      sanitizedDays.push({
        ...day,
        crossReferences: day.crossReferences.map((r) => r.trim()).filter(Boolean),
        questions: day.questions.map((q) => q.trim()).filter(Boolean),
        comprehensionQuiz: normalizedQuiz,
      });
    }

    setValidationError(null);
    const cleaned = sanitizePlan(
      { ...draft, days: sanitizedDays, isLocalOnly: false },
      draft.ownerId,
      draft.id
    );
    await onSavePlan(cleaned);
    setDraft(cleaned);
    setIsDirty(false);
    setUndoStack([]);
    setRedoStack([]);
  };

  const handleRequestClose = () => {
    if (isDirty && !confirmExit) {
      setConfirmExit(true);
      return;
    }
    onClose();
  };

  const activeWordCount = useMemo(() => {
    if (!activeDay) return 0;
    const text = activeDay.reflection.trim();
    return text ? text.split(/\s+/).length : 0;
  }, [activeDay]);

  const sheetTextClass =
    sheetZoom === 'large'
      ? 'text-base sm:text-[17px] leading-[1.8]'
      : sheetZoom === 'compact'
        ? 'text-[13px] leading-[1.6]'
        : 'text-sm sm:text-[15px] leading-[1.72]';

  return (
    <div className="min-h-[calc(100vh-4rem)] w-full bg-[#F5F2EC] flex flex-col">
      {/* Word-style Top Ribbon */}
      <header className="sticky top-14 md:top-16 z-20 w-full bg-[#FAF8F4]/95 backdrop-blur-md border-b border-[#E6E0D6] shadow-2xs">
        {/* Main File & Save Bar */}
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={handleRequestClose}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-medium text-[#1C1917] bg-white border border-[#D8D0C3] rounded-lg hover:bg-[#F3EFE6] transition-colors whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Volver</span>
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#234232] shrink-0" aria-hidden="true" />
                <span className="font-editorial text-base sm:text-lg font-medium text-[#1C1917] truncate max-w-[200px] sm:max-w-xs md:max-w-md">
                  {draft.title || 'Sin título'}
                </span>
              </div>
              <p className="text-[11px] text-[#6B655E]">
                {isSaving
                  ? 'Guardando cambios en Firebase…'
                  : isDirty
                    ? 'Cambios pendientes por guardar'
                    : 'Documento sincronizado'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex items-center rounded-lg border border-[#D8D0C3] bg-white p-0.5">
              <button
                type="button"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
                title="Deshacer"
                aria-label="Deshacer cambio"
                className="p-1.5 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F5F2EC] disabled:opacity-35"
              >
                <Undo2 className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
                title="Rehacer"
                aria-label="Rehacer cambio"
                className="p-1.5 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F5F2EC] disabled:opacity-35"
              >
                <Redo2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                pushDraftUpdate((prev) => ({ ...prev, published: !prev.published }))
              }
              aria-pressed={Boolean(draft.published)}
              className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                draft.published
                  ? 'bg-[#ECF2ED] border-[#C3D7C7] text-[#234232]'
                  : 'bg-white border-[#D8D0C3] text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {draft.published ? (
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{draft.published ? 'Publicado' : 'Borrador'}</span>
            </button>

            <button
              type="button"
              disabled={isSaving}
              onClick={() => void validateAndSave()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 transition-colors shadow-2xs whitespace-nowrap"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Save className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isSaving ? 'Guardando…' : 'Guardar cambios'}</span>
            </button>
          </div>
        </div>

        {/* Formatting & Writing Ribbon */}
        <div className="border-t border-[#E6E0D6] bg-white/95">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-1.5 flex items-center justify-between gap-3 text-xs overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1 shrink-0">
              <span className="text-[11px] font-medium text-[#8C847A] mr-1.5 hidden sm:inline">
                Formato de texto:
              </span>
              <button
                type="button"
                onClick={() => applyTextFormat('paragraph')}
                title="Insertar nuevo párrafo"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                <Pilcrow className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Párrafo</span>
              </button>
              <button
                type="button"
                onClick={() => applyTextFormat('bullets')}
                title="Convertir selección en viñetas"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                <List className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Viñetas</span>
              </button>
              <button
                type="button"
                onClick={() => applyTextFormat('numbered')}
                title="Convertir selección en lista numerada"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                <ListOrdered className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Numeración</span>
              </button>
              <button
                type="button"
                onClick={() => applyTextFormat('quote')}
                title="Enmarcar texto seleccionado como cita bíblica («…»)"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                <Quote className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">Cita</span>
              </button>
              <button
                type="button"
                onClick={() => applyTextFormat('uppercase')}
                title="Convertir texto seleccionado a mayúsculas"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                <Type className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden md:inline">MAYÚS</span>
              </button>
              <button
                type="button"
                onClick={() => applyTextFormat('clean')}
                title="Ordenar espacios y saltos de línea"
                className="inline-flex items-center gap-1 px-2 py-1 rounded text-[#57534E] hover:text-[#1C1917] hover:bg-[#F3EFE6] transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden lg:inline">Limpiar formato</span>
              </button>
            </div>

            <div className="flex items-center gap-3">
              {activeDay && (
                <span className="text-[11px] text-[#6B655E] tabular-nums hidden sm:inline">
                  {activeWordCount} palabras · {activeDay.reflection.length}/{BLUEPRINT_LIMITS.reflectionMax} car.
                </span>
              )}
              <div
                className="inline-flex items-center rounded-md border border-[#E6E0D6] bg-[#FAF8F4] p-0.5"
                role="group"
                aria-label="Zoom de documento"
              >
                {(
                  [
                    { id: 'compact', label: '90%' },
                    { id: 'normal', label: '100%' },
                    { id: 'large', label: '115%' },
                  ] as const
                ).map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => setSheetZoom(z.id)}
                    aria-pressed={sheetZoom === z.id}
                    className={`px-2 py-0.5 rounded text-[11px] font-medium tabular-nums transition-colors ${
                      sheetZoom === z.id
                        ? 'bg-white text-[#234232] shadow-2xs'
                        : 'text-[#6B655E] hover:text-[#1C1917]'
                    }`}
                  >
                    {z.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Unsaved Warning or Validation Notice */}
        {(confirmExit || validationError) && (
          <div className="border-t border-[#E6E0D6] bg-[#FAF4E6] px-4 sm:px-6 py-2.5">
            <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2 text-[#8C2D19] font-medium">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>
                  {validationError || 'Tienes cambios sin guardar en este devocional. ¿Deseas guardar antes de salir?'}
                </span>
              </div>
              {confirmExit && !validationError && (
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={onClose}
                    className="px-3 py-1 rounded border border-[#D8D0C3] bg-white text-[#57534E] hover:text-[#1C1917]"
                  >
                    Salir sin guardar
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await validateAndSave();
                      onClose();
                    }}
                    className="px-3 py-1 rounded bg-[#234232] text-white font-medium hover:bg-[#1A3326]"
                  >
                    Guardar y salir
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </header>

      {/* Main Word Workspace: Mobile Section Strip + Desktop Outline Pane + Paper Document Sheet */}
      <section className="max-w-6xl w-full mx-auto px-3 sm:px-6 py-4 sm:py-6 lg:py-8 space-y-5 lg:space-y-0">
        {/* Mobile & Tablet Horizontal Section Switcher (outside the 12-col desktop grid) */}
        <div className="lg:hidden space-y-2" aria-label="Páginas del documento">
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-semibold text-[#6B655E]">
              Sección del documento ({draft.days.length}/6 días)
            </span>
            {draft.days.length < 6 && (
              <button
                type="button"
                onClick={() => {
                  const nextNum = draft.days.length + 1;
                  const created = createBlankDay(nextNum, preserveBlankFields);
                  pushDraftUpdate((prev) => ({
                    ...prev,
                    days: [...prev.days, created],
                  }));
                  setActiveSection(nextNum);
                }}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-[#234232]"
              >
                <Plus className="w-3 h-3" aria-hidden="true" />
                <span>Agregar día</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
            <button
              type="button"
              onClick={() => setActiveSection('cover')}
              className={`shrink-0 px-3.5 py-2 min-h-[40px] rounded-xl border text-xs font-medium transition-colors whitespace-nowrap ${
                activeSection === 'cover'
                  ? 'bg-[#234232] border-[#234232] text-white'
                  : 'bg-white border-[#D8D0C3] text-[#1C1917]'
              }`}
            >
              Portada
            </button>
            {draft.days.map((day) => {
              const isSelected = activeSection === day.dayNumber;
              return (
                <button
                  key={`mobile-sec-${day.dayNumber}`}
                  type="button"
                  onClick={() => setActiveSection(day.dayNumber)}
                  className={`shrink-0 px-3.5 py-2 min-h-[40px] rounded-xl border text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                    isSelected
                      ? 'bg-[#234232] border-[#234232] text-white'
                      : 'bg-white border-[#D8D0C3] text-[#1C1917]'
                  }`}
                >
                  Día {day.dayNumber} · {getDevotionalWeekdayName(day.dayNumber).slice(0, 3)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-8 items-start">
          {/* Desktop Document Outline Navigation Pane */}
          <aside
            className="hidden lg:block lg:col-span-4 space-y-2 lg:sticky lg:top-44"
            aria-label="Índice del documento"
          >
            <p className="text-[11px] font-semibold text-[#6B655E] px-2">
              Estructura del devocional
            </p>

            <button
              type="button"
              onClick={() => setActiveSection('cover')}
              className={`w-full text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center gap-2.5 ${
                activeSection === 'cover'
                  ? 'bg-white border-[#234232] text-[#1C1917] shadow-2xs'
                  : 'bg-white/70 border-transparent hover:bg-white hover:border-[#D8D0C3] text-[#57534E]'
              }`}
            >
            <BookOpen
              className={`w-4 h-4 shrink-0 ${
                activeSection === 'cover' ? 'text-[#234232]' : 'text-[#8C847A]'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <span className="block text-xs font-semibold text-[#1C1917] truncate">
                Portada y datos del plan
              </span>
              <span className="block text-[11px] text-[#6B655E] truncate">
                Título, tema y resumen
              </span>
            </div>
          </button>

          <div className="pt-2 space-y-1.5">
            <div className="flex items-center justify-between px-2">
              <span className="text-[11px] font-semibold text-[#6B655E]">
                Páginas por día ({draft.days.length}/6)
              </span>
              {draft.days.length < 6 && (
                <button
                  type="button"
                  onClick={() => {
                    const nextNum = draft.days.length + 1;
                    const created = createBlankDay(nextNum, preserveBlankFields);
                    pushDraftUpdate((prev) => ({
                      ...prev,
                      days: [...prev.days, created],
                    }));
                    setActiveSection(nextNum);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#234232] hover:underline"
                >
                  <Plus className="w-3 h-3" aria-hidden="true" />
                  <span>Agregar día</span>
                </button>
              )}
            </div>

            {draft.days.map((day) => {
              const isSelected = activeSection === day.dayNumber;
              return (
                <button
                  key={day.dayNumber}
                  type="button"
                  onClick={() => setActiveSection(day.dayNumber)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-lg border transition-colors space-y-0.5 ${
                    isSelected
                      ? 'bg-white border-[#234232] text-[#1C1917] shadow-2xs'
                      : 'bg-white/60 border-transparent hover:bg-white hover:border-[#DCD5C9] text-[#57534E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] text-[#6B655E] tabular-nums">
                    <span className="font-semibold text-[#234232]">
                      Día {day.dayNumber} · {getDevotionalWeekdayName(day.dayNumber)}
                    </span>
                    <span>{day.comprehensionQuiz.length}/5 preg.</span>
                  </div>
                  <span className="block text-xs font-medium text-[#1C1917] truncate">
                    {day.title || 'Sin título'}
                  </span>
                  <span className="block text-[11px] text-[#8C847A] truncate">
                    {day.passageRef}
                  </span>
                </button>
              );
            })}
          </div>
          </aside>

          {/* Center Word-style Paper Sheet */}
          <div className="lg:col-span-8 w-full min-w-0">
            <div className="w-full bg-white border border-[#E6E0D6] rounded-2xl shadow-sm px-4 sm:px-10 py-6 sm:py-10 space-y-7 sm:space-y-8">
            {activeSection === 'cover' ? (
              <div className="space-y-7">
                <div className="border-b border-[#EFEAE0] pb-4 flex items-center justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-[#234232]">
                      Portada del devocional semanal
                    </span>
                    <p className="text-xs text-[#6B655E]">
                      Edita los datos generales que verán los encargados y miembros.
                    </p>
                  </div>
                </div>

                <div className="space-y-5">
                  <div className="space-y-1.5">
                    <label htmlFor="editor-plan-title" className="block text-xs font-semibold text-[#6B655E]">
                      Título del devocional
                    </label>
                    <input
                      id="editor-plan-title"
                      type="text"
                      value={draft.title}
                      maxLength={BLUEPRINT_LIMITS.titleMax}
                      placeholder="Título del devocional semanal..."
                      onChange={(e) =>
                        pushDraftUpdate((prev) => ({ ...prev, title: e.target.value }))
                      }
                      className="w-full font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] bg-[#FAF8F4]/70 hover:bg-[#FAF8F4] focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-4 py-2.5 focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="editor-plan-subtitle" className="block text-xs font-semibold text-[#6B655E]">
                      Subtítulo
                    </label>
                    <input
                      id="editor-plan-subtitle"
                      type="text"
                      value={draft.subtitle}
                      maxLength={BLUEPRINT_LIMITS.subtitleMax}
                      placeholder="Subtítulo breve de la semana..."
                      onChange={(e) =>
                        pushDraftUpdate((prev) => ({ ...prev, subtitle: e.target.value }))
                      }
                      className="w-full text-sm sm:text-base text-[#44403C] bg-[#FAF8F4]/70 hover:bg-[#FAF8F4] focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-4 py-2.5 focus:outline-none transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label htmlFor="editor-plan-theme" className="block text-xs font-semibold text-[#6B655E]">
                        Tema o libro bíblico
                      </label>
                      <input
                        id="editor-plan-theme"
                        type="text"
                        value={draft.theme}
                        maxLength={BLUEPRINT_LIMITS.themeMax}
                        placeholder="Ej. Carta a los Filipenses"
                        onChange={(e) =>
                          pushDraftUpdate((prev) => ({ ...prev, theme: e.target.value }))
                        }
                        className="w-full text-sm text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2 focus:outline-none"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="editor-plan-version" className="block text-xs font-semibold text-[#6B655E]">
                        Versión bíblica
                      </label>
                      <input
                        id="editor-plan-version"
                        type="text"
                        value={draft.bibleVersion}
                        maxLength={BLUEPRINT_LIMITS.bibleVersionMax}
                        placeholder="Ej. Reina-Valera 1960"
                        onChange={(e) =>
                          pushDraftUpdate((prev) => ({ ...prev, bibleVersion: e.target.value }))
                        }
                        className="w-full text-sm text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <span className="block text-xs font-semibold text-[#6B655E]">
                        Enfoque del plan
                      </span>
                      <div className="flex items-center gap-1 p-1 bg-[#F3EFE6] rounded-lg">
                        {(
                          [
                            { id: 'devocional', label: 'Devocional' },
                            { id: 'estudio', label: 'Estudio' },
                            { id: 'grupo', label: 'Grupo' },
                          ] as Array<{ id: PlanFocus; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              pushDraftUpdate((prev) => ({ ...prev, focus: opt.id }))
                            }
                            aria-pressed={draft.focus === opt.id}
                            className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                              draft.focus === opt.id
                                ? 'bg-white text-[#1C1917] shadow-2xs'
                                : 'text-[#57534E] hover:text-[#1C1917]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="editor-plan-minutes" className="block text-xs font-semibold text-[#6B655E]">
                        Tiempo diario estimado (5–60 min)
                      </label>
                      <input
                        id="editor-plan-minutes"
                        type="number"
                        min={5}
                        max={60}
                        value={draft.estimatedMinutes}
                        onChange={(e) => {
                          const val = Math.min(60, Math.max(5, Number(e.target.value) || 10));
                          pushDraftUpdate((prev) => ({ ...prev, estimatedMinutes: val }));
                        }}
                        className="w-full text-sm text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2 focus:outline-none tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="editor-weekly-summary" className="font-semibold text-[#6B655E]">
                        Resumen semanal
                      </label>
                      <span className="text-[#8C847A] tabular-nums">
                        {draft.weeklySummary.length}/{BLUEPRINT_LIMITS.weeklySummaryMax}
                      </span>
                    </div>
                    <textarea
                      id="editor-weekly-summary"
                      rows={4}
                      value={draft.weeklySummary}
                      maxLength={BLUEPRINT_LIMITS.weeklySummaryMax}
                      placeholder="Describe brevemente el propósito de esta semana devocional..."
                      onFocus={(e) => {
                        lastFocusedFieldRef.current = { kind: 'weeklySummary', el: e.currentTarget };
                      }}
                      onChange={(e) =>
                        pushDraftUpdate((prev) => ({ ...prev, weeklySummary: e.target.value }))
                      }
                      className={`w-full text-[#292524] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-4 py-3 focus:outline-none ${sheetTextClass}`}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#EFEAE0] flex justify-end">
                  <button
                    type="button"
                    onClick={() => setActiveSection(draft.days[0]?.dayNumber ?? 1)}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326]"
                  >
                    <span>Ir al Día 1</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : (
              activeDay && (
                <div className="space-y-8">
                  {/* Day Header Block */}
                  <div className="space-y-4 border-b border-[#E6E0D6] pb-6">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1">
                        <label htmlFor="editor-day-label" className="block text-[11px] font-semibold text-[#6B655E]">
                          Etiqueta ({getDevotionalWeekdayName(activeDay.dayNumber)})
                        </label>
                        <input
                          id="editor-day-label"
                          type="text"
                          value={activeDay.dayLabel}
                          maxLength={BLUEPRINT_LIMITS.dayLabelMax}
                          onChange={(e) =>
                            updateDay(activeDay.dayNumber, (d) => ({ ...d, dayLabel: e.target.value }))
                          }
                          className="w-full text-sm text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3 py-2 focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label htmlFor="editor-passage-ref" className="block text-[11px] font-semibold text-[#6B655E]">
                          Capítulo o lectura bíblica del día
                        </label>
                        <input
                          id="editor-passage-ref"
                          type="text"
                          value={activeDay.passageRef}
                          maxLength={BLUEPRINT_LIMITS.passageRefMax}
                          placeholder="Ej. Juan 15:1-12"
                          onChange={(e) =>
                            updateDay(activeDay.dayNumber, (d) => ({ ...d, passageRef: e.target.value }))
                          }
                          className="w-full text-sm font-medium text-[#234232] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="editor-day-title" className="block text-[11px] font-semibold text-[#6B655E]">
                        Título del día
                      </label>
                      <input
                        id="editor-day-title"
                        type="text"
                        value={activeDay.title}
                        maxLength={BLUEPRINT_LIMITS.dayTitleMax}
                        placeholder={`Título del ${getDevotionalWeekdayName(activeDay.dayNumber).toLowerCase()}...`}
                        onChange={(e) =>
                          updateDay(activeDay.dayNumber, (d) => ({ ...d, title: e.target.value }))
                        }
                        className="w-full font-editorial text-2xl sm:text-3xl font-medium text-[#1C1917] bg-[#FAF8F4]/70 hover:bg-[#FAF8F4] focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-4 py-2.5 focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {/* Key Verse Block */}
                  <div className="space-y-3 border-b border-[#EFEAE0] pb-6">
                    <span className="block text-xs font-semibold text-[#6B655E]">
                      Versículo clave
                    </span>
                    <input
                      type="text"
                      value={activeDay.keyVerseRef}
                      maxLength={BLUEPRINT_LIMITS.verseRefMax}
                      aria-label="Cita del versículo clave"
                      placeholder="Ej. Juan 15:5"
                      onChange={(e) =>
                        updateDay(activeDay.dayNumber, (d) => ({ ...d, keyVerseRef: e.target.value }))
                      }
                      className="w-full sm:max-w-xs text-xs font-semibold text-[#57534E] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3 py-1.5 focus:outline-none"
                    />
                    <textarea
                      rows={3}
                      value={activeDay.keyVerseText}
                      maxLength={BLUEPRINT_LIMITS.verseTextMax}
                      aria-label="Texto del versículo clave"
                      placeholder="Escribe aquí el texto bíblico completo del versículo clave..."
                      onChange={(e) =>
                        updateDay(activeDay.dayNumber, (d) => ({ ...d, keyVerseText: e.target.value }))
                      }
                      className="w-full font-editorial italic text-lg sm:text-xl text-[#1C1917] bg-[#FAF8F4] focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-4 py-3 focus:outline-none"
                    />
                  </div>

                  {/* Historical & Biblical Context */}
                  <div className="space-y-2 border-b border-[#EFEAE0] pb-6">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="editor-day-context" className="font-semibold text-[#6B655E]">
                        Contexto histórico y bíblico
                      </label>
                      <span className="text-[#8C847A] tabular-nums">
                        {activeDay.passageContext.length}/{BLUEPRINT_LIMITS.passageContextMax}
                      </span>
                    </div>
                    <textarea
                      id="editor-day-context"
                      rows={4}
                      value={activeDay.passageContext}
                      maxLength={BLUEPRINT_LIMITS.passageContextMax}
                      onFocus={(e) => {
                        lastFocusedFieldRef.current = { kind: 'context', el: e.currentTarget };
                      }}
                      onChange={(e) =>
                        updateDay(activeDay.dayNumber, (d) => ({
                          ...d,
                          passageContext: e.target.value,
                        }))
                      }
                      placeholder="Contexto histórico, audiencia original o término bíblico relevante..."
                      className={`w-full text-[#292524] bg-[#FAF8F4]/60 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-4 py-3 focus:outline-none ${sheetTextClass}`}
                    />
                  </div>

                  {/* Main Word-Style Reflection Prose */}
                  <div className="space-y-2 border-b border-[#EFEAE0] pb-6">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="editor-day-reflection" className="font-semibold text-[#6B655E]">
                        Reflexión devocional (usa doble salto de línea para separar párrafos)
                      </label>
                      <span className="text-[#8C847A] tabular-nums">
                        {activeDay.reflection.length}/{BLUEPRINT_LIMITS.reflectionMax}
                      </span>
                    </div>
                    <textarea
                      id="editor-day-reflection"
                      ref={reflectionRef}
                      rows={13}
                      value={activeDay.reflection}
                      maxLength={BLUEPRINT_LIMITS.reflectionMax}
                      onFocus={(e) => {
                        lastFocusedFieldRef.current = { kind: 'reflection', el: e.currentTarget };
                      }}
                      onChange={(e) =>
                        updateDay(activeDay.dayNumber, (d) => ({
                          ...d,
                          reflection: e.target.value,
                        }))
                      }
                      placeholder="Redacta aquí la reflexión completa de este día..."
                      className={`w-full text-[#1C1917] bg-[#FAF8F4]/35 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-5 py-4 focus:outline-none ${sheetTextClass}`}
                    />
                  </div>

                  {/* Complementary Passages */}
                  <div className="space-y-3 border-b border-[#EFEAE0] pb-6">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#6B655E]">
                        Pasajes complementarios ({activeDay.crossReferences.length}/4)
                      </span>
                      {activeDay.crossReferences.length < 4 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateDay(activeDay.dayNumber, (d) => ({
                              ...d,
                              crossReferences: [...d.crossReferences, 'Cita bíblica — Conexión'],
                            }))
                          }
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#234232] hover:underline"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Agregar pasaje</span>
                        </button>
                      )}
                    </div>

                    {activeDay.crossReferences.length === 0 ? (
                      <p className="text-xs text-[#8C847A] italic">
                        No hay pasajes complementarios agregados.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {activeDay.crossReferences.map((ref, idx) => (
                          <div key={idx} className="flex items-center gap-2">
                            <input
                              type="text"
                              value={ref}
                              maxLength={200}
                              aria-label={`Pasaje complementario ${idx + 1}`}
                              onChange={(e) =>
                                updateDay(activeDay.dayNumber, (d) => ({
                                  ...d,
                                  crossReferences: d.crossReferences.map((item, i) =>
                                    i === idx ? e.target.value : item
                                  ),
                                }))
                              }
                              className="flex-1 text-xs sm:text-sm text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3 py-2 focus:outline-none"
                            />
                            <button
                              type="button"
                              aria-label={`Quitar pasaje ${idx + 1}`}
                              onClick={() =>
                                updateDay(activeDay.dayNumber, (d) => ({
                                  ...d,
                                  crossReferences: d.crossReferences.filter((_, i) => i !== idx),
                                }))
                              }
                              className="p-2 text-[#8C847A] hover:text-[#8C2D19] rounded-lg hover:bg-[#FDF3F0]"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Meditation Questions Editor */}
                  <div className="space-y-3 border-b border-[#EFEAE0] pb-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MessageSquareQuote className="w-4 h-4 text-[#234232]" aria-hidden="true" />
                        <span className="text-xs font-semibold text-[#6B655E]">
                          Preguntas para meditar ({activeDay.questions.length}/5)
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateDay(activeDay.dayNumber, (d) => ({
                              ...d,
                              questions: [...STANDARD_MEDITATION_QUESTIONS],
                            }))
                          }
                          className="text-xs text-[#6B655E] hover:text-[#1C1917] underline underline-offset-2"
                        >
                          Restaurar 3 base
                        </button>
                        {activeDay.questions.length < 5 && (
                          <button
                            type="button"
                            onClick={() =>
                              updateDay(activeDay.dayNumber, (d) => ({
                                ...d,
                                questions: [...d.questions, '¿Qué aplicación práctica te deja este pasaje?'],
                              }))
                            }
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#234232] hover:underline"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Agregar pregunta</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-2.5">
                      {activeDay.questions.map((questionText, qIdx) => (
                        <div key={qIdx} className="flex items-center gap-2">
                          <span className="text-xs font-semibold text-[#234232] tabular-nums w-6 shrink-0">
                            0{qIdx + 1}.
                          </span>
                          <input
                            type="text"
                            value={questionText}
                            maxLength={280}
                            aria-label={`Pregunta para meditar ${qIdx + 1}`}
                            onChange={(e) =>
                              updateDay(activeDay.dayNumber, (d) => ({
                                ...d,
                                questions: d.questions.map((item, i) =>
                                  i === qIdx ? e.target.value : item
                                ),
                              }))
                            }
                            className="flex-1 text-sm text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2 focus:outline-none"
                          />
                          {activeDay.questions.length > 1 && (
                            <button
                              type="button"
                              aria-label={`Eliminar pregunta para meditar ${qIdx + 1}`}
                              onClick={() =>
                                updateDay(activeDay.dayNumber, (d) => ({
                                  ...d,
                                  questions: d.questions.filter((_, i) => i !== qIdx),
                                }))
                              }
                              className="p-2 text-[#8C847A] hover:text-[#8C2D19] rounded-lg hover:bg-[#FDF3F0]"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Comprehension Quiz Questions & Answers Editor */}
                  <div className="space-y-4 border-b border-[#EFEAE0] pb-6">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <HelpCircle className="w-4 h-4 text-[#234232]" aria-hidden="true" />
                          <span className="text-xs font-semibold text-[#6B655E]">
                            Cuestionario de comprensión: preguntas y respuestas ({activeDay.comprehensionQuiz.length}/5)
                          </span>
                        </div>
                        <p className="text-[11px] text-[#8C847A]">
                          Edita cada pregunta, sus opciones de respuesta y selecciona cuál es la respuesta correcta.
                        </p>
                      </div>
                      {activeDay.comprehensionQuiz.length < 5 && (
                        <div className="flex flex-wrap items-center gap-2">
                          {activeDay.comprehensionQuiz.length < 4 && (
                            <button
                              type="button"
                              onClick={() =>
                                updateDay(activeDay.dayNumber, (d) => ({
                                  ...d,
                                  comprehensionQuiz: [
                                    ...d.comprehensionQuiz,
                                    ...Array.from(
                                      { length: Math.max(0, 5 - d.comprehensionQuiz.length) },
                                      () => createBlankQuizQuestion(preserveBlankFields)
                                    ),
                                  ],
                                }))
                              }
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D0C3] bg-white text-[#1C1917] rounded-lg hover:bg-[#FAF8F4] transition-colors"
                            >
                              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Completar 5 espacios</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() =>
                              updateDay(activeDay.dayNumber, (d) => ({
                                ...d,
                                comprehensionQuiz: [
                                  ...d.comprehensionQuiz,
                                  createBlankQuizQuestion(preserveBlankFields),
                                ],
                              }))
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#ECF2ED] text-[#234232] rounded-lg hover:bg-[#DDE9E0] transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Agregar pregunta</span>
                          </button>
                        </div>
                      )}
                    </div>

                    {activeDay.comprehensionQuiz.length === 0 ? (
                      <div className="rounded-lg border border-dashed border-[#D8D0C3] bg-[#FAF8F4] p-6 text-center space-y-2">
                        <p className="text-xs text-[#57534E]">
                          Este día aún no tiene preguntas de comprensión.
                        </p>
                        <button
                          type="button"
                          onClick={() =>
                            updateDay(activeDay.dayNumber, (d) => ({
                              ...d,
                              comprehensionQuiz: [createBlankQuizQuestion(preserveBlankFields)],
                            }))
                          }
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326]"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Crear primera pregunta</span>
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-5">
                        {activeDay.comprehensionQuiz.map((quizItem, qIdx) => (
                          <div
                            key={qIdx}
                            className="border border-[#E6E0D6] rounded-xl p-4 sm:p-5 bg-[#FAF8F4]/60 space-y-3.5"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex-1 space-y-1">
                                <label
                                  htmlFor={`quiz-q-${activeDay.dayNumber}-${qIdx}`}
                                  className="block text-[11px] font-semibold text-[#234232]"
                                >
                                  Pregunta {qIdx + 1}
                                </label>
                                <input
                                  id={`quiz-q-${activeDay.dayNumber}-${qIdx}`}
                                  type="text"
                                  value={quizItem.question}
                                  maxLength={BLUEPRINT_LIMITS.quizQuestionMax}
                                  placeholder={`Escribe la pregunta de comprensión ${qIdx + 1}...`}
                                  onChange={(e) =>
                                    updateQuizQuestion(activeDay.dayNumber, qIdx, (q) => ({
                                      ...q,
                                      question: e.target.value,
                                    }))
                                  }
                                  className="w-full text-sm font-medium text-[#1C1917] bg-white border border-[#DCD5C9] focus:border-[#234232] rounded-lg px-3.5 py-2 focus:outline-none"
                                />
                              </div>
                              <button
                                type="button"
                                aria-label={`Eliminar pregunta de comprensión ${qIdx + 1}`}
                                onClick={() =>
                                  updateDay(activeDay.dayNumber, (d) => ({
                                    ...d,
                                    comprehensionQuiz: d.comprehensionQuiz.filter(
                                      (_, i) => i !== qIdx
                                    ),
                                  }))
                                }
                                className="p-2 text-[#8C847A] hover:text-[#8C2D19] rounded-lg hover:bg-[#FDF3F0] mt-4"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            </div>

                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[11px] text-[#6B655E]">
                                <span>Opciones (haz clic en el círculo para marcar la respuesta correcta)</span>
                                {quizItem.options.length < 4 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      updateQuizQuestion(activeDay.dayNumber, qIdx, (q) => ({
                                        ...q,
                                        options: [
                                          ...q.options,
                                          preserveBlankFields
                                            ? ''
                                            : `Opción ${String.fromCharCode(65 + q.options.length)}`,
                                        ],
                                      }))
                                    }
                                    className="inline-flex items-center gap-1 font-medium text-[#234232] hover:underline"
                                  >
                                    <Plus className="w-3 h-3" aria-hidden="true" />
                                    <span>Agregar opción</span>
                                  </button>
                                )}
                              </div>

                              {quizItem.options.map((optionText, optIdx) => {
                                const isCorrect = quizItem.correctIndex === optIdx;
                                const letter = String.fromCharCode(65 + optIdx);
                                return (
                                  <div key={optIdx} className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        updateQuizQuestion(activeDay.dayNumber, qIdx, (q) => ({
                                          ...q,
                                          correctIndex: optIdx,
                                        }))
                                      }
                                      aria-pressed={isCorrect}
                                      title="Marcar como respuesta correcta"
                                      className={`inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors shrink-0 ${
                                        isCorrect
                                          ? 'bg-[#234232] border-[#234232] text-white'
                                          : 'bg-white border-[#DCD5C9] text-[#6B655E] hover:border-[#234232] hover:text-[#1C1917]'
                                      }`}
                                    >
                                      {isCorrect ? (
                                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      ) : (
                                        <Check className="w-3.5 h-3.5 opacity-30" aria-hidden="true" />
                                      )}
                                      <span>{letter}</span>
                                    </button>
                                    <input
                                      type="text"
                                      value={optionText}
                                      maxLength={BLUEPRINT_LIMITS.quizOptionMax}
                                      placeholder={`Opción ${letter}`}
                                      aria-label={`Opción ${letter} de pregunta ${qIdx + 1}`}
                                      onChange={(e) =>
                                        updateQuizQuestion(activeDay.dayNumber, qIdx, (q) => ({
                                          ...q,
                                          options: q.options.map((o, i) =>
                                            i === optIdx ? e.target.value : o
                                          ),
                                        }))
                                      }
                                      className={`flex-1 text-xs sm:text-sm bg-white border rounded-lg px-3 py-2 focus:outline-none ${
                                        isCorrect
                                          ? 'border-[#234232] text-[#1C1917] font-medium'
                                          : 'border-[#DCD5C9] text-[#292524] focus:border-[#234232]'
                                      }`}
                                    />
                                    {quizItem.options.length > 2 && (
                                      <button
                                        type="button"
                                        aria-label={`Quitar opción ${letter}`}
                                        onClick={() =>
                                          updateQuizQuestion(activeDay.dayNumber, qIdx, (q) => {
                                            const nextOptions = q.options.filter(
                                              (_, i) => i !== optIdx
                                            );
                                            const nextCorrect =
                                              q.correctIndex === optIdx
                                                ? 0
                                                : q.correctIndex > optIdx
                                                  ? q.correctIndex - 1
                                                  : q.correctIndex;
                                            return {
                                              ...q,
                                              options: nextOptions,
                                              correctIndex: Math.min(
                                                nextCorrect,
                                                nextOptions.length - 1
                                              ),
                                            };
                                          })
                                        }
                                        className="p-2 text-[#8C847A] hover:text-[#8C2D19] rounded-lg hover:bg-[#FDF3F0]"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                      </button>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            <div className="space-y-1">
                              <label
                                htmlFor={`quiz-exp-${activeDay.dayNumber}-${qIdx}`}
                                className="block text-[11px] font-medium text-[#6B655E]"
                              >
                                Explicación de la respuesta correcta
                              </label>
                              <input
                                id={`quiz-exp-${activeDay.dayNumber}-${qIdx}`}
                                type="text"
                                value={quizItem.explanation}
                                maxLength={BLUEPRINT_LIMITS.quizExplanationMax}
                                onChange={(e) =>
                                  updateQuizQuestion(activeDay.dayNumber, qIdx, (q) => ({
                                    ...q,
                                    explanation: e.target.value,
                                  }))
                                }
                                placeholder="Breve explicación basada en el versículo o reflexión..."
                                className="w-full text-xs text-[#44403C] bg-white border border-[#DCD5C9] focus:border-[#234232] rounded-lg px-3 py-2 focus:outline-none"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Prayer & Action Step */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                    <div className="space-y-1.5">
                      <label htmlFor="editor-day-prayer" className="block text-xs font-semibold text-[#6B655E]">
                        Oración del día
                      </label>
                      <textarea
                        id="editor-day-prayer"
                        rows={4}
                        value={activeDay.prayer}
                        maxLength={BLUEPRINT_LIMITS.prayerMax}
                        placeholder="Escribe la oración sugerida para cerrar el día..."
                        onFocus={(e) => {
                          lastFocusedFieldRef.current = { kind: 'prayer', el: e.currentTarget };
                        }}
                        onChange={(e) =>
                          updateDay(activeDay.dayNumber, (d) => ({ ...d, prayer: e.target.value }))
                        }
                        className="w-full font-editorial italic text-base text-[#1C1917] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2.5 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1.5">
                      <label htmlFor="editor-day-action" className="block text-xs font-semibold text-[#6B655E]">
                        Paso práctico para hoy
                      </label>
                      <textarea
                        id="editor-day-action"
                        rows={4}
                        value={activeDay.actionStep}
                        maxLength={BLUEPRINT_LIMITS.actionStepMax}
                        placeholder="Escribe una acción práctica concreta para aplicar hoy..."
                        onFocus={(e) => {
                          lastFocusedFieldRef.current = { kind: 'actionStep', el: e.currentTarget };
                        }}
                        onChange={(e) =>
                          updateDay(activeDay.dayNumber, (d) => ({
                            ...d,
                            actionStep: e.target.value,
                          }))
                        }
                        className="w-full text-sm text-[#292524] bg-[#FAF8F4]/70 focus:bg-white border border-[#E6E0D6] focus:border-[#234232] rounded-lg px-3.5 py-2.5 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Bottom Page Navigation */}
                  <div className="pt-6 border-t border-[#EFEAE0] flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() =>
                        setActiveSection(
                          activeDay.dayNumber > 1 ? activeDay.dayNumber - 1 : 'cover'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#1C1917] hover:bg-[#FAF8F4]"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{activeDay.dayNumber > 1 ? `Día ${activeDay.dayNumber - 1}` : 'Portada'}</span>
                    </button>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void validateAndSave()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60"
                      >
                        <Save className="w-4 h-4" aria-hidden="true" />
                        <span>{isSaving ? 'Guardando…' : 'Guardar cambios'}</span>
                      </button>

                      {activeDay.dayNumber < draft.days.length && (
                        <button
                          type="button"
                          onClick={() => setActiveSection(activeDay.dayNumber + 1)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-[#D8D0C3] rounded-lg text-[#1C1917] hover:bg-[#FAF8F4]"
                        >
                          <span>Día {activeDay.dayNumber + 1}</span>
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )
            )}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
