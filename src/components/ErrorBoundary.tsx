import React from "react";

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Beklenmeyen bir hata oluştu.",
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh w-full items-center justify-center bg-[#F7F9FF] px-4 text-slate-900 dark:bg-[#070A14] dark:text-slate-100">
          <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-[#0E1426]">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Bir sorun oluştu
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              Uygulama geçici bir hata ile karşılaştı. Yeniden yükleyerek devam edebilirsin.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="pera-gradient-bg mt-5 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl px-5 py-2.5 text-sm font-semibold text-white transition-opacity hover:opacity-95"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
