import React, { useState } from "react";
import { Check, Plus, SlidersHorizontal, X } from "lucide-react";
import type { PeraVoice, UserProfile } from "../types/pera";

const PRESET_INTERESTS = [
  "Tarih, Fetihler & Savaşlar",
  "Diller & Çeviri",
  "Devletler & Özel Günler",
  "Miğferler (Helmet) & Zırhlar",
  "Yapay Zeka & Teknoloji",
  "Yazılım Geliştirme",
  "Mobil & Android",
  "Finans & Piyasalar",
  "Bilim & Araştırma",
  "Tasarım & UX",
];

const TONE_OPTIONS = [
  "Samimi (Kanka) ve Güçlü",
  "Net ve doğrudan",
  "Detaylı ve öğretici",
  "Teknik ve analitik",
];

const VOICE_OPTIONS: Array<{ id: PeraVoice; label: string }> = [
  { id: "Zephyr", label: "Zephyr · Zarif Genç Kadın Sesi (19-20)" },
  { id: "Kore", label: "Kore · Doğal Kadın Sesi" },
  { id: "Puck", label: "Puck · Enerjik" },
  { id: "Charon", label: "Charon · Derin" },
  { id: "Fenrir", label: "Fenrir · Güçlü" },
];

const SPEED_OPTIONS = [0.85, 1.0, 1.15, 1.3];

interface PersonalizationSheetProps {
  isOpen: boolean;
  profile: UserProfile;
  onClose: () => void;
  onSave: (updated: UserProfile) => void;
}

export const PersonalizationSheet: React.FC<PersonalizationSheetProps> = ({
  isOpen,
  profile,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState(profile.name);
  const [role, setRole] = useState(profile.role);
  const [interests, setInterests] = useState<string[]>(profile.interests);
  const [tone, setTone] = useState(profile.tone);
  const [voiceName, setVoiceName] = useState<PeraVoice>(
    profile.voiceName || "Zephyr"
  );
  const [speechSpeed, setSpeechSpeed] = useState<number>(
    profile.speechSpeed || 1.0
  );
  const [customInterest, setCustomInterest] = useState("");

  if (!isOpen) return null;

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const addCustomInterest = () => {
    const trimmed = customInterest.trim();
    if (!trimmed) return;
    if (!interests.includes(trimmed)) {
      setInterests((prev) => [...prev, trimmed]);
    }
    setCustomInterest("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim(),
      role: role.trim(),
      interests: interests.length > 0 ? interests : ["Yapay Zeka & Teknoloji"],
      tone,
      voiceName,
      speechSpeed,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-sheet-title"
    >
      <div className="pb-safe max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-y-contain rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#0E1426]">
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-slate-200 sm:hidden dark:bg-slate-700" />
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] dark:bg-[#7C3AED]/20 dark:text-purple-300">
              <SlidersHorizontal className="h-5 w-5" />
            </div>
            <div>
              <h2
                id="profile-sheet-title"
                className="font-display text-lg font-bold text-slate-900 dark:text-white"
              >
                Kişiselleştirme Profili
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Pera yanıtlarını ve önerilerini size göre uyarlar.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="pera-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Adınız (İsteğe bağlı)
              </label>
              <input
                id="pera-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Örn. Berat"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#0066FF] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-[#0066FF]"
              />
            </div>

            <div>
              <label
                htmlFor="pera-role"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                Odak / Rolünüz
              </label>
              <input
                id="pera-role"
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Örn. Mobil Geliştirici, Öğrenci"
                className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none transition-colors focus:border-[#0066FF] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white dark:focus:border-[#0066FF]"
              />
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              İlgi Alanlarınız
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {Array.from(new Set([...PRESET_INTERESTS, ...interests])).map(
                (item) => {
                  const active = interests.includes(item);
                  return (
                    <button
                      key={item}
                      type="button"
                      onClick={() => toggleInterest(item)}
                      className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#7C3AED] bg-[#7C3AED]/10 text-[#6D28D9] dark:border-purple-400 dark:bg-purple-500/20 dark:text-purple-200"
                          : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {active && <Check className="h-3.5 w-3.5" />}
                      <span>{item}</span>
                    </button>
                  );
                }
              )}
            </div>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={customInterest}
                onChange={(e) => setCustomInterest(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    addCustomInterest();
                  }
                }}
                placeholder="Özel ilgi alanı ekle..."
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[#0066FF] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={addCustomInterest}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                <Plus className="h-4 w-4" />
                <span>Ekle</span>
              </button>
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Yanıt Üslubu
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {TONE_OPTIONS.map((opt) => {
                const selected = tone === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setTone(opt)}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-left text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#0066FF] bg-[#0066FF]/10 text-[#0052CC] dark:border-blue-400 dark:bg-blue-500/20 dark:text-blue-200"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Pera Ses Tonu
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {VOICE_OPTIONS.map((v) => {
                const selected = voiceName === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setVoiceName(v.id)}
                    className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                      selected
                        ? "border-[#EC4899] bg-[#EC4899]/10 text-[#BE185D] dark:border-pink-400 dark:bg-pink-500/20 dark:text-pink-200"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {v.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Konuşma Hızı
            </span>
            <div className="mt-2 flex flex-wrap gap-2">
              {SPEED_OPTIONS.map((spd) => {
                const selected = speechSpeed === spd;
                return (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSpeechSpeed(spd)}
                    className={`tabular-nums min-h-[40px] rounded-xl border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      selected
                        ? "border-[#0066FF] bg-[#0066FF] text-white"
                        : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                    }`}
                  >
                    {spd.toFixed(2).replace(/\.00$/, ".0")}x
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
            >
              Vazgeç
            </button>
            <button
              type="submit"
              className="pera-gradient-bg min-h-[44px] flex-1 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
            >
              Tercihleri Kaydet
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
