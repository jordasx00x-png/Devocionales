import { useState } from 'react';
import { ArrowRight, BookOpen, Loader2 } from 'lucide-react';
import type { DevotionalPlan, GeneratePlanInput, PlanFocus } from '../types/devotional';

interface PlanCreatorProps {
  onGenerate: (input: GeneratePlanInput & { publishImmediately: boolean }) => Promise<void>;
  isGenerating: boolean;
  generationStage?: string | null;
  errorMessage: string | null;
  activePlan: DevotionalPlan | null;
  onOpenActivePlan: () => void;
}

const TOPIC_SUGGESTIONS = [
  'Paz en tiempos de incertidumbre',
  'El Sermón del Monte (Mateo 5–7)',
  'Sabiduría diaria en Proverbios',
  'El fruto del Espíritu (Gálatas 5)',
  'Salmos de gratitud y confianza',
];

const FOCUS_OPTIONS: Array<{ id: PlanFocus; label: string; desc: string }> = [
  { id: 'grupo', label: 'En grupo', desc: 'Preguntas para compartir en comunidad' },
  { id: 'devocional', label: 'Devocional', desc: 'Lectura pausada y oración personal' },
  { id: 'estudio', label: 'Estudio bíblico', desc: 'Contexto y observación profunda' },
];

const MINUTE_OPTIONS = [5, 10, 20];
const BIBLE_VERSIONS = [
  'Reina-Valera 1960',
  'Nueva Versión Internacional',
  'Dios Habla Hoy',
];

