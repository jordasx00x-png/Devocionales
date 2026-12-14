import { useEffect, useState } from 'react';
import { CheckCircle2, Download, Smartphone } from 'lucide-react';

interface DeferredInstallPrompt extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

export function InstallAppCard() {
  const [installPrompt, setInstallPrompt] = useState<DeferredInstallPrompt | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const standaloneNavigator = navigator as Navigator & { standalone?: boolean };
    const displayMode = window.matchMedia('(display-mode: standalone)');
    setIsInstalled(displayMode.matches || standaloneNavigator.standalone === true);

    const handleBeforeInstallPrompt: EventListener = (event) => {
      event.preventDefault();
      setInstallPrompt(event as DeferredInstallPrompt);
    };
    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const installApp = async () => {
    if (!installPrompt) return;
    const prompt = installPrompt;
    try {
      await prompt.prompt();
      const result = await prompt.userChoice;
      if (result.outcome === 'accepted') setIsInstalled(true);
    } catch (error) {
      console.warn('El navegador no permitió iniciar la instalación:', error);
    } finally {
      setInstallPrompt(null);
    }
  };

  return (
    <section className="bg-white border border-[#E6E0D6] rounded-xl p-5 sm:p-6 space-y-4">
      <div className="flex items-start gap-3">
        <div className="p-2 rounded-lg bg-[#ECF2ED] text-[#234232]">
          {isInstalled ? (
            <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Smartphone className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <div>
          <h2 className="font-editorial text-2xl font-medium text-[#1C1917]">
            {isInstalled ? 'Fuego Nuevo está instalada' : 'Instala Fuego Nuevo en tu teléfono'}
          </h2>
          <p className="mt-1 text-sm text-[#57534E]">
            {isInstalled
              ? 'Puedes abrirla desde la pantalla de inicio como cualquier otra aplicación.'
              : 'No necesitas una cuenta de desarrollador. La app conservará tu cuenta y tus datos de Firebase.'}
          </p>
        </div>
      </div>

      {!isInstalled && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917]">iPhone o iPad</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Abre esta página en Safari, toca Compartir y selecciona “Añadir a pantalla de inicio”.
            </p>
          </div>
          <div className="rounded-lg border border-[#EAE5DC] bg-[#FAF8F4] p-4 space-y-1.5">
            <h3 className="text-sm font-semibold text-[#1C1917]">Android</h3>
            <p className="text-xs text-[#57534E] leading-relaxed">
              Abre esta página en Chrome y elige “Instalar aplicación” o “Añadir a pantalla de inicio” en el menú.
            </p>
          </div>
        </div>
      )}

      {installPrompt && !isInstalled && (
        <button
          type="button"
          onClick={() => void installApp()}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 min-h-[44px] bg-[#234232] text-white rounded-lg text-sm font-medium hover:bg-[#1A3326] transition-colors"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          Instalar en este dispositivo
        </button>
      )}
    </section>
  );
}
