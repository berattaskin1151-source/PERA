import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  Check,
  FolderInput,
  Lock,
  LogOut,
  MessageSquare,
  Moon,
  Pencil,
  Pin,
  Plus,
  SlidersHorizontal,
  Sun,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import type { ChatSession, UserProfile } from "../types/pera";
import { PWAInstallButton } from "./PWAInstallButton";

interface HistoryDrawerProps {
  isOpen: boolean;
  sessions: ChatSession[];
  activeSessionId: string;
  theme: "light" | "dark";
  userProfile: UserProfile;
  accountUser?: {
    displayName: string | null;
    email: string | null;
    photoURL: string | null;
  } | null;
  onClose: () => void;
  onToggleTheme: () => void;
  onNewChat: () => void;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
  onRenameSession: (id: string, newTitle: string) => void;
  onTogglePinSession: (id: string) => void;
  onToggleArchiveSession: (id: string) => void;
  onToggleLockSession: (id: string) => void;
  onMoveToProject: (id: string, projectName: string) => void;
  onOpenProfile: () => void;
  onSignOut?: () => void;
}

const DEFAULT_PROJECT_PRESETS = [
  "Yazılım & Kodlama",
  "Robotik & Elektronik",
  "Siber Güvenlik",
  "Araştırma & Notlar",
];

