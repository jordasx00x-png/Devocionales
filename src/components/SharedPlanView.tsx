import { ArrowLeft, BookmarkPlus } from 'lucide-react';
import type { SharedPlan } from '../types/devotional';
import { getFocusLabel } from '../utils/planLogic';
import { ComprehensionQuiz } from './ComprehensionQuiz';

interface SharedPlanViewProps {
  sharedPlan: SharedPlan | null;
  loading: boolean;
  error: string | null;
  onSaveCopy: (shared: SharedPlan) => void;
  onBackHome: () => void;
}

export function SharedPlanView({
  sharedPlan,
  loading,
  error,
  onSaveCopy,
  onBackHome,
}: SharedPlanViewProps) {
  if (loading) {
    return (
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-16 text-center space-y-3">
        <p className="text-sm text-[#6B655E]">Cargando plan devocional compartido...</p>
      </section>
    );
  }

  if (error || !sharedPlan) {
    return (
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl font-medium text-[#1C1917]">
          Enlace no disponible
        </h1>
        <p className="text-sm text-[#57534E]">
          {error || 'No pudimos encontrar este devocional compartido.'}
        </p>
        <button
          type="button"
          onClick={onBackHome}
          className="px-4 py-2 text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326]"
        >
          Ir al inicio
        </button>
      </section>
    );
  }

  return (
    <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 lg:py-12 space-y-10">
      <div className="space-y-6 border-b border-[#E6E0D6] pb-8">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B655E] hover:text-[#1C1917]"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Volver a Fuego Nuevo</span>
        </button>

        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#6B655E]">
              <span>Compartido por {sharedPlan.authorName}</span>
              <span aria-hidden="true">·</span>
              <span>{getFocusLabel(sharedPlan.focus)}</span>
              <span aria-hidden="true">·</span>
              <span>{sharedPlan.bibleVersion}</span>
            </div>
            <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
              {sharedPlan.title}
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed">
              {sharedPlan.weeklySummary}
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSaveCopy(sharedPlan)}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="w-4 h-4" aria-hidden="true" />
            <span>Guardar copia y personalizar</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {sharedPlan.days.map((day) => (
          <article
            key={day.dayNumber}
            className="bg-white border border-[#E6E0D6] rounded-xl p-6 sm:p-8 space-y-5"
          >
            <div className="space-y-1">
              <p className="text-xs font-medium text-[#6B655E]">
                {day.dayLabel} · {day.passageRef}
              </p>
              <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
                {day.title}
              </h2>
            </div>

            <blockquote className="bg-[#FAF8F4] border-y border-[#E6E0D6] px-4 py-4 space-y-1.5">
              <p className="font-editorial italic text-lg text-[#1C1917] leading-relaxed">
                “{day.keyVerseText}”
              </p>
              <footer className="text-xs text-[#57534E]">— {day.keyVerseRef}</footer>
            </blockquote>

            {day.passageContext && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-semibold text-[#6B655E]">
                  Contexto histórico y bíblico
                </h3>
                <p className="text-sm text-[#44403C] leading-relaxed bg-[#FAF8F4] rounded-lg px-4 py-3">
                  {day.passageContext}
                </p>
              </div>
            )}

            <div className="space-y-3 text-sm sm:text-[15px] text-[#292524] leading-[1.75]">
              {day.reflection.split('\n\n').map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
            </div>

            {day.crossReferences && day.crossReferences.length > 0 && (
              <div className="space-y-1.5 border-t border-[#F0ECE4] pt-4">
                <h3 className="text-xs font-semibold text-[#6B655E]">
                  Pasajes complementarios
                </h3>
                <ul className="space-y-1 text-sm text-[#44403C]">
                  {day.crossReferences.map((ref, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span aria-hidden="true" className="text-[#8C847A]">·</span>
                      <span>{ref}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {day.comprehensionQuiz && day.comprehensionQuiz.length > 0 && (
              <ComprehensionQuiz
                quizKey={`shared_${sharedPlan.shareId}_day_${day.dayNumber}`}
                questions={day.comprehensionQuiz}
              />
            )}

            {day.prayer && (
              <p className="font-editorial italic text-base text-[#57534E] border-t border-[#F0ECE4] pt-4">
                Oración: {day.prayer}
              </p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
