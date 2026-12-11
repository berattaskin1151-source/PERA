import React from "react";
import {
  ArrowRight,
  Compass,
  Globe,
  RefreshCw,
  SlidersHorizontal,
  AlertCircle,
} from "lucide-react";
import type { RecommendationCard, UserProfile } from "../types/pera";

interface RecommendationsViewProps {
  greetingHeadline: string;
  cards: RecommendationCard[];
  isLoading: boolean;
  error: string | null;
  userProfile: UserProfile;
  compact?: boolean;
  onRefresh: () => void;
  onOpenProfile: () => void;
  onSelectPrompt: (prompt: string, useWeb: boolean) => void;
}

export const RecommendationsView: React.FC<RecommendationsViewProps> = ({
  greetingHeadline,
  cards,
  isLoading,
  error,
  userProfile,
  compact = false,
  onRefresh,
  onOpenProfile,
  onSelectPrompt,
}) => {
  const getAccentText = (accent: string) => {
    if (accent === "purple") return "text-[#7C3AED] dark:text-purple-400";
    if (accent === "pink") return "text-[#EC4899] dark:text-pink-400";
    return "text-[#0066FF] dark:text-blue-400";
  };

  if (compact) {
    return (
      <div className="flex h-full flex-col">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Compass className="h-4 w-4 text-[#EC4899]" />
            <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              Sizin İçin Öneriler
            </h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onOpenProfile}
              aria-label="Kişiselleştirme profilini düzenle"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              aria-label="Önerileri yenile"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0066FF] disabled:opacity-50 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
            {greetingHeadline ||
              `${userProfile.interests.slice(0, 2).join(" · ")} odaklı öneriler`}
          </p>

          {error && (
            <div className="rounded-xl bg-rose-50 p-3 text-xs text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          {isLoading && cards.length === 0 ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-28 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/70"
                />
              ))}
            </div>
          ) : (
            cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectPrompt(card.prompt, card.usesWeb)}
                className="group flex w-full flex-col rounded-2xl border border-slate-200/90 bg-white p-3.5 text-left transition-all hover:border-[#0066FF]/40 hover:shadow-sm dark:border-slate-800 dark:bg-[#0E1426] dark:hover:border-purple-500/40"
              >
                <div className="flex w-full items-center justify-between gap-2 text-[11px] font-semibold">
                  <span className={getAccentText(card.accent)}>
                    {card.category}
                  </span>
                  {card.usesWeb && (
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Globe className="h-3 w-3" />
                      <span>Web</span>
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-sm font-semibold leading-snug text-slate-900 group-hover:text-[#0066FF] dark:text-white dark:group-hover:text-blue-400">
                  {card.title}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                  {card.reason}
                </p>
              </button>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Sizin İçin Kişiselleştirilmiş Öneriler
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              {greetingHeadline ||
                "İlgi alanlarınıza ve son sohbet konularınıza göre Pera tarafından hazırlandı."}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{userProfile.role || "Kişisel Profil"}</span>
              <span aria-hidden="true">·</span>
              <span>{userProfile.interests.slice(0, 3).join(" / ")}</span>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-slate-700 dark:bg-[#0E1426] dark:text-slate-200"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>İlgi Alanlarını Düzenle</span>
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={isLoading}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#0052CC] disabled:opacity-50"
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              <span>Yenile</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {isLoading && cards.length === 0 ? (
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-40 animate-pulse rounded-2xl bg-slate-100 dark:bg-slate-800/70"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onSelectPrompt(card.prompt, card.usesWeb)}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 text-left transition-all hover:border-[#0066FF]/50 hover:shadow-md hover:shadow-[#0066FF]/5 dark:border-slate-800 dark:bg-[#0E1426] dark:hover:border-[#EC4899]/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className={getAccentText(card.accent)}>
                      {card.category}
                    </span>
                    <span className="text-slate-400">
                      {card.usesWeb ? "Canlı Web Araştırması" : "Akıllı Rehber"}
                    </span>
                  </div>
                  <h3 className="font-display mt-2 text-base font-bold leading-snug text-slate-900 group-hover:text-[#0066FF] dark:text-white dark:group-hover:text-blue-400">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                    {card.reason}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-xs font-semibold text-[#0066FF] dark:text-blue-400">
                  <span>Pera ile Başlat</span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
