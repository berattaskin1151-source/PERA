import React, { useState } from "react";
import { AlertCircle, Loader2, Lock, Moon, Sun } from "lucide-react";

interface AuthGateProps {
  authReady: boolean;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  onSignInWithGoogle: () => Promise<void>;
}

export const AuthGate: React.FC<AuthGateProps> = ({
  authReady,
  theme,
  onToggleTheme,
  onSignInWithGoogle,
}) => {
  const [logoFailed, setLogoFailed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    if (isSubmitting) return;
    setErrorMessage(null);
    setIsSubmitting(true);
    try {
      await onSignInWithGoogle();
    } catch (err) {
      const code =
        typeof err === "object" && err !== null && "code" in err
          ? String((err as { code?: unknown }).code)
          : "";

      if (code === "auth/popup-closed-by-user") {
        setErrorMessage("Oturum açma penceresi kapatıldı. Tekrar deneyebilirsin.");
      } else if (code === "auth/popup-blocked") {
        setErrorMessage(
          "Tarayıcı açılır pencereyi engelledi. İzin verip yeniden dene."
        );
      } else if (code === "auth/network-request-failed") {
        setErrorMessage("İnternet bağlantısı kurulamadı. Bağlantını kontrol et.");
      } else if (code !== "auth/cancelled-popup-request") {
        setErrorMessage("Oturum açılamadı. Lütfen tekrar dene.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-dvh w-full flex-col items-center justify-center bg-[#F7F9FF] px-4 text-slate-900 dark:bg-[#070A14] dark:text-slate-100">
        <div className="flex flex-col items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm dark:border-slate-800 dark:bg-[#0E1426]">
            {!logoFailed ? (
              <img
                src="/pera-logo.png"
                alt="Pera"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="pera-gradient-text font-display text-2xl font-extrabold">
                P
              </span>
            )}
          </div>
          <Loader2 className="h-5 w-5 animate-spin text-[#0066FF]" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh w-full flex-col bg-[#F7F9FF] text-slate-900 dark:bg-[#070A14] dark:text-slate-100">
      <header className="pt-safe flex min-h-[56px] shrink-0 items-center justify-end px-4 py-2">
        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Tema değiştir"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-600 transition-colors hover:bg-slate-200/60 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          {theme === "light" ? (
            <Moon className="h-5 w-5" />
          ) : (
            <Sun className="h-5 w-5" />
          )}
        </button>
      </header>

      <main className="pb-safe flex flex-1 items-center justify-center px-4 py-8 sm:px-6">
        <div className="w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 text-center shadow-sm sm:p-9 dark:border-slate-800 dark:bg-[#0E1426]">
          <div className="mx-auto flex h-18 w-18 items-center justify-center overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFF] shadow-xs dark:border-slate-800 dark:bg-[#070A14]">
            {!logoFailed ? (
              <img
                src="/pera-logo.png"
                alt="Pera"
                referrerPolicy="no-referrer"
                onError={() => setLogoFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <span className="pera-gradient-text font-display text-3xl font-extrabold">
                P
              </span>
            )}
          </div>

          <h1 className="font-display mt-6 text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white">
            Pera&apos;ya Hoş Geldin
          </h1>

          <p className="mt-2.5 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Sohbetlerine, kişisel ayarlarına ve sesli asistanına erişmek için
            Google hesabınla oturum aç.
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-rose-200/80 bg-rose-50 px-3.5 py-2.5 text-left text-xs font-medium text-rose-700 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={isSubmitting}
            className="mt-6 flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-900 shadow-xs transition-all hover:border-[#0066FF]/50 hover:bg-slate-50 active:scale-[0.99] disabled:opacity-60 dark:border-slate-700 dark:bg-[#0B1020] dark:text-white dark:hover:border-blue-500/50 dark:hover:bg-slate-900"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin text-[#0066FF]" />
                <span>Oturum açılıyor...</span>
              </>
            ) : (
              <>
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5 shrink-0"
                  aria-hidden="true"
                >
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                  />
                </svg>
                <span className="whitespace-nowrap">Google ile Oturum Aç</span>
              </>
            )}
          </button>

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
            <Lock className="h-3.5 w-3.5 shrink-0 text-[#0066FF]" />
            <span>Kişisel verilerin yalnızca hesabına özeldir</span>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500">
            <span>Bulut Senkronizasyonu</span>
            <span aria-hidden="true">·</span>
            <span>Sesli Sohbet</span>
            <span aria-hidden="true">·</span>
            <span>Web Erişimi</span>
          </div>
        </div>
      </main>
    </div>
  );
};
