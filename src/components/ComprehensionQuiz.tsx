import { useEffect, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Layers, ListChecks, RotateCcw, Sparkles, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { ComprehensionQuestion } from '../types/devotional';
import { scoreComprehensionQuiz } from '../utils/planLogic';

const QUIZ_STORAGE_KEY = 'senda_quiz_answers_v1';
const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function loadSavedSelections(quizKey: string): Record<number, number> {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, Record<number, number>>;
    const entry = parsed?.[quizKey];
    return entry && typeof entry === 'object' ? entry : {};
  } catch {
    return {};
  }
}

function saveSelections(quizKey: string, selections: Record<number, number>): void {
  try {
    const raw = localStorage.getItem(QUIZ_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as Record<string, Record<number, number>>) : {};
    if (Object.keys(selections).length === 0) {
      delete parsed[quizKey];
    } else {
      parsed[quizKey] = selections;
    }
    localStorage.setItem(QUIZ_STORAGE_KEY, JSON.stringify(parsed));
  } catch {
    // ignore storage quota errors
  }
}

export function clearQuizAnswers(quizKey: string): void {
  saveSelections(quizKey, {});
}

interface ComprehensionQuizProps {
  quizKey: string;
  questions: ComprehensionQuestion[];
  quizAnswers?: number[];
  onQuizAnswersChange?: (selections: Record<number, number>) => void;
}

