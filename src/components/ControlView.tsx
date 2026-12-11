import React, { useEffect, useState } from "react";
import {
  Bell,
  Check,
  ExternalLink,
  Globe,
  Mic,
  Plus,
  Share2,
  Shield,
  SlidersHorizontal,
  Trash2,
  Volume2,
} from "lucide-react";
import { PWAInstallButton } from "./PWAInstallButton";
import type { PeraVoice, ReminderItem, UserProfile } from "../types/pera";

interface ControlViewProps {
  userProfile: UserProfile;
  webSearch: boolean;
  memoryEnabled: boolean;
  reminders: ReminderItem[];
  onToggleWebSearch: () => void;
  onToggleMemory: () => void;
  onUpdateVoiceSettings: (voiceName: PeraVoice, speechSpeed: number) => void;
  onTestVoice: (voiceName: PeraVoice, speechSpeed: number) => void;
  onAddReminder: (title: string, dueAt: number) => void;
  onToggleReminder: (id: string) => void;
  onDeleteReminder: (id: string) => void;
  onOpenProfile: () => void;
}

const VOICE_LIST: Array<{ id: PeraVoice; label: string }> = [
  { id: "Kore", label: "Kore · Doğal Kadın Sesi" },
  { id: "Zephyr", label: "Zephyr · Akıcı Kadın Sesi" },
  { id: "Puck", label: "Puck · Enerjik Ton" },
  { id: "Charon", label: "Charon · Derin Ton" },
  { id: "Fenrir", label: "Fenrir · Güçlü Ton" },
];

const SPEED_LIST = [0.85, 1.0, 1.15, 1.3];

