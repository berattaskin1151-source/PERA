import React, { useState } from "react";
import { Download, Smartphone, X } from "lucide-react";
import { usePWAInstall } from "../hooks/usePWAInstall";

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  compact = false,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showAndroidGuide, setShowAndroidGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex min-h-[40px] items-center justify-center gap-2 whitespace-nowrap shrink-0 rounded-xl bg-[#0066FF] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0066FF]"
      >
        <Download className="h-4 w-4" />
        <span>{compact ? "Yükle" : "Android'e Yükle"}</span>
      </button>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setShowAndroidGuide(true)}
        className="inline-flex min-h-[40px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#0066FF]/40 hover:text-[#0066FF] dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-200 dark:hover:border-[#0066FF]/50"
      >
        <Smartphone className="h-3.5 w-3.5 text-[#0066FF]" />
        <span>{compact ? "Uygulama" : "Uygulama Olarak Kur"}</span>
      </button>

      {showAndroidGuide && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-guide-title"
        >
          <div className="w-full max-w-md rounded-t-3xl border border-slate-200 bg-white p-6 shadow-xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#0E1426]">
            <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3
                  id="pwa-guide-title"
                  className="font-display text-lg font-bold text-slate-900 dark:text-white"
                >
                  {isIOS
                    ? "Pera'yı Ana Ekrana Ekle"
                    : "Pera'yı Android Uygulaması Gibi Kur"}
                </h3>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Tam ekran, hızlı erişim ve çevrimdışı önbellek ile kullanın.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAndroidGuide(false)}
                aria-label="Kapat"
                className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                <li>1. Safari alt çubuğundaki <strong>Paylaş</strong> simgesine dokunun.</li>
                <li>2. Aşağı kaydırıp <strong>Ana Ekrana Ekle</strong> seçeneğini seçin.</li>
                <li>3. Sağ üstten <strong>Ekle</strong> diyerek tamamlayın.</li>
              </ol>
            ) : (
              <ol className="mt-4 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                <li>1. Android Chrome menüsünü (<strong>⋮</strong>) açın.</li>
                <li>2. <strong>Uygulamayı yükle</strong> veya <strong>Ana ekrana ekle</strong> seçeneğine dokunun.</li>
                <li>3. Pera artık telefonunuzda bağımsız bir uygulama simgesiyle açılır.</li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowAndroidGuide(false)}
              className="mt-6 flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#0066FF] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0052CC]"
            >
              Anladım
            </button>
          </div>
        </div>
      )}
    </>
  );
};
