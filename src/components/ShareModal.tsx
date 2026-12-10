import { useState } from 'react';
import { Check, Copy, Link2, Loader2, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { DevotionalPlan } from '../types/devotional';
import { formatPlanForShare } from '../utils/planLogic';

interface ShareModalProps {
  plan: DevotionalPlan;
  user: User | null;
  onClose: () => void;
  onPublishLink: (plan: DevotionalPlan) => Promise<string | null>;
  onSignIn: () => void;
}

export function ShareModal({
  plan,
  user,
  onClose,
  onPublishLink,
  onSignIn,
}: ShareModalProps) {
  const [publishing, setPublishing] = useState(false);
  const [shareUrl, setShareUrl] = useState<string | null>(
    plan.shareId ? `${window.location.origin}/?plan=${plan.shareId}` : null
  );
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGenerateLink = async () => {
    setPublishing(true);
    setErrorMsg(null);
    try {
      const shareId = await onPublishLink(plan);
      if (shareId) {
        setShareUrl(`${window.location.origin}/?plan=${shareId}`);
      }
    } catch {
      setErrorMsg('No se pudo publicar el enlace compartido en este momento.');
    } finally {
      setPublishing(false);
    }
  };

  const copyTextWithFallback = async (text: string): Promise<boolean> => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch {
      // fall back to execCommand below
    }
    try {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.focus();
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      return ok;
    } catch {
      return false;
    }
  };

  const handleCopyLink = async () => {
    if (!shareUrl) return;
    if (await copyTextWithFallback(shareUrl)) {
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    }
  };

  const handleCopyFullText = async () => {
    const text = formatPlanForShare(plan, shareUrl || undefined);
    if (await copyTextWithFallback(text)) {
      setCopiedText(true);
      setTimeout(() => setCopiedText(false), 2000);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      className="fixed inset-0 z-50 bg-[#1C1917]/40 backdrop-blur-[2px] flex items-center justify-center p-4"
    >
      <div className="bg-white border border-[#E6E0D6] rounded-xl max-w-lg w-full p-6 sm:p-8 space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2
              id="share-modal-title"
              className="font-editorial text-2xl font-medium text-[#1C1917]"
            >
              Compartir devocional
            </h2>
            <p className="text-xs text-[#6B655E]">
              {plan.title} · {plan.days.length} días
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana de compartir"
            className="p-2 text-[#6B655E] hover:text-[#1C1917] rounded-lg hover:bg-[#FAF8F4]"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Shareable Cloud Link Section */}
        <div className="bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg p-4 space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1C1917]">
            <Link2 className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
            <span>Enlace público de lectura</span>
          </div>

          {!user ? (
            <div className="space-y-3">
              <p className="text-xs text-[#57534E] leading-relaxed">
                Inicia sesión con Google para crear un enlace web público y sincronizar este plan para compartirlo con tu familia o grupo.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326]"
              >
                Iniciar sesión para crear enlace
              </button>
            </div>
          ) : shareUrl ? (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareUrl}
                  aria-label="Enlace para compartir"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-[#DCD5C9] rounded-lg text-[#1C1917]"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] whitespace-nowrap"
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Copiar</span>
                    </>
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={handleGenerateLink}
                disabled={publishing}
                className="text-xs text-[#234232] hover:underline"
              >
                {publishing ? 'Actualizando enlace...' : 'Actualizar contenido del enlace público'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGenerateLink}
              disabled={publishing}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#234232] text-white rounded-lg hover:bg-[#1A3326] disabled:opacity-60"
            >
              {publishing && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{publishing ? 'Publicando enlace...' : 'Generar enlace compartible'}</span>
            </button>
          )}

          {errorMsg && <p className="text-xs text-[#8C2D19]">{errorMsg}</p>}
        </div>

        {/* Copy Full Plan Text */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#1C1917]">
              Copiar texto completo (WhatsApp / Correo)
            </span>
            <button
              type="button"
              onClick={handleCopyFullText}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D8D0C3] rounded-lg hover:bg-[#FAF8F4]"
            >
              {copiedText ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#234232]" aria-hidden="true" />
                  <span>Texto copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copiar texto</span>
                </>
              )}
            </button>
          </div>
          <pre className="max-h-40 overflow-y-auto p-3.5 text-xs text-[#57534E] bg-[#FAF8F4] border border-[#E6E0D6] rounded-lg whitespace-pre-wrap font-sans leading-relaxed">
            {formatPlanForShare(plan, shareUrl || undefined)}
          </pre>
        </div>
      </div>
    </div>
  );
}