export const ControlView: React.FC<ControlViewProps> = ({
  userProfile,
  webSearch,
  memoryEnabled,
  reminders,
  onToggleWebSearch,
  onToggleMemory,
  onUpdateVoiceSettings,
  onTestVoice,
  onAddReminder,
  onToggleReminder,
  onDeleteReminder,
  onOpenProfile,
}) => {
  const [micPermission, setMicPermission] = useState<string>("bilinmiyor");
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof Notification !== "undefined" ? Notification.permission : "unsupported"
  );
  const [reminderTitle, setReminderTitle] = useState("");
  const [reminderDateTime, setReminderDateTime] = useState(() => {
    const d = new Date(Date.now() + 30 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  });
  const [pendingAction, setPendingAction] = useState<{
    label: string;
    href: string;
    description: string;
  } | null>(null);
  const [shareStatus, setShareStatus] = useState<string | null>(null);

  useEffect(() => {
    if (navigator.permissions?.query) {
      navigator.permissions
        .query({ name: "microphone" as PermissionName })
        .then((res) => setMicPermission(res.state))
        .catch(() => setMicPermission("prompt"));
    }
  }, []);

  const requestMicPermission = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
      setMicPermission("granted");
    } catch {
      setMicPermission("denied");
    }
  };

  const requestNotifPermission = async () => {
    if (typeof Notification === "undefined") {
      setNotifPermission("unsupported");
      return;
    }
    const res = await Notification.requestPermission();
    setNotifPermission(res);
  };

  const handleAddReminder = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = reminderTitle.trim();
    if (!trimmed) return;
    const dueMs = new Date(reminderDateTime).getTime();
    onAddReminder(trimmed, Number.isFinite(dueMs) ? dueMs : Date.now() + 1800000);
    setReminderTitle("");
  };

  const handleQuickShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Pera AI",
          text: "Pera AI — Web erişimli, görsel ve dosya analizi yapabilen akıllı asistan.",
          url: window.location.origin,
        });
        setShareStatus("Paylaşım penceresi açıldı.");
      } catch {
        setShareStatus(null);
      }
    } else {
      await navigator.clipboard.writeText(window.location.origin);
      setShareStatus("Uygulama bağlantısı panoya kopyalandı.");
      setTimeout(() => setShareStatus(null), 2500);
    }
  };

  const activeVoice = userProfile.voiceName || "Kore";
  const activeSpeed = userProfile.speechSpeed || 1.0;

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              PERA Control &amp; Güvenlik Merkezi
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              İzin tabanlı Android cihaz entegrasyonu, hatırlatıcılar, ses hızı ve
              gizlilik ayarlarını buradan yönetin.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-700 dark:bg-[#0E1426] dark:text-slate-200"
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Profili Düzenle</span>
            </button>
            <PWAInstallButton />
          </div>
        </div>

        {/* Permissions Grid */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#0066FF]" />
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              PERA Security — İzin Yönetimi
            </h2>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3.5 dark:border-slate-800 dark:bg-[#0B1020]">
              <div className="flex items-center gap-3">
                <Mic className="h-5 w-5 text-[#7C3AED]" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Mikrofon İzni (Voice)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Durum:{" "}
                    {micPermission === "granted"
                      ? "İzin Verildi"
                      : micPermission === "denied"
                      ? "Reddedildi"
                      : "Onay Bekliyor"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={requestMicPermission}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-[#7C3AED] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {micPermission === "granted" ? "Aktif" : "İzin Ver"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3.5 dark:border-slate-800 dark:bg-[#0B1020]">
              <div className="flex items-center gap-3">
                <Bell className="h-5 w-5 text-[#EC4899]" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Bildirim İzni (Control)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Durum:{" "}
                    {notifPermission === "granted"
                      ? "İzin Verildi"
                      : notifPermission === "denied"
                      ? "Reddedildi"
                      : "Onay Bekliyor"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={requestNotifPermission}
                className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-800 hover:border-[#EC4899] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                {notifPermission === "granted" ? "Aktif" : "İzin Ver"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3.5 dark:border-slate-800 dark:bg-[#0B1020]">
              <div className="flex items-center gap-3">
                <Globe className="h-5 w-5 text-[#0066FF]" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    İnternet Erişimi (Web)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {webSearch ? "Güncel web araştırması etkin" : "Kapalı"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleWebSearch}
                className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                  webSearch
                    ? "bg-[#0066FF] text-white"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                {webSearch ? "Açık" : "Aç"}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-[#F8FAFF] p-3.5 dark:border-slate-800 dark:bg-[#0B1020]">
              <div className="flex items-center gap-3">
                <Check className="h-5 w-5 text-[#7C3AED]" />
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    Kalıcı Hafıza (Memory)
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {memoryEnabled ? "Tercih ve projeler hatırlanıyor" : "Duraklatıldı"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onToggleMemory}
                className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold ${
                  memoryEnabled
                    ? "bg-[#7C3AED] text-white"
                    : "border border-slate-200 bg-white text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                }`}
              >
                {memoryEnabled ? "Açık" : "Aç"}
              </button>
            </div>
          </div>
        </section>

        {/* PERA VOICE Controls */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Volume2 className="h-4 w-4 text-[#EC4899]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                PERA Voice — Ses &amp; Konuşma Hızı
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onTestVoice(activeVoice, activeSpeed)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#EC4899]/40 bg-[#EC4899]/10 px-3.5 text-xs font-semibold text-[#BE185D] hover:bg-[#EC4899]/20 dark:text-pink-300"
            >
              <Volume2 className="h-3.5 w-3.5" />
              <span>Seçili Sesi Test Et</span>
            </button>
          </div>

          <div className="mt-4 space-y-4">
            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Ses Profili
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {VOICE_LIST.map((v) => {
                  const selected = activeVoice === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => onUpdateVoiceSettings(v.id, activeSpeed)}
                      className={`min-h-[40px] rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? "border-[#EC4899] bg-[#EC4899]/10 text-[#BE185D] dark:border-pink-400 dark:bg-pink-500/20 dark:text-pink-200"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {v.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                Konuşma Hızı
              </span>
              <div className="mt-2 flex flex-wrap gap-2">
                {SPEED_LIST.map((spd) => {
                  const selected = activeSpeed === spd;
                  return (
                    <button
                      key={spd}
                      type="button"
                      onClick={() => onUpdateVoiceSettings(activeVoice, spd)}
                      className={`tabular-nums min-h-[40px] rounded-xl border px-4 py-1.5 text-xs font-semibold transition-colors ${
                        selected
                          ? "border-[#0066FF] bg-[#0066FF] text-white"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:border-slate-300 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      {spd.toFixed(2).replace(/\.00$/, ".0")}x
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* Reminders & Android Device Actions */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7 dark:border-slate-800 dark:bg-[#0E1426]">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#0066FF]" />
              <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                Hatırlatıcılar
              </h2>
            </div>

            <form onSubmit={handleAddReminder} className="mt-4 space-y-3">
              <input
                type="text"
                value={reminderTitle}
                onChange={(e) => setReminderTitle(e.target.value)}
                placeholder="Hatırlatıcı başlığı (örn. Müşteri sunumunu gözden geçir)"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[#0066FF] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              />
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  type="datetime-local"
                  value={reminderDateTime}
                  onChange={(e) => setReminderDateTime(e.target.value)}
                  className="tabular-nums min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900 outline-none focus:border-[#0066FF] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={!reminderTitle.trim()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#0066FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0052CC] disabled:opacity-45"
                >
                  <Plus className="h-4 w-4" />
                  <span>Hatırlatıcı Kur</span>
                </button>
              </div>
            </form>

            {reminders.length === 0 ? (
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                Henüz aktif hatırlatıcınız yok.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {reminders.map((rem) => (
                  <div
                    key={rem.id}
                    className="flex min-h-[52px] items-center justify-between gap-3 py-2"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleReminder(rem.id)}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                          rem.completed
                            ? "border-[#0066FF] bg-[#0066FF] text-white"
                            : "border-slate-300 dark:border-slate-600"
                        }`}
                      >
                        {rem.completed && <Check className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <p
                          className={`truncate text-sm font-medium ${
                            rem.completed
                              ? "text-slate-400 line-through"
                              : "text-slate-900 dark:text-white"
                          }`}
                        >
                          {rem.title}
                        </p>
                        <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                          {new Date(rem.dueAt).toLocaleString("tr-TR", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReminder(rem.id)}
                      aria-label="Hatırlatıcıyı sil"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-5 dark:border-slate-800 dark:bg-[#0E1426]">
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Onaylı Android &amp; Cihaz Kısayolları
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Hassas cihaz veya harici uygulama aksiyonları yalnızca açık onayınızla
              başlatılır.
            </p>

            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                onClick={handleQuickShare}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-[#0066FF] dark:border-slate-800 dark:bg-[#0B1020] dark:text-slate-200"
              >
                <span>Android Sistem Paylaşım Menüsü</span>
                <Share2 className="h-4 w-4 text-[#0066FF]" />
              </button>

              {[
                {
                  label: "Google Haritalar Uygulamasını Aç",
                  href: "https://maps.google.com",
                  description:
                    "Haritalar uygulamasını veya web sayfasını açmak için onay verin.",
                },
                {
                  label: "Takvim Etkinliği Oluştur",
                  href: "https://calendar.google.com/calendar/u/0/r/eventedit",
                  description:
                    "Takvim üzerinde yeni etkinlik oluşturma ekranına yönlendirileceksiniz.",
                },
              ].map((shortcut) => (
                <button
                  key={shortcut.label}
                  type="button"
                  onClick={() => setPendingAction(shortcut)}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-[#F8FAFF] px-3.5 py-2.5 text-left text-xs font-semibold text-slate-800 hover:border-[#7C3AED] dark:border-slate-800 dark:bg-[#0B1020] dark:text-slate-200"
                >
                  <span>{shortcut.label}</span>
                  <ExternalLink className="h-4 w-4 text-[#7C3AED]" />
                </button>
              ))}
            </div>

            {shareStatus && (
              <p className="mt-3 text-xs font-medium text-[#0066FF]">
                {shareStatus}
              </p>
            )}
          </section>
        </div>
      </div>

      {/* Explicit Confirmation Modal before external app/link action */}
      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50 backdrop-blur-sm sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-2xl dark:border-slate-800 dark:bg-[#0E1426]">
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
              İşlem Onayı Gerekli
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {pendingAction.description}
            </p>
            <div className="mt-5 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
              >
                İptal
              </button>
              <a
                href={pendingAction.href}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setPendingAction(null)}
                className="pera-gradient-bg flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-xl px-4 text-xs font-semibold text-white"
              >
                <span>Onayla ve Aç</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
