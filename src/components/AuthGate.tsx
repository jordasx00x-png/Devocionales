import { useState } from 'react';
import { BookOpen, Lock, LogIn, ShieldCheck } from 'lucide-react';

interface AuthGateProps {
  onSignIn: () => void;
  onSignOut?: () => void;
  authReady: boolean;
  isPausedMember?: boolean;
  userEmail?: string | null;
}

export function AuthGate({
  onSignIn,
  onSignOut,
  authReady,
  isPausedMember = false,
  userEmail,
}: AuthGateProps) {
  const [imageError, setImageError] = useState(false);

  if (isPausedMember) {
    return (
      <section className="max-w-xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
        <div className="bg-white border border-[#E6E0D6] rounded-xl p-8 sm:p-10 space-y-5 text-center">
          <div className="w-11 h-11 rounded-full bg-[#FAF8F4] border border-[#E6E0D6] mx-auto flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#6B655E]" aria-hidden="true" />
          </div>
          <div className="space-y-2">
            <h1 className="font-editorial text-3xl font-medium text-[#1C1917]">
              Acceso pausado temporalmente
            </h1>
            <p className="text-sm text-[#57534E] leading-relaxed">
              Tu cuenta{userEmail ? ` (${userEmail})` : ''} está temporalmente pausada por el administrador del grupo. Comunícate con tu líder para reactivar el acceso a los devocionales.
            </p>
          </div>
          {onSignOut && (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center justify-center px-5 py-2.5 min-h-[44px] text-sm font-medium border border-[#D8D0C3] bg-[#FAF8F4] text-[#1C1917] rounded-lg hover:bg-[#EFEAE0] transition-colors"
            >
              Cambiar de cuenta
            </button>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="max-w-5xl mx-auto px-4 sm:px-6 py-12 lg:py-20">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        <div className="lg:col-span-7 space-y-6">
          <div className="space-y-3">
            <p className="text-xs font-medium text-[#6B655E]">
              Comunidad de lectura y estudio bíblico
            </p>
            <h1 className="font-editorial text-4xl sm:text-[2.75rem] font-medium tracking-tight text-[#1C1917] leading-[1.1]">
              Devocionales semanales para tu grupo de iglesia
            </h1>
            <p className="text-base text-[#57534E] leading-relaxed max-w-xl">
              Inicia sesión para leer los devocionales publicados por el administrador de tu grupo, responder las preguntas de comprensión y guardar tu avance personal de manera privada.
            </p>
          </div>

          <div className="bg-white border border-[#E6E0D6] rounded-xl p-6 sm:p-7 space-y-5 max-w-lg">
            <div className="space-y-3 text-sm text-[#44403C]">
              <div className="flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-[#234232] mt-1 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed">
                  <span className="font-medium text-[#1C1917]">Lectura enfocada:</span>{' '}
                  como miembro ves únicamente los devocionales publicados para tu grupo y tu propio progreso.
                </p>
              </div>
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#234232] mt-1 shrink-0" aria-hidden="true" />
                <p className="leading-relaxed">
                  <span className="font-medium text-[#1C1917]">Notas privadas:</span>{' '}
                  tus versículos destacados, notas personales y respuestas no son visibles para otros miembros.
                </p>
              </div>
            </div>

            <div className="pt-1">
              <button
                type="button"
                disabled={!authReady}
                onClick={onSignIn}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-6 py-3 min-h-[44px] text-sm font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60 transition-colors"
              >
                <LogIn className="w-4 h-4" aria-hidden="true" />
                <span>{authReady ? 'Iniciar sesión con Google' : 'Preparando acceso...'}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="relative rounded-xl overflow-hidden border border-[#E6E0D6] bg-[#EFEAE0] aspect-[4/3]">
            {!imageError ? (
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/hero_devotional_still_life_1796836719255.jpg`}
                alt="Biblia abierta sobre piedra cálida junto a una libreta y una rama de olivo bajo luz suave de mañana"
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#F4EFE6] to-[#E6DFD2] text-[#57534E]">
                <BookOpen className="w-8 h-8 mb-3 text-[#234232]" aria-hidden="true" />
                <p className="font-editorial text-lg text-[#1C1917]">Lectura semanal guiada</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
