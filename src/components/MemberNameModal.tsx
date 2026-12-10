import { useState, type FormEvent } from 'react';
import { UserRound } from 'lucide-react';

interface MemberNameModalProps {
  isSaving: boolean;
  onSubmit: (firstName: string, lastName: string) => Promise<void>;
}

export function MemberNameModal({ isSaving, onSubmit }: MemberNameModalProps) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const first = firstName.trim();
    const last = lastName.trim();
    if (!first || !last) {
      setError('Escribe tu nombre y tus apellidos para continuar.');
      return;
    }
    if (`${first} ${last}`.length > 80) {
      setError('El nombre completo debe tener máximo 80 caracteres.');
      return;
    }

    setError(null);
    try {
      await onSubmit(first, last);
    } catch {
      setError('No pudimos guardar tu nombre. Revisa tu conexión e inténtalo de nuevo.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="member-name-title"
      aria-describedby="member-name-description"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="w-full max-w-md space-y-5 rounded-2xl border border-[#E6E0D6] bg-white p-6 shadow-2xl sm:p-8"
      >
        <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE7DF] bg-[#F1F5F2] text-[#234232]">
          <UserRound className="h-5 w-5" aria-hidden="true" />
        </div>

        <div className="space-y-2">
          <h1 id="member-name-title" className="font-editorial text-2xl font-medium text-[#1C1917]">
            ¿Cómo te llamas?
          </h1>
          <p id="member-name-description" className="text-sm leading-relaxed text-[#57534E]">
            Registra tu nombre para que el administrador pueda reconocerte en la lista de miembros.
          </p>
        </div>

        <div className="space-y-4">
          <label className="block space-y-1.5 text-sm font-medium text-[#1C1917]">
            <span>Nombre(s)</span>
            <input
              autoFocus
              required
              maxLength={50}
              autoComplete="given-name"
              autoCapitalize="words"
              value={firstName}
              onChange={(event) => setFirstName(event.target.value)}
              className="w-full rounded-lg border border-[#D8D0C3] bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#234232] focus:ring-2 focus:ring-[#234232]/15"
            />
          </label>

          <label className="block space-y-1.5 text-sm font-medium text-[#1C1917]">
            <span>Apellidos</span>
            <input
              required
              maxLength={50}
              autoComplete="family-name"
              autoCapitalize="words"
              value={lastName}
              onChange={(event) => setLastName(event.target.value)}
              className="w-full rounded-lg border border-[#D8D0C3] bg-white px-3.5 py-3 text-sm outline-none transition focus:border-[#234232] focus:ring-2 focus:ring-[#234232]/15"
            />
          </label>
        </div>

        {error && (
          <p role="alert" className="text-sm text-[#8C2D19]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isSaving}
          className="w-full rounded-lg bg-[#234232] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#1A3326] disabled:cursor-wait disabled:opacity-60"
        >
          {isSaving ? 'Guardando…' : 'Guardar y continuar'}
        </button>
      </form>
    </div>
  );
}