export function PlanCreator({
  onGenerate,
  isGenerating,
  generationStage,
  errorMessage,
  activePlan,
  onOpenActivePlan,
}: PlanCreatorProps) {
  const [theme, setTheme] = useState('');
  const [focus, setFocus] = useState<PlanFocus>('grupo');
  const [estimatedMinutes, setEstimatedMinutes] = useState(15);
  const [bibleVersion, setBibleVersion] = useState('Reina-Valera 1960');
  const [extraNotes, setExtraNotes] = useState('');
  const [publishImmediately, setPublishImmediately] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [imageError, setImageError] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (theme.trim().length < 2) {
      setValidationError('Escribe un tema, libro bíblico o inquietud para generar el devocional de 6 días.');
      return;
    }
    setValidationError(null);
    await onGenerate({
      theme: theme.trim(),
      focus,
      estimatedMinutes,
      bibleVersion,
      extraNotes: extraNotes.trim(),
      publishImmediately,
    });
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 lg:py-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Left Column: Admin Editorial Headline + AI Generator Form */}
        <div className="lg:col-span-7 flex flex-col justify-between space-y-5">
          <div className="space-y-2.5">
            <p className="text-xs font-medium text-[#6B655E]">
              Panel del administrador · Estudio bíblico con IA
            </p>
            <h1 className="font-editorial text-3xl sm:text-[2.5rem] font-medium tracking-tight text-[#1C1917] leading-[1.1]">
              Crea el devocional semanal para tu grupo
            </h1>
            <p className="text-sm sm:text-base text-[#57534E] leading-relaxed max-w-xl">
              Genera un recorrido profundo de seis días con contexto bíblico y cuestionario de comprensión. Solo tú creas y publicas; cada miembro verá el devocional y llevará su propio cumplimiento.
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-1.5">
              <label
                htmlFor="plan-theme-input"
                className="block text-sm font-medium text-[#1C1917]"
              >
                Tema, libro bíblico o serie de la semana
              </label>
              <input
                id="plan-theme-input"
                type="text"
                value={theme}
                onChange={(e) => {
                  setTheme(e.target.value);
                  if (validationError) setValidationError(null);
                }}
                maxLength={120}
                placeholder="Ej. Cómo cultivar paz en medio del trabajo, Carta a los Filipenses..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232] transition-colors"
              />
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-1 text-xs text-[#6B655E]">
                <span>Ideas:</span>
                {TOPIC_SUGGESTIONS.map((suggestion, idx) => (
                  <span key={suggestion} className="inline-flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => {
                        setTheme(suggestion);
                        setValidationError(null);
                      }}
                      className="text-left hover:text-[#1C1917] underline underline-offset-4 decoration-[#D5CEC2] hover:decoration-[#234232] transition-colors"
                    >
                      {suggestion}
                    </button>
                    {idx < TOPIC_SUGGESTIONS.length - 1 && (
                      <span aria-hidden="true" className="text-[#CFC7B9]">·</span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            {/* Focus selector */}
            <div className="space-y-2">
              <span className="block text-sm font-medium text-[#1C1917]">
                Enfoque del devocional
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 p-1 bg-[#F4F0E8] rounded-lg">
                {FOCUS_OPTIONS.map((opt) => {
                  const selected = focus === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setFocus(opt.id)}
                      aria-pressed={selected}
                      className={`px-3 py-2.5 text-left rounded-md transition-colors ${
                        selected
                          ? 'bg-white text-[#1C1917] shadow-xs'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      <span className="block text-xs font-semibold whitespace-nowrap">
                        {opt.label}
                      </span>
                      <span className="block text-[11px] text-[#6B655E] mt-0.5 leading-snug">
                        {opt.desc}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Duration & Bible version */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <span className="block text-sm font-medium text-[#1C1917]">
                  Tiempo diario
                </span>
                <div className="flex items-center gap-1 p-1 bg-[#F4F0E8] rounded-lg">
                  {MINUTE_OPTIONS.map((mins) => {
                    const active = estimatedMinutes === mins;
                    return (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setEstimatedMinutes(mins)}
                        aria-pressed={active}
                        className={`flex-1 py-2 text-xs font-medium rounded-md transition-colors tabular-nums whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#1C1917] shadow-xs'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {mins} min
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="bible-version-select"
                  className="block text-sm font-medium text-[#1C1917]"
                >
                  Traducción bíblica
                </label>
                <select
                  id="bible-version-select"
                  value={bibleVersion}
                  onChange={(e) => setBibleVersion(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg text-[#1C1917] focus:outline-none focus:border-[#234232]"
                >
                  {BIBLE_VERSIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="extra-notes-input"
                className="block text-sm font-medium text-[#1C1917]"
              >
                Matiz pastoral opcional
              </label>
              <input
                id="extra-notes-input"
                type="text"
                value={extraNotes}
                onChange={(e) => setExtraNotes(e.target.value)}
                maxLength={240}
                placeholder="Ej. Enfocado en jóvenes adultos o familias de la congregación"
                className="w-full px-4 py-2.5 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232]"
              />
            </div>

            <label className="flex items-center gap-2.5 text-sm text-[#292524] cursor-pointer select-none pt-1">
              <input
                type="checkbox"
                checked={publishImmediately}
                onChange={(e) => setPublishImmediately(e.target.checked)}
                className="w-4 h-4 accent-[#234232] rounded"
              />
              <span>Publicar a los encargados al crear (los miembros lo verán cuando su encargado lo asigne)</span>
            </label>

            {(validationError || errorMessage) && (
              <div
                role="alert"
                className="px-4 py-3 text-sm text-[#8C2D19] bg-[#FDF3F0] border border-[#ECCBC2] rounded-lg"
              >
                {validationError || errorMessage}
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <button
                type="submit"
                disabled={isGenerating}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 min-h-[46px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 transition-colors sm:whitespace-nowrap shrink-0"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>{generationStage || 'Redactando devocional de 6 días...'}</span>
                  </>
                ) : (
                  <>
                    <span>Generar devocional de 6 días</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </>
                )}
              </button>

              {activePlan && (
                <button
                  type="button"
                  onClick={onOpenActivePlan}
                  className="text-sm font-medium text-[#234232] hover:text-[#1A3326] underline underline-offset-4 whitespace-nowrap shrink-0 text-center sm:text-left py-2"
                >
                  Abrir devocional activo
                </button>
              )}
            </div>
          </form>
        </div>

        {/* Right Column: Serene Editorial Visual + Quick Active Plan Card */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          <div className="relative flex-1 min-h-[280px] rounded-xl overflow-hidden border border-[#E6E0D6] bg-[#EFEAE0]">
            {!imageError ? (
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/hero_devotional_still_life_1796836719255.jpg`}
                alt="Biblia abierta sobre piedra cálida junto a una libreta y una rama de olivo bajo luz suave de mañana"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full lg:h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F4EFE6] to-[#E6DFD2] text-[#57534E]">
                <BookOpen className="w-8 h-8 mb-3 text-[#234232]" aria-hidden="true" />
                <p className="font-editorial text-lg text-[#1C1917]">Lectura semanal guiada</p>
              </div>
            )}
          </div>

          {activePlan && (
            <div className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-xs text-[#6B655E]">
                <span>{activePlan.published ? 'Publicado al grupo' : 'Borrador'}</span>
                <span aria-hidden="true">·</span>
                <span>{activePlan.bibleVersion}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{activePlan.estimatedMinutes} min/día</span>
              </div>
              <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
                {activePlan.title}
              </h2>
              <p className="text-sm text-[#57534E] line-clamp-2 leading-relaxed">
                {activePlan.weeklySummary}
              </p>
              <button
                type="button"
                onClick={onOpenActivePlan}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#234232] hover:text-[#1A3326] transition-colors pt-1"
              >
                <span>Abrir en lector</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