export function ComprehensionQuiz({
  quizKey,
  questions,
  quizAnswers,
  onQuizAnswersChange,
}: ComprehensionQuizProps) {
  const [selections, setSelections] = useState<Record<number, number>>(() => {
    if (Array.isArray(quizAnswers) && quizAnswers.length > 0) {
      const rec: Record<number, number> = {};
      quizAnswers.forEach((choice, idx) => {
        if (Number.isInteger(choice) && choice >= 0 && choice <= 3) {
          rec[idx] = choice;
        }
      });
      if (Object.keys(rec).length > 0) return rec;
    }
    return loadSavedSelections(quizKey);
  });

  const [stepMode, setStepMode] = useState(false);
  const [activeQuestionIdx, setActiveQuestionIdx] = useState(0);

  useEffect(() => {
    setActiveQuestionIdx(0);
    if (Array.isArray(quizAnswers) && quizAnswers.length > 0) {
      const rec: Record<number, number> = {};
      quizAnswers.forEach((choice, idx) => {
        if (Number.isInteger(choice) && choice >= 0 && choice <= 3) {
          rec[idx] = choice;
        }
      });
      if (Object.keys(rec).length > 0) {
        setSelections(rec);
        return;
      }
    }
    setSelections(loadSavedSelections(quizKey));
  }, [quizKey, quizAnswers]);

  if (!questions || questions.length === 0) {
    return null;
  }

  const score = scoreComprehensionQuiz(questions, selections);
  const answeredPct = Math.round((score.answeredCount / Math.max(1, score.totalCount)) * 100);

  const handleSelectOption = (questionIndex: number, optionIndex: number) => {
    if (typeof selections[questionIndex] === 'number') return;
    const next = { ...selections, [questionIndex]: optionIndex };
    setSelections(next);
    saveSelections(quizKey, next);
    onQuizAnswersChange?.(next);
  };

  const handleReset = () => {
    setSelections({});
    setActiveQuestionIdx(0);
    saveSelections(quizKey, {});
    onQuizAnswersChange?.({});
  };

  const renderQuestionCard = (item: ComprehensionQuestion, qIdx: number) => {
    const selectedIdx = selections[qIdx];
    const isAnswered = typeof selectedIdx === 'number';
    const isQuestionCorrect = isAnswered && selectedIdx === item.correctIndex;

    return (
      <motion.li
        key={`${quizKey}-q-${qIdx}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="bg-[#FAF8F4] border border-[#E6E0D6] rounded-xl p-4 sm:p-5 space-y-3.5 shadow-2xs"
      >
        <p className="text-sm sm:text-[15px] font-medium text-[#1C1917] leading-relaxed flex items-start gap-2.5">
          <span className="text-xs font-semibold text-[#234232] bg-[#EBF3ED] px-2 py-0.5 rounded-md tabular-nums shrink-0">
            0{qIdx + 1}
          </span>
          <span>{item.question}</span>
        </p>

        <div className="grid grid-cols-1 gap-2" role="group" aria-label={`Opciones de la pregunta ${qIdx + 1}`}>
          {item.options.map((option, optIdx) => {
            const isSelected = selectedIdx === optIdx;
            const isCorrectOption = optIdx === item.correctIndex;
            const letter = OPTION_LETTERS[optIdx] || String(optIdx + 1);

            let optionStyle =
              'bg-white border-[#E2DBD0] text-[#292524] hover:border-[#234232]/60 hover:bg-[#F5F1E9] hover:translate-x-0.5';
            if (isAnswered) {
              if (isCorrectOption) {
                optionStyle = 'bg-[#ECF2ED] border-[#234232]/60 text-[#1C1917] shadow-2xs';
              } else if (isSelected) {
                optionStyle = 'bg-[#FDF3F0] border-[#8C2D19]/50 text-[#1C1917]';
              } else {
                optionStyle = 'bg-white/70 border-[#E6E0D6] text-[#6B655E]';
              }
            }

            return (
              <motion.button
                key={optIdx}
                type="button"
                whileTap={!isAnswered ? { scale: 0.99 } : undefined}
                disabled={isAnswered}
                onClick={() => handleSelectOption(qIdx, optIdx)}
                aria-pressed={isSelected}
                className={`w-full min-h-[44px] text-left px-3.5 py-2.5 rounded-lg border text-sm transition-all flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#234232] ${optionStyle} ${
                  isAnswered ? 'cursor-default' : 'cursor-pointer'
                }`}
              >
                <span className="flex items-start gap-2.5 leading-snug">
                  <span className="text-xs font-semibold text-[#6B655E] tabular-nums mt-0.5 shrink-0">
                    {letter}.
                  </span>
                  <span>{option}</span>
                </span>

                {isAnswered && isCorrectOption && (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#234232] shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{isSelected ? 'Correcto' : 'Correcta'}</span>
                  </motion.span>
                )}

                {isAnswered && isSelected && !isCorrectOption && (
                  <motion.span
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#8C2D19] shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Tu elección</span>
                  </motion.span>
                )}
              </motion.button>
            );
          })}
        </div>

        <AnimatePresence>
          {isAnswered && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              role="status"
              className={`pt-2.5 border-t border-[#E6E0D6] text-xs leading-relaxed flex items-start gap-2 overflow-hidden ${
                isQuestionCorrect ? 'text-[#234232]' : 'text-[#8C2D19]'
              }`}
            >
              {isQuestionCorrect ? (
                <Check className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              ) : (
                <X className="w-3.5 h-3.5 mt-0.5 shrink-0" aria-hidden="true" />
              )}
              <p className="text-[#44403C]">
                <span
                  className={`font-semibold mr-1.5 ${
                    isQuestionCorrect ? 'text-[#234232]' : 'text-[#8C2D19]'
                  }`}
                >
                  {isQuestionCorrect ? 'Correcto.' : 'Revisa este punto.'}
                </span>
                {item.explanation}
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.li>
    );
  };

  return (
    <section
      aria-labelledby={`quiz-heading-${quizKey}`}
      className="space-y-5 max-w-prose border-t border-[#E6E0D6] pt-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h3
            id={`quiz-heading-${quizKey}`}
            className="text-xs font-semibold text-[#6B655E] uppercase tracking-wider"
          >
            Comprueba tu comprensión
          </h3>
          <p className="text-xs text-[#6B655E] tabular-nums">
            {questions.length === 5
              ? '5 preguntas de opción múltiple (4 sobre los versículos bíblicos y 1 sobre la reflexión)'
              : `${questions.length} preguntas de opción múltiple sobre el pasaje y la reflexión`}
            {score.answeredCount > 0 && (
              <>
                {' · '}
                <span className="font-semibold text-[#234232]">
                  {score.correctCount} de {score.totalCount} aciertos
                </span>
              </>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStepMode((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] bg-[#FAF8F4] border border-[#E6E0D6] rounded-md hover:bg-[#F2EDE4] transition-colors"
          >
            {stepMode ? (
              <>
                <ListChecks className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                <span>Ver todas</span>
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                <span>Modo una por una</span>
              </>
            )}
          </button>

          {score.answeredCount > 0 && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#57534E] border border-[#E6E0D6] rounded-md hover:text-[#1C1917] hover:bg-[#FAF8F4] transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reiniciar</span>
            </button>
          )}
        </div>
      </div>

      {/* Live interactive quiz progress bar */}
      <div className="space-y-1.5">
        <div className="h-1.5 bg-[#EFEAE0] rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-[#234232] rounded-full"
            initial={false}
            animate={{ width: `${answeredPct}%` }}
            transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          />
        </div>
      </div>

      {stepMode ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {questions.map((_, idx) => {
                const answered = typeof selections[idx] === 'number';
                const correct = answered && selections[idx] === questions[idx].correctIndex;
                const isCurrent = idx === activeQuestionIdx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveQuestionIdx(idx)}
                    aria-label={`Pregunta ${idx + 1}`}
                    className={`h-7 min-w-[28px] px-2 rounded-md text-xs font-medium transition-all ${
                      isCurrent
                        ? 'bg-[#234232] text-white shadow-xs'
                        : answered
                          ? correct
                            ? 'bg-[#ECF2ED] text-[#234232] border border-[#C3D7C7]'
                            : 'bg-[#FDF3F0] text-[#8C2D19] border border-[#ECCBC2]'
                          : 'bg-[#F5F2EC] text-[#57534E] hover:bg-[#EAE4D9]'
                    }`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={activeQuestionIdx <= 0}
                onClick={() => setActiveQuestionIdx((i) => Math.max(0, i - 1))}
                className="p-1.5 rounded-md border border-[#E6E0D6] text-[#1C1917] hover:bg-[#FAF8F4] disabled:opacity-40"
                aria-label="Pregunta anterior"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                disabled={activeQuestionIdx >= questions.length - 1}
                onClick={() => setActiveQuestionIdx((i) => Math.min(questions.length - 1, i + 1))}
                className="p-1.5 rounded-md border border-[#E6E0D6] text-[#1C1917] hover:bg-[#FAF8F4] disabled:opacity-40"
                aria-label="Siguiente pregunta"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <ol className="list-none">
            {renderQuestionCard(questions[activeQuestionIdx], activeQuestionIdx)}
          </ol>
        </div>
      ) : (
        <ol className="space-y-5">
          {questions.map((item, qIdx) => renderQuestionCard(item, qIdx))}
        </ol>
      )}

      <AnimatePresence>
        {score.isComplete && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            role="status"
            className="border border-[#C3D7C7] bg-[#ECF2ED]/70 rounded-xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-[#234232] text-white shrink-0">
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="text-sm font-semibold text-[#1C1917] tabular-nums">
                  Resultado final: {score.correctCount} de {score.totalCount} aciertos
                </p>
                <p className="text-xs text-[#57534E]">
                  {score.correctCount === score.totalCount
                    ? 'Excelente atención al versículo y a la reflexión de hoy.'
                    : score.correctCount >= 3
                      ? 'Buena comprensión del pasaje; repasa las explicaciones anteriores si deseas afinar detalles.'
                      : 'Te sugerimos releer con calma el versículo clave y la reflexión para afianzar estas ideas.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="text-xs font-medium text-[#234232] hover:underline whitespace-nowrap"
            >
              Intentar de nuevo
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
