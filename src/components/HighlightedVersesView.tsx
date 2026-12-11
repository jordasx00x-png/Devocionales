import { useState } from 'react';
import { ArrowUpRight, Check, Copy, Plus, Search, Trash2 } from 'lucide-react';
import type { HighlightedVerseItem, HighlightTone } from '../types/devotional';

interface HighlightedVersesViewProps {
  verses: HighlightedVerseItem[];
  onAddCustomVerse: (input: {
    verseRef: string;
    verseText: string;
    tone: HighlightTone;
    note: string;
  }) => Promise<void>;
  onRemoveVerse: (item: HighlightedVerseItem) => void;
  onJumpToPlanDay: (planId: string, dayNumber: number) => void;
}

const TONE_META: Record<HighlightTone, { label: string; bg: string }> = {
  amber: { label: 'Ámbar', bg: 'bg-[#FBF3DC]' },
  sage: { label: 'Salvia', bg: 'bg-[#ECF2ED]' },
  stone: { label: 'Piedra', bg: 'bg-[#F0ECE4]' },
};

export function HighlightedVersesView({
  verses,
  onAddCustomVerse,
  onRemoveVerse,
  onJumpToPlanDay,
}: HighlightedVersesViewProps) {
  const [search, setSearch] = useState('');
  const [toneFilter, setToneFilter] = useState<'all' | HighlightTone>('all');
  const [showAddForm, setShowAddForm] = useState(false);
  const [verseRef, setVerseRef] = useState('');
  const [verseText, setVerseText] = useState('');
  const [tone, setTone] = useState<HighlightTone>('amber');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = verses.filter((v) => {
    const matchesTone = toneFilter === 'all' || v.tone === toneFilter;
    const q = search.trim().toLowerCase();
    const matchesText =
      !q ||
      v.verseRef.toLowerCase().includes(q) ||
      v.verseText.toLowerCase().includes(q) ||
      v.note.toLowerCase().includes(q) ||
      v.planTitle.toLowerCase().includes(q);
    return matchesTone && matchesText;
  });

  const handleCopy = async (item: HighlightedVerseItem) => {
    const formatted = `"${item.verseText}" — ${item.verseRef}`;
    try {
      await navigator.clipboard.writeText(formatted);
      setCopiedId(item.id);
      setTimeout(() => setCopiedId((curr) => (curr === item.id ? null : curr)), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (verseRef.trim().length < 2 || verseText.trim().length < 4) {
      setFormError('Escribe la cita bíblica y el texto del versículo.');
      return;
    }
    setFormError(null);
    await onAddCustomVerse({
      verseRef: verseRef.trim(),
      verseText: verseText.trim(),
      tone,
      note: note.trim(),
    });
    setVerseRef('');
    setVerseText('');
    setNote('');
    setShowAddForm(false);
  };

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-10 lg:py-12 space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#E6E0D6] pb-6">
        <div className="space-y-1.5">
          <h1 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1C1917]">
            Versículos destacados
          </h1>
          <p className="text-sm text-[#57534E]">
            Tu archivo personal de promesas y pasajes guardados durante la semana.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>{showAddForm ? 'Cerrar' : 'Agregar versículo'}</span>
        </button>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#E6E0D6] rounded-xl p-6 space-y-4 max-w-2xl"
        >
          <h2 className="font-editorial text-xl font-medium text-[#1C1917]">
            Guardar nuevo versículo destacado
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="custom-verse-ref" className="block text-xs font-medium text-[#1C1917]">
                Cita bíblica
              </label>
              <input
                id="custom-verse-ref"
                type="text"
                value={verseRef}
                onChange={(e) => setVerseRef(e.target.value)}
                maxLength={80}
                placeholder="Ej. Isaías 41:10"
                className="w-full px-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg"
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#1C1917]">Tono de resaltado</span>
              <div className="flex items-center gap-1 p-1 bg-[#F4F0E8] rounded-lg">
                {(['amber', 'sage', 'stone'] as HighlightTone[]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTone(t)}
                    aria-pressed={tone === t}
                    className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors ${
                      tone === t ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#57534E]'
                    }`}
                  >
                    {TONE_META[t].label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-verse-text" className="block text-xs font-medium text-[#1C1917]">
              Texto del versículo
            </label>
            <textarea
              id="custom-verse-text"
              rows={3}
              value={verseText}
              onChange={(e) => setVerseText(e.target.value)}
              maxLength={600}
              placeholder="No temas, porque yo estoy contigo..."
              className="w-full px-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="custom-verse-note" className="block text-xs font-medium text-[#1C1917]">
              Nota personal (opcional)
            </label>
            <input
              id="custom-verse-note"
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={350}
              placeholder="Por qué este pasaje es importante para ti"
              className="w-full px-3.5 py-2 text-sm bg-[#FAF8F4] border border-[#DCD5C9] rounded-lg"
            />
          </div>

          {formError && <p className="text-xs text-[#8C2D19]">{formError}</p>}

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326]"
            >
              Guardar versículo
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="px-4 py-2 text-sm font-medium text-[#57534E] hover:text-[#1C1917]"
            >
              Cancelar
            </button>
          </div>
        </form>
      )}

      {/* Search & Tone Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search
            className="w-4 h-4 text-[#8C847A] absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar versículo, cita o nota..."
            aria-label="Buscar versículos destacados"
            className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#E6E0D6] rounded-lg text-[#1C1917] placeholder:text-[#8C847A] focus:outline-none focus:border-[#234232]"
          />
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#F2EDE4] rounded-lg w-full sm:w-auto overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'Todos' },
              { id: 'amber', label: 'Ámbar' },
              { id: 'sage', label: 'Salvia' },
              { id: 'stone', label: 'Piedra' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setToneFilter(tab.id)}
              aria-pressed={toneFilter === tab.id}
              className={`flex-1 sm:flex-initial px-3 py-2 min-h-[38px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                toneFilter === tab.id
                  ? 'bg-white text-[#1C1917] shadow-xs'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Verses Grid */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-12 text-center space-y-3">
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
            Aún no tienes versículos destacados aquí
          </h2>
          <p className="text-sm text-[#57534E] max-w-md mx-auto">
            Marca cualquier versículo clave mientras lees tu plan o guarda uno manualmente con el botón superior.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filtered.map((item) => {
            const meta = TONE_META[item.tone] || TONE_META.amber;
            const isCopied = copiedId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white border border-[#E6E0D6] rounded-xl p-6 flex flex-col justify-between gap-5"
              >
                <div className="space-y-4">
                  <div className="flex items-center gap-2 text-xs text-[#6B655E]">
                    <span className="font-medium text-[#1C1917]">{item.verseRef}</span>
                    <span aria-hidden="true">·</span>
                    <span>{meta.label}</span>
                    {item.dayNumber > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[200px]">
                          Día {item.dayNumber} · {item.planTitle}
                        </span>
                      </>
                    )}
                  </div>

                  <p className={`font-editorial italic text-xl text-[#1C1917] leading-relaxed p-4 rounded-lg ${meta.bg}`}>
                    “{item.verseText}”
                  </p>

                  {item.note && (
                    <p className="text-sm text-[#57534E] leading-relaxed">
                      {item.note}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-3 border-t border-[#F0ECE4] pt-4">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleCopy(item)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] transition-colors"
                    >
                      {isCopied ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>

                    {item.planId && item.dayNumber > 0 && (
                      <button
                        type="button"
                        onClick={() => onJumpToPlanDay(item.planId, item.dayNumber)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#234232] hover:text-[#1A3326] transition-colors"
                      >
                        <span>Ir al día</span>
                        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveVerse(item)}
                    aria-label={`Quitar ${item.verseRef} de destacados`}
                    className="p-1.5 text-[#6B655E] hover:text-[#8C2D19] rounded-md transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