export const HistoryDrawer: React.FC<HistoryDrawerProps> = ({
  isOpen,
  sessions,
  activeSessionId,
  theme,
  userProfile,
  accountUser,
  onClose,
  onToggleTheme,
  onNewChat,
  onSelectSession,
  onDeleteSession,
  onRenameSession,
  onTogglePinSession,
  onToggleArchiveSession,
  onToggleLockSession,
  onMoveToProject,
  onOpenProfile,
  onSignOut,
}) => {
  const [filterTab, setFilterTab] = useState<"active" | "projects" | "archived">(
    "active"
  );
  const [menuSessionId, setMenuSessionId] = useState<string | null>(null);
  const [subMode, setSubMode] = useState<"actions" | "rename" | "project">(
    "actions"
  );
  const [renameDraft, setRenameDraft] = useState("");
  const [projectDraft, setProjectDraft] = useState("");
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  const pressTimerRef = useRef<number | null>(null);
  const pressStartPosRef = useRef<{ x: number; y: number } | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);

  useEffect(() => {
    if (!isOpen) {
      setMenuSessionId(null);
      setSubMode("actions");
      setLockNotice(null);
    }
  }, [isOpen]);

  const clearPressTimer = () => {
    if (pressTimerRef.current !== null) {
      window.clearTimeout(pressTimerRef.current);
      pressTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => clearPressTimer();
  }, []);

  const menuSession = useMemo(
    () => sessions.find((s) => s.id === menuSessionId) ?? null,
    [sessions, menuSessionId]
  );

  const sortedSessions = useMemo(() => {
    const filtered = sessions.filter((s) => {
      if (filterTab === "archived") return Boolean(s.archived);
      if (filterTab === "projects") return !s.archived && Boolean(s.projectName);
      return !s.archived;
    });

    return [...filtered].sort((a, b) => {
      const pinDiff = Number(Boolean(b.pinned)) - Number(Boolean(a.pinned));
      if (pinDiff !== 0) return pinDiff;
      return b.updatedAt - a.updatedAt;
    });
  }, [sessions, filterTab]);

  if (!isOpen) return null;

  const openActionMenu = (session: ChatSession) => {
    setMenuSessionId(session.id);
    setSubMode("actions");
    setRenameDraft(session.title);
    setProjectDraft(session.projectName ?? "");
    setLockNotice(null);
  };

  const handlePointerDown = (
    session: ChatSession,
    e: React.PointerEvent<HTMLDivElement>
  ) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    clearPressTimer();
    longPressTriggeredRef.current = false;
    pressStartPosRef.current = { x: e.clientX, y: e.clientY };

    pressTimerRef.current = window.setTimeout(() => {
      longPressTriggeredRef.current = true;
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        try {
          navigator.vibrate(15);
        } catch {
          // Ignore vibration restriction
        }
      }
      openActionMenu(session);
    }, 400);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pressStartPosRef.current) return;
    const dx = Math.abs(e.clientX - pressStartPosRef.current.x);
    const dy = Math.abs(e.clientY - pressStartPosRef.current.y);
    if (dx > 8 || dy > 8) {
      clearPressTimer();
    }
  };

  const handlePointerEnd = () => {
    clearPressTimer();
    pressStartPosRef.current = null;
  };

  const handleCardClick = (session: ChatSession) => {
    if (longPressTriggeredRef.current) {
      longPressTriggeredRef.current = false;
      return;
    }
    onSelectSession(session.id);
  };

  const archivedCount = sessions.filter((s) => Boolean(s.archived)).length;
  const projectsCount = sessions.filter(
    (s) => !s.archived && Boolean(s.projectName)
  ).length;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sohbet Geçmişi"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="pt-safe relative z-10 flex h-full w-80 max-w-[88vw] flex-col border-l border-slate-200/80 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0B0F1D]">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200/80 px-4 py-3.5 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#0066FF]" />
            <span className="font-display text-base font-bold text-slate-900 dark:text-white">
              Sohbet Geçmişi
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Tema değiştir"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
            >
              {theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Sohbet geçmişini kapat"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="space-y-2.5 p-3">
          <button
            type="button"
            onClick={onNewChat}
            className="pera-gradient-bg flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
          >
            <Plus className="h-4 w-4" />
            <span>Yeni Sohbet</span>
          </button>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setFilterTab("active")}
              className={`min-h-[32px] rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                filterTab === "active"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Sohbetler
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("projects")}
              className={`min-h-[32px] rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                filterTab === "projects"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Projeler {projectsCount > 0 ? `(${projectsCount})` : ""}
            </button>
            <button
              type="button"
              onClick={() => setFilterTab("archived")}
              className={`min-h-[32px] rounded-lg px-2 text-[11px] font-semibold transition-colors ${
                filterTab === "archived"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
              }`}
            >
              Arşiv {archivedCount > 0 ? `(${archivedCount})` : ""}
            </button>
          </div>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto overscroll-y-contain px-3 pb-3">
          {sortedSessions.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-slate-400 dark:text-slate-500">
              {filterTab === "archived"
                ? "Henüz arşivlenmiş sohbet yok."
                : filterTab === "projects"
                ? "Henüz projeye aktarılmış sohbet yok."
                : "Henüz sohbet yok."}
            </div>
          ) : (
            sortedSessions.map((session) => {
              const selected = session.id === activeSessionId;
              return (
                <div
                  key={session.id}
                  onPointerDown={(e) => handlePointerDown(session, e)}
                  onPointerMove={handlePointerMove}
                  onPointerUp={handlePointerEnd}
                  onPointerCancel={handlePointerEnd}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    longPressTriggeredRef.current = true;
                    openActionMenu(session);
                  }}
                  onClick={() => handleCardClick(session)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      onSelectSession(session.id);
                    }
                  }}
                  className={`group flex min-h-[52px] cursor-pointer select-none [-webkit-touch-callout:none] items-center justify-between gap-2 rounded-xl px-3 py-2 text-left transition-colors ${
                    selected
                      ? "bg-[#0066FF]/10 text-[#0052CC] dark:bg-blue-500/15 dark:text-blue-300"
                      : "text-slate-700 hover:bg-slate-100/80 dark:text-slate-300 dark:hover:bg-slate-800/60"
                  }`}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      {session.pinned && (
                        <Pin className="h-3 w-3 shrink-0 text-[#0066FF] dark:text-blue-400" />
                      )}
                      {session.locked && (
                        <Lock className="h-3 w-3 shrink-0 text-[#7C3AED] dark:text-purple-400" />
                      )}
                      <p className="truncate text-xs font-semibold">
                        {session.title}
                      </p>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-400">
                      <span className="tabular-nums">
                        {session.messages.length} mesaj ·{" "}
                        {new Date(session.updatedAt).toLocaleDateString("tr-TR", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                      {session.projectName && (
                        <span className="truncate rounded bg-[#7C3AED]/10 px-1.5 py-0.5 text-[10px] font-medium text-[#7C3AED] dark:bg-purple-500/20 dark:text-purple-300">
                          {session.projectName}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="pb-safe space-y-2 border-t border-slate-200/80 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onOpenProfile}
            className="flex min-h-[44px] w-full items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-700 transition-colors hover:border-[#7C3AED] hover:text-[#7C3AED] dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-200"
          >
            <span className="truncate">
              {userProfile.name || "Kişiselleştirme & Ses Ayarları"}
            </span>
            <SlidersHorizontal className="h-4 w-4 shrink-0 text-[#7C3AED]" />
          </button>

          {accountUser && onSignOut && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-[#F8FAFF] px-3 py-2 dark:border-slate-800 dark:bg-[#070A14]">
              <div className="flex min-w-0 flex-1 items-center gap-2.5">
                {accountUser.photoURL ? (
                  <img
                    src={accountUser.photoURL}
                    alt={accountUser.displayName || "Kullanıcı"}
                    referrerPolicy="no-referrer"
                    className="h-8 w-8 shrink-0 rounded-full object-cover"
                  />
                ) : (
                  <div className="pera-gradient-bg flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white">
                    {(accountUser.displayName || accountUser.email || "P")
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {accountUser.displayName || "Pera Kullanıcısı"}
                  </p>
                  {accountUser.email && (
                    <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                      {accountUser.email}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                aria-label="Çıkış Yap"
                title="Çıkış Yap"
                className="inline-flex min-h-[38px] shrink-0 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Çıkış</span>
              </button>
            </div>
          )}

          <div className="flex justify-stretch [&>button]:w-full">
            <PWAInstallButton />
          </div>
        </div>
      </aside>

      {/* Long-Press Context Action Modal */}
      {menuSession && (
        <div
          className="fixed inset-0 z-60 flex items-end justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:items-center"
          onClick={() => setMenuSessionId(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sohbet seçenekleri"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-[#0E1426]"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-slate-900 dark:text-white">
                  {menuSession.title}
                </p>
                <p className="text-[11px] text-slate-400">
                  {menuSession.locked
                    ? "Kilitli sohbet"
                    : menuSession.projectName
                    ? `Proje: ${menuSession.projectName}`
                    : "Sohbet işlemi seçin"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMenuSessionId(null)}
                aria-label="Menüyü kapat"
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {subMode === "actions" && (
              <div className="divide-y divide-slate-100 p-1.5 dark:divide-slate-800/80">
                {lockNotice && (
                  <div className="mb-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
                    {lockNotice}
                  </div>
                )}

                <div className="space-y-0.5 py-0.5">
                  <button
                    type="button"
                    onClick={() => {
                      onToggleArchiveSession(menuSession.id);
                      setMenuSessionId(null);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Archive className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>
                      {menuSession.archived ? "Arşivden Çıkar" : "Arşivle"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setRenameDraft(menuSession.title);
                      setSubMode("rename");
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Pencil className="h-4 w-4 text-slate-500 dark:text-slate-400" />
                    <span>Yeniden Adlandır</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onTogglePinSession(menuSession.id);
                      setMenuSessionId(null);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <Pin className="h-4 w-4 text-[#0066FF] dark:text-blue-400" />
                    <span>
                      {menuSession.pinned ? "Sabitlemeyi Kaldır" : "Sabitle"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setProjectDraft(menuSession.projectName ?? "");
                      setSubMode("project");
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    <FolderInput className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                    <span>Projeye Aktar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      onToggleLockSession(menuSession.id);
                      setMenuSessionId(null);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                  >
                    {menuSession.locked ? (
                      <Unlock className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                    ) : (
                      <Lock className="h-4 w-4 text-[#7C3AED] dark:text-purple-400" />
                    )}
                    <span>{menuSession.locked ? "Kilidi Aç" : "Kilitle"}</span>
                  </button>
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (menuSession.locked) {
                        setLockNotice(
                          "Bu sohbet kilitli. Silmek için önce kilidi açmalısın."
                        );
                        return;
                      }
                      onDeleteSession(menuSession.id);
                      setMenuSessionId(null);
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm font-semibold text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-4 w-4 text-rose-600 dark:text-rose-400" />
                    <span className="text-rose-600 dark:text-rose-400">Sil</span>
                  </button>
                </div>
              </div>
            )}

            {subMode === "rename" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const next = renameDraft.trim();
                  if (next) {
                    onRenameSession(menuSession.id, next);
                    setMenuSessionId(null);
                  }
                }}
                className="space-y-3 p-4"
              >
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Yeni Sohbet Başlığı
                </label>
                <input
                  type="text"
                  autoFocus
                  value={renameDraft}
                  onChange={(e) => setRenameDraft(e.target.value)}
                  maxLength={80}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-[#0066FF] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  placeholder="Başlık yaz..."
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSubMode("actions")}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Geri
                  </button>
                  <button
                    type="submit"
                    disabled={!renameDraft.trim()}
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#0066FF] px-3.5 text-xs font-semibold text-white disabled:opacity-40"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Kaydet</span>
                  </button>
                </div>
              </form>
            )}

            {subMode === "project" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onMoveToProject(menuSession.id, projectDraft.trim());
                  setMenuSessionId(null);
                }}
                className="space-y-3 p-4"
              >
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  Proje Adı Seç veya Yaz
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {DEFAULT_PROJECT_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setProjectDraft(preset)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        projectDraft === preset
                          ? "border-[#7C3AED] bg-[#7C3AED]/10 text-[#7C3AED] dark:text-purple-300"
                          : "border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={projectDraft}
                  onChange={(e) => setProjectDraft(e.target.value)}
                  maxLength={50}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFF] px-3 py-2 text-sm text-slate-900 outline-none focus:border-[#7C3AED] dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  placeholder="Proje adı (boş bırakırsan projeden çıkar)"
                />
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSubMode("actions")}
                    className="min-h-[38px] rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:text-slate-300"
                  >
                    Geri
                  </button>
                  <button
                    type="submit"
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#7C3AED] px-3.5 text-xs font-semibold text-white"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Aktar</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
