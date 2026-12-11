import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from "firebase/auth";
import {
  AudioLines,
  Menu,
  Plus,
} from "lucide-react";
import { AuthGate } from "./components/AuthGate";
import { ChatView } from "./components/ChatView";
import { HistoryDrawer } from "./components/HistoryDrawer";
import { PersonalizationSheet } from "./components/PersonalizationSheet";
import { VoiceAssistantModal } from "./components/VoiceAssistantModal";
import { auth, googleProvider } from "./firebase";
import {
  deleteSessionInCloud,
  ensureUserProfileAndLoad,
  loadUserSessionsFromCloud,
  saveUserProfileToCloud,
  syncSessionToCloud,
  updateSessionMetaInCloud,
} from "./utils/firestoreSync";
import { splitSpeechIntoChunks } from "./utils/speechChunks";
import type {
  AttachmentItem,
  ChatMessage,
  ChatSession,
  GroundingSource,
  MemoryItem,
  PeraImageItem,
  PeraVoice,
  PhotoQuotaState,
  RecommendationCard,
  SpeedMode,
  UserProfile,
} from "./types/pera";

const PROFILE_STORAGE_KEY = "pera_user_profile_v3";
const SESSIONS_STORAGE_KEY = "pera_chat_sessions_v1";
const THEME_STORAGE_KEY = "pera_theme_v1";
const MEMORY_STORAGE_KEY = "pera_memory_items_v1";
const MEMORY_ENABLED_KEY = "pera_memory_enabled_v1";
const REC_CACHE_KEY = "pera_rec_cache_v1";
const PHOTO_QUOTA_STORAGE_KEY = "pera_photo_quota_v1";

const USER_DAILY_PHOTO_LIMIT = 10;
const PERA_DAILY_PHOTO_LIMIT = 15;

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function createDefaultPhotoQuota(): PhotoQuotaState {
  return {
    dateKey: getTodayDateKey(),
    userSentToday: 0,
    userDailyLimit: USER_DAILY_PHOTO_LIMIT,
    peraSentToday: 0,
    peraDailyLimit: PERA_DAILY_PHOTO_LIMIT,
  };
}

function loadPhotoQuota(): PhotoQuotaState {
  const today = getTodayDateKey();
  try {
    const raw = localStorage.getItem(PHOTO_QUOTA_STORAGE_KEY);
    if (!raw) return createDefaultPhotoQuota();
    const parsed = JSON.parse(raw) as Partial<PhotoQuotaState>;
    if (parsed.dateKey !== today) {
      return createDefaultPhotoQuota();
    }
    return {
      dateKey: today,
      userSentToday: Math.max(0, Number(parsed.userSentToday) || 0),
      userDailyLimit: USER_DAILY_PHOTO_LIMIT,
      peraSentToday: Math.max(0, Number(parsed.peraSentToday) || 0),
      peraDailyLimit: PERA_DAILY_PHOTO_LIMIT,
    };
  } catch {
    return createDefaultPhotoQuota();
  }
}

function savePhotoQuota(quota: PhotoQuotaState): void {
  try {
    localStorage.setItem(PHOTO_QUOTA_STORAGE_KEY, JSON.stringify(quota));
  } catch {
    // Ignore storage error
  }
}

const DEFAULT_PROFILE: UserProfile = {
  name: "",
  role: "Yazılım, Robotik, Teknoloji & Araştırma Meraklısı",
  interests: [
    "Yazılım & Tam Yığın Kodlama",
    "Robotik Kodlama (Arduino, ESP32, ROS)",
    "Etik Hacker'lık & Siber Güvenlik",
    "Tarih, Fetihler & Savaşlar",
    "Diller, Devletler & Miğferler",
  ],
  tone: "Samimi (Kanka) ve Güçlü",
  voiceName: "Zephyr",
  speechSpeed: 1.0,
};

function createEmptySession(): ChatSession {
  return {
    id: `chat-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title: "Yeni Sohbet",
    messages: [],
    updatedAt: Date.now(),
  };
}

function getUserProfileStorageKey(uid: string): string {
  return `pera_user_profile_v4_${uid}`;
}

function getUserSessionsStorageKey(uid: string): string {
  return `pera_chat_sessions_v2_${uid}`;
}

function loadProfile(uid?: string): UserProfile {
  try {
    const key = uid ? getUserProfileStorageKey(uid) : PROFILE_STORAGE_KEY;
    const raw =
      localStorage.getItem(key) ??
      (uid && !localStorage.getItem("pera_v1_migrated_to_uid")
        ? localStorage.getItem(PROFILE_STORAGE_KEY)
        : null);
    if (!raw) return DEFAULT_PROFILE;
    const parsed = { ...DEFAULT_PROFILE, ...JSON.parse(raw) } as UserProfile;
    const migrated = localStorage.getItem("pera_voice_graceful_migrated");
    if (!migrated) {
      localStorage.setItem("pera_voice_graceful_migrated", "1");
      if (!parsed.voiceName || parsed.voiceName === "Kore") {
        parsed.voiceName = "Zephyr";
        localStorage.setItem(key, JSON.stringify(parsed));
      }
    }
    return parsed;
  } catch {
    return DEFAULT_PROFILE;
  }
}

function loadSessions(uid?: string): ChatSession[] {
  try {
    const key = uid ? getUserSessionsStorageKey(uid) : SESSIONS_STORAGE_KEY;
    const raw =
      localStorage.getItem(key) ??
      (uid && !localStorage.getItem("pera_v1_migrated_to_uid")
        ? localStorage.getItem(SESSIONS_STORAGE_KEY)
        : null);
    if (!raw) return [createEmptySession()];
    const parsed = JSON.parse(raw) as ChatSession[];
    return Array.isArray(parsed) && parsed.length > 0
      ? parsed
      : [createEmptySession()];
  } catch {
    return [createEmptySession()];
  }
}

function loadMemories(): MemoryItem[] {
  try {
    const raw = localStorage.getItem(MEMORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as MemoryItem[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function detectClientWebToggleHint(text: string): boolean | undefined {
  const t = text.trim().toLocaleLowerCase("tr-TR").replace(/\u0307/g, "");
  if (!t) return undefined;
  if (
    /(?:web['’`]?i\s+kapat|webi\s+kapat|web\s+kapat|web\s+erişimini\s+kapat|interneti\s+kapat|internet['’`]?i\s+kapat|disable\s+web|close\s+web)/.test(
      t
    )
  ) {
    return false;
  }
  if (
    /(?:web['’`]?i\s+a[çc]|webi\s+a[çc]|web\s+a[çc]|web\s+erişimini\s+a[çc]|interneti\s+a[çc]|internet['’`]?i\s+a[çc]|web['’`]?i\s+aktif\s+et|internette\s+.+\s*(?:ara|araştır|bul|bak)|web['’`]?de\s+.+\s*(?:ara|araştır|bul|bak)|open\s+web|enable\s+web)/.test(
      t
    )
  ) {
    return true;
  }
  return undefined;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [firestoreError, setFirestoreError] = useState<Error | null>(null);

  const [theme, setTheme] = useState<"light" | "dark">(() => {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved === "dark" ? "dark" : "light";
  });

  const [webSearch, setWebSearch] = useState(true);
  const [speedMode, setSpeedMode] = useState<SpeedMode>("instant");
  const [userProfile, setUserProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [sessions, setSessions] = useState<ChatSession[]>(() => [
    createEmptySession(),
  ]);
  const [activeSessionId, setActiveSessionId] = useState<string>("");

  const [memories] = useState<MemoryItem[]>(loadMemories);
  const [memoryEnabled] = useState<boolean>(() => {
    const saved = localStorage.getItem(MEMORY_ENABLED_KEY);
    return saved !== "false";
  });

  const [isStreaming, setIsStreaming] = useState(false);
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [loadingSpeechId, setLoadingSpeechId] = useState<string | null>(null);
  const [voiceModalOpen, setVoiceModalOpen] = useState(false);
  const [profileSheetOpen, setProfileSheetOpen] = useState(false);
  const [historyDrawerOpen, setHistoryDrawerOpen] = useState(false);
  const [sharedDraft, setSharedDraft] = useState<string>("");
  const [photoQuota, setPhotoQuota] = useState<PhotoQuotaState>(loadPhotoQuota);

  const [recCards, setRecCards] = useState<RecommendationCard[]>(() => {
    try {
      const cached = localStorage.getItem(REC_CACHE_KEY);
      if (!cached) return [];
      const parsed = JSON.parse(cached) as {
        ts: number;
        cards: RecommendationCard[];
      };
      if (Date.now() - parsed.ts < 1000 * 60 * 30 && Array.isArray(parsed.cards)) {
        return parsed.cards;
      }
    } catch {
      // Ignore cache error
    }
    return [];
  });

  const abortControllerRef = useRef<AbortController | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);
  const speechTokenRef = useRef<number>(0);
  const overlayHistoryPushedRef = useRef<boolean>(false);
  const currentUserRef = useRef<User | null>(null);
  const sessionsRef = useRef<ChatSession[]>(sessions);
  const syncedSessionIdsRef = useRef<Set<string>>(new Set());
  const profileReadyPromiseRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  useEffect(() => {
    sessionsRef.current = sessions;
  }, [sessions]);

  // Firebase Auth Gate: require sign-in on first entry and sync user workspace
  useEffect(() => {
    let active = true;
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!active) return;
      if (!user) {
        const fresh = createEmptySession();
        syncedSessionIdsRef.current.clear();
        setCurrentUser(null);
        setUserProfile(DEFAULT_PROFILE);
        setSessions([fresh]);
        setActiveSessionId(fresh.id);
        setHistoryDrawerOpen(false);
        setProfileSheetOpen(false);
        setVoiceModalOpen(false);
        setAuthReady(true);
        return;
      }

      setCurrentUser(user);
      const cachedProfile = loadProfile(user.uid);
      if (!cachedProfile.name && user.displayName) {
        cachedProfile.name = user.displayName;
      }
      const cachedSessions = loadSessions(user.uid);
      if (!localStorage.getItem("pera_v1_migrated_to_uid")) {
        localStorage.setItem("pera_v1_migrated_to_uid", user.uid);
      }

      setUserProfile(cachedProfile);
      setSessions(cachedSessions);
      setActiveSessionId((prev) =>
        cachedSessions.some((s) => s.id === prev) ? prev : cachedSessions[0].id
      );
      setAuthReady(true);

      profileReadyPromiseRef.current = (async () => {
        try {
          const cloudProfile = await ensureUserProfileAndLoad(
            user,
            cachedProfile
          );
          if (!active || currentUserRef.current?.uid !== user.uid) return;
          setUserProfile(cloudProfile);
          localStorage.setItem(
            getUserProfileStorageKey(user.uid),
            JSON.stringify(cloudProfile)
          );

          const { sessions: cloudSessions, syncedIds } =
            await loadUserSessionsFromCloud(user.uid);
          if (!active || currentUserRef.current?.uid !== user.uid) return;

          syncedSessionIdsRef.current = syncedIds;
          if (cloudSessions.length > 0) {
            const byId = new Map<string, ChatSession>();
            for (const cs of cloudSessions) {
              byId.set(cs.id, cs);
            }
            for (const ls of cachedSessions) {
              if (!byId.has(ls.id) && ls.messages.length > 0) {
                byId.set(ls.id, ls);
              }
            }
            const merged = Array.from(byId.values()).sort(
              (a, b) => b.updatedAt - a.updatedAt
            );
            setSessions(merged);
            setActiveSessionId((prev) =>
              merged.some((s) => s.id === prev) ? prev : merged[0].id
            );
          }
        } catch (err) {
          if (
            err instanceof Error &&
            (err.message.includes("Missing or insufficient permissions") ||
              err.message.includes("PERMISSION_DENIED"))
          ) {
            setFirestoreError(err);
          }
        }
      })();
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    localStorage.setItem(THEME_STORAGE_KEY, theme);

    const themeMeta = document.getElementById("pera-theme-color");
    if (themeMeta) {
      themeMeta.setAttribute("content", theme === "dark" ? "#0B0F1D" : "#F7F9FF");
    }
  }, [theme]);

  // Android App Launcher Shortcuts (?action=new / ?action=voice) & Share Target
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const action = params.get("action");
    const sharedParts = [
      params.get("title"),
      params.get("text"),
      params.get("url"),
    ]
      .map((v) => v?.trim())
      .filter((v): v is string => Boolean(v));

    if (action === "new") {
      const fresh = createEmptySession();
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
    } else if (action === "voice") {
      setVoiceModalOpen(true);
    }

    if (sharedParts.length > 0) {
      setSharedDraft(Array.from(new Set(sharedParts)).join("\n"));
    }

    if (action || sharedParts.length > 0) {
      window.history.replaceState(null, "", window.location.pathname);
    }
  }, []);

  // Android hardware Back button / gesture closes open drawers & modals cleanly
  const anyOverlayOpen = historyDrawerOpen || profileSheetOpen || voiceModalOpen;

  useEffect(() => {
    if (anyOverlayOpen && !overlayHistoryPushedRef.current) {
      window.history.pushState({ peraOverlay: true }, "");
      overlayHistoryPushedRef.current = true;
    } else if (!anyOverlayOpen && overlayHistoryPushedRef.current) {
      overlayHistoryPushedRef.current = false;
      if ((window.history.state as { peraOverlay?: boolean } | null)?.peraOverlay) {
        window.history.back();
      }
    }
  }, [anyOverlayOpen]);

  useEffect(() => {
    const handlePopState = () => {
      if (!anyOverlayOpen) return;
      overlayHistoryPushedRef.current = false;
      if (voiceModalOpen) {
        setVoiceModalOpen(false);
      } else if (profileSheetOpen) {
        setProfileSheetOpen(false);
      } else if (historyDrawerOpen) {
        setHistoryDrawerOpen(false);
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [anyOverlayOpen, voiceModalOpen, profileSheetOpen, historyDrawerOpen]);

  useEffect(() => {
    if (!currentUser) return;
    const storageKey = getUserSessionsStorageKey(currentUser.uid);
    const compact = sessions.slice(0, 20).map((s) => ({
      ...s,
      messages: s.messages.map((m) => ({
        ...m,
        imageSearching: undefined,
        attachments: m.attachments?.map((a) => ({
          id: a.id,
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
        })),
      })),
    }));
    try {
      localStorage.setItem(storageKey, JSON.stringify(compact));
    } catch {
      try {
        const strippedImages = compact.map((s) => ({
          ...s,
          messages: s.messages.map((m) => ({
            ...m,
            images: m.images?.filter((img) => !img.url.startsWith("data:")),
          })),
        }));
        localStorage.setItem(storageKey, JSON.stringify(strippedImages));
      } catch {
        // Storage quota safeguard
      }
    }
  }, [sessions, currentUser]);

  useEffect(() => {
    savePhotoQuota(photoQuota);
  }, [photoQuota]);

  useEffect(() => {
    let active = true;
    fetch("/api/pera/quota")
      .then((res) => (res.ok ? res.json() : null))
      .then((serverQuota: Partial<PhotoQuotaState> | null) => {
        if (!active || !serverQuota) return;
        const today = getTodayDateKey();
        if (serverQuota.dateKey !== today) return;
        setPhotoQuota((prev) => {
          const base = prev.dateKey === today ? prev : createDefaultPhotoQuota();
          return {
            dateKey: today,
            userSentToday: Math.max(
              base.userSentToday,
              Number(serverQuota.userSentToday) || 0
            ),
            userDailyLimit: USER_DAILY_PHOTO_LIMIT,
            peraSentToday: Math.max(
              base.peraSentToday,
              Number(serverQuota.peraSentToday) || 0
            ),
            peraDailyLimit: PERA_DAILY_PHOTO_LIMIT,
          };
        });
      })
      .catch(() => {
        // Non-blocking quota sync
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    localStorage.setItem(MEMORY_STORAGE_KEY, JSON.stringify(memories));
  }, [memories]);

  const activeSession =
    sessions.find((s) => s.id === activeSessionId) ?? sessions[0];

  const fetchRecommendations = useCallback(
    async (profileOverride?: UserProfile) => {
      const profileToUse = profileOverride ?? userProfile;
      const recentTopics = sessions
        .flatMap((s) =>
          s.messages.filter((m) => m.role === "user").map((m) => m.text)
        )
        .filter(Boolean)
        .slice(0, 6);

      try {
        const res = await fetch("/api/pera/recommendations", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            userProfile: profileToUse,
            recentTopics,
          }),
        });
        if (!res.ok) return;
        const data = await res.json();
        const cards = Array.isArray(data.cards) ? data.cards : [];
        if (cards.length > 0) {
          setRecCards(cards);
          try {
            localStorage.setItem(
              REC_CACHE_KEY,
              JSON.stringify({ ts: Date.now(), cards })
            );
          } catch {
            // Ignore cache error
          }
        }
      } catch {
        // Non-blocking recommendations
      }
    },
    [sessions, userProfile]
  );

  useEffect(() => {
    if (authReady && currentUser && recCards.length === 0) {
      void fetchRecommendations();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authReady, currentUser?.uid]);

  const handleSaveProfile = (updated: UserProfile) => {
    setUserProfile(updated);
    if (currentUser) {
      localStorage.setItem(
        getUserProfileStorageKey(currentUser.uid),
        JSON.stringify(updated)
      );
      void saveUserProfileToCloud(currentUser.uid, updated).catch(() => {});
    }
    void fetchRecommendations(updated);
  };

  const handleNewChat = () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    const next = createEmptySession();
    setSessions((prev) => [next, ...prev]);
    setActiveSessionId(next.id);
    setHistoryDrawerOpen(false);
  };

  const handleDeleteSession = (id: string) => {
    const target = sessionsRef.current.find((s) => s.id === id);
    if (target?.locked) return;
    if (currentUser) {
      void deleteSessionInCloud(
        currentUser.uid,
        id,
        syncedSessionIdsRef.current
      ).catch(() => {});
    }
    setSessions((prev) => {
      const currentTarget = prev.find((s) => s.id === id);
      if (currentTarget?.locked) return prev;
      const remaining = prev.filter((s) => s.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptySession();
        setActiveSessionId(fresh.id);
        return [fresh];
      }
      if (id === activeSessionId) {
        const nextActive = remaining.find((s) => !s.archived) ?? remaining[0];
        setActiveSessionId(nextActive.id);
      }
      return remaining;
    });
  };

  const handleRenameSession = (id: string, newTitle: string) => {
    const cleaned = newTitle.trim();
    if (!cleaned) return;
    const existing = sessionsRef.current.find((s) => s.id === id);
    if (existing && currentUser) {
      void updateSessionMetaInCloud(
        currentUser.uid,
        { ...existing, title: cleaned },
        syncedSessionIdsRef.current,
        { title: cleaned }
      ).catch(() => {});
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, title: cleaned } : s))
    );
  };

  const handleTogglePinSession = (id: string) => {
    const existing = sessionsRef.current.find((s) => s.id === id);
    if (existing && currentUser) {
      const nextPinned = !existing.pinned;
      void updateSessionMetaInCloud(
        currentUser.uid,
        { ...existing, pinned: nextPinned },
        syncedSessionIdsRef.current,
        { pinned: nextPinned }
      ).catch(() => {});
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, pinned: !s.pinned } : s))
    );
  };

  const handleToggleArchiveSession = (id: string) => {
    const existing = sessionsRef.current.find((s) => s.id === id);
    if (existing && currentUser) {
      const nextArchived = !existing.archived;
      void updateSessionMetaInCloud(
        currentUser.uid,
        { ...existing, archived: nextArchived },
        syncedSessionIdsRef.current,
        { archived: nextArchived }
      ).catch(() => {});
    }
    setSessions((prev) => {
      const updated = prev.map((s) =>
        s.id === id ? { ...s, archived: !s.archived } : s
      );
      const toggled = updated.find((s) => s.id === id);
      if (toggled?.archived && id === activeSessionId) {
        const nextActive = updated.find((s) => !s.archived);
        if (nextActive) {
          setActiveSessionId(nextActive.id);
        } else {
          const fresh = createEmptySession();
          setActiveSessionId(fresh.id);
          return [fresh, ...updated];
        }
      }
      return updated;
    });
  };

  const handleToggleLockSession = (id: string) => {
    const existing = sessionsRef.current.find((s) => s.id === id);
    if (existing && currentUser) {
      const nextLocked = !existing.locked;
      void updateSessionMetaInCloud(
        currentUser.uid,
        { ...existing, locked: nextLocked },
        syncedSessionIdsRef.current,
        { locked: nextLocked }
      ).catch(() => {});
    }
    setSessions((prev) =>
      prev.map((s) => (s.id === id ? { ...s, locked: !s.locked } : s))
    );
  };

  const handleMoveToProject = (id: string, projectName: string) => {
    const cleaned = projectName.trim();
    const existing = sessionsRef.current.find((s) => s.id === id);
    if (existing && currentUser) {
      void updateSessionMetaInCloud(
        currentUser.uid,
        { ...existing, projectName: cleaned || undefined },
        syncedSessionIdsRef.current,
        { projectName: cleaned }
      ).catch(() => {});
    }
    setSessions((prev) =>
      prev.map((s) =>
        s.id === id ? { ...s, projectName: cleaned || undefined } : s
      )
    );
  };

  const stopSpeaking = useCallback(() => {
    speechTokenRef.current += 1;
    if (activeAudioRef.current) {
      activeAudioRef.current.pause();
      activeAudioRef.current.src = "";
      activeAudioRef.current = null;
    }
    setSpeakingMessageId(null);
    setLoadingSpeechId(null);
  }, []);

  const speakMessage = useCallback(
    async (
      messageId: string,
      text: string,
      overrideVoice?: PeraVoice,
      overrideSpeed?: number
    ) => {
      stopSpeaking();
      const chunks = splitSpeechIntoChunks(text, 1400, 16000);
      if (chunks.length === 0) return;

      const token = speechTokenRef.current;
      const voice = overrideVoice || userProfile.voiceName || "Zephyr";
      const buddyMode = userProfile.tone.toLowerCase().includes("kanka");
      const speed = overrideSpeed || userProfile.speechSpeed || 1.0;

      const fetchAudioChunk = async (chunkText: string): Promise<string> => {
        const res = await fetch("/api/pera/speak", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: chunkText,
            voiceName: voice,
            buddyMode,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "Ses üretilemedi.");
        }
        return data.audioBase64 as string;
      };

      const playAudioSegment = (audioBase64: string): Promise<void> =>
        new Promise((resolve, reject) => {
          if (speechTokenRef.current !== token) {
            resolve();
            return;
          }
          const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
          audio.playbackRate = speed;
          activeAudioRef.current = audio;
          audio.onended = () => {
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
            }
            resolve();
          };
          audio.onerror = () => {
            if (activeAudioRef.current === audio) {
              activeAudioRef.current = null;
            }
            reject(new Error("Ses oynatma hatası."));
          };
          audio.play().catch(reject);
        });

      setLoadingSpeechId(messageId);

      try {
        let nextFetchPromise: Promise<string> | null = fetchAudioChunk(chunks[0]);

        for (let i = 0; i < chunks.length; i++) {
          if (speechTokenRef.current !== token || !nextFetchPromise) break;

          const currentAudioBase64 = await nextFetchPromise;
          if (speechTokenRef.current !== token) break;

          // Prefetch next chunk in background while current chunk plays
          nextFetchPromise =
            i + 1 < chunks.length ? fetchAudioChunk(chunks[i + 1]) : null;

          if (i === 0) {
            setLoadingSpeechId(null);
            setSpeakingMessageId(messageId);
          }

          await playAudioSegment(currentAudioBase64);
        }
      } catch {
        // Playback aborted or failed cleanly
      } finally {
        if (speechTokenRef.current === token) {
          setLoadingSpeechId(null);
          setSpeakingMessageId(null);
          activeAudioRef.current = null;
        }
      }
    },
    [
      stopSpeaking,
      userProfile.speechSpeed,
      userProfile.tone,
      userProfile.voiceName,
    ]
  );

  const sendMessage = async (
    text: string,
    attachments: AttachmentItem[],
    options?: {
      forceWeb?: boolean;
      forceNewSession?: boolean;
      suppressAutoSpeak?: boolean;
      onThoughtUpdate?: (thought: string) => void;
      onAnswerUpdate?: (answer: string) => void;
    }
  ): Promise<string> => {
    const trimmed = text.trim();
    if (!trimmed && attachments.length === 0) return "";

    let targetSessionId = activeSession.id;
    let baseMessages = activeSession.messages;

    if (options?.forceNewSession) {
      const fresh = createEmptySession();
      setSessions((prev) => [fresh, ...prev]);
      setActiveSessionId(fresh.id);
      targetSessionId = fresh.id;
      baseMessages = [];
    }

    const clientWebHint = detectClientWebToggleHint(trimmed);
    const effectiveWebSearch =
      options?.forceWeb ?? clientWebHint ?? webSearch;
    if (effectiveWebSearch !== webSearch) {
      setWebSearch(effectiveWebSearch);
    }

    const activeQuota = loadPhotoQuota();
    const incomingPhotoCount = attachments.filter((a) =>
      a.mimeType.startsWith("image/")
    ).length;
    if (
      incomingPhotoCount > 0 &&
      activeQuota.userSentToday + incomingPhotoCount > activeQuota.userDailyLimit
    ) {
      const remaining = Math.max(
        0,
        activeQuota.userDailyLimit - activeQuota.userSentToday
      );
      const limitMsg = `Günlük en fazla ${activeQuota.userDailyLimit} fotoğraf gönderebilirsiniz. Bugün kalan hakkınız: ${remaining}.`;
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: [
                  ...s.messages,
                  {
                    id: `m-limit-${Date.now()}`,
                    role: "model",
                    text: limitMsg,
                    createdAt: Date.now(),
                    error: true,
                  },
                ],
                updatedAt: Date.now(),
              }
            : s
        )
      );
      return "";
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
      attachments,
      createdAt: Date.now(),
    };

    const modelMsgId = `m-${Date.now() + 1}`;
    const placeholderModelMsg: ChatMessage = {
      id: modelMsgId,
      role: "model",
      text: "",
      createdAt: Date.now() + 1,
    };

    const nextMessages = [...baseMessages, userMsg, placeholderModelMsg];
    const derivedTitle =
      baseMessages.length === 0
        ? (trimmed || attachments[0]?.name || "Yeni Sohbet").slice(0, 42)
        : undefined;

    setSessions((prev) =>
      prev.map((s) =>
        s.id === targetSessionId
          ? {
              ...s,
              title: derivedTitle ?? s.title,
              messages: nextMessages,
              updatedAt: Date.now(),
            }
          : s
      )
    );

    setIsStreaming(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const payloadMessages = [...baseMessages, userMsg].map((m) => ({
        role: m.role,
        text: m.text,
        attachments: m.attachments?.map((a) => ({
          name: a.name,
          mimeType: a.mimeType,
          size: a.size,
          base64: a.base64,
          textContent: a.textContent,
        })),
      }));

      const res = await fetch("/api/pera/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          messages: payloadMessages,
          webSearch: effectiveWebSearch,
          speedMode,
          userProfile,
          memories: memoryEnabled ? memories : [],
          clientPhotoQuota: {
            userSentToday: activeQuota.userSentToday,
            peraSentToday: activeQuota.peraSentToday,
          },
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Sunucuya bağlanılamadı.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulatedText = "";
      let accumulatedThought = "";
      let sources: GroundingSource[] = [];
      let searchQueries: string[] = [];

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const lines = buffer.split("\n\n");
        buffer = lines.pop() ?? "";

        for (const block of lines) {
          const dataLine = block
            .split("\n")
            .find((line) => line.startsWith("data: "));
          if (!dataLine) continue;

          const jsonStr = dataLine.slice(6).trim();
          if (!jsonStr) continue;

          let evt: {
            type: string;
            text?: string;
            query?: string;
            enabled?: boolean;
            sources?: GroundingSource[];
            queries?: string[];
            images?: PeraImageItem[];
            dateKey?: string;
            userSentToday?: number;
            userDailyLimit?: number;
            peraSentToday?: number;
            peraDailyLimit?: number;
            message?: string;
          };
          try {
            evt = JSON.parse(jsonStr);
          } catch {
            continue;
          }

          if (evt.type === "webState" && typeof evt.enabled === "boolean") {
            setWebSearch(evt.enabled);
          } else if (evt.type === "imageSearching") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId
                          ? {
                              ...m,
                              imageSearching: true,
                              imageSearchQuery: evt.query,
                            }
                          : m
                      ),
                    }
                  : s
              )
            );
          } else if (evt.type === "imageSearchingDone") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId
                          ? { ...m, imageSearching: false }
                          : m
                      ),
                    }
                  : s
              )
            );
          } else if (evt.type === "quota" && evt.dateKey) {
            const nextQuota: PhotoQuotaState = {
              dateKey: evt.dateKey,
              userSentToday: Number(evt.userSentToday) || 0,
              userDailyLimit: Number(evt.userDailyLimit) || USER_DAILY_PHOTO_LIMIT,
              peraSentToday: Number(evt.peraSentToday) || 0,
              peraDailyLimit: Number(evt.peraDailyLimit) || PERA_DAILY_PHOTO_LIMIT,
            };
            setPhotoQuota(nextQuota);
            savePhotoQuota(nextQuota);
          } else if (evt.type === "images" && Array.isArray(evt.images)) {
            const nextImages = evt.images;
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId
                          ? {
                              ...m,
                              imageSearching: false,
                              images: [...(m.images ?? []), ...nextImages],
                            }
                          : m
                      ),
                    }
                  : s
              )
            );
          } else if (evt.type === "thought" && evt.text) {
            accumulatedThought += evt.text;
            options?.onThoughtUpdate?.(accumulatedThought);
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId
                          ? { ...m, thought: accumulatedThought }
                          : m
                      ),
                    }
                  : s
              )
            );
          } else if (evt.type === "chunk" && evt.text) {
            accumulatedText += evt.text;
            options?.onAnswerUpdate?.(accumulatedText);
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId ? { ...m, text: accumulatedText } : m
                      ),
                    }
                  : s
              )
            );
          } else if (evt.type === "grounding") {
            sources = evt.sources ?? [];
            searchQueries = evt.queries ?? [];
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId
                          ? { ...m, sources, searchQueries }
                          : m
                      ),
                    }
                  : s
              )
            );
          } else if (evt.type === "error") {
            setSessions((prev) =>
              prev.map((s) =>
                s.id === targetSessionId
                  ? {
                      ...s,
                      messages: s.messages.map((m) =>
                        m.id === modelMsgId
                          ? {
                              ...m,
                              text:
                                evt.message ||
                                "Yanıt üretilirken bir hata oluştu.",
                              error: true,
                            }
                          : m
                      ),
                    }
                  : s
              )
            );
          }
        }
      }

      if (autoSpeak && !options?.suppressAutoSpeak && accumulatedText.trim()) {
        void speakMessage(modelMsgId, accumulatedText);
      }

      return accumulatedText;
    } catch (err) {
      if ((err as Error).name !== "AbortError") {
        const message =
          err instanceof Error ? err.message : "Bağlantı hatası oluştu.";
        setSessions((prev) =>
          prev.map((s) =>
            s.id === targetSessionId
              ? {
                  ...s,
                  messages: s.messages.map((m) =>
                    m.id === modelMsgId ? { ...m, text: message, error: true } : m
                  ),
                }
              : s
          )
        );
      }
      return "";
    } finally {
      setSessions((prev) =>
        prev.map((s) =>
          s.id === targetSessionId
            ? {
                ...s,
                messages: s.messages.map((m) =>
                  m.id === modelMsgId && m.imageSearching
                    ? { ...m, imageSearching: false }
                    : m
                ),
              }
            : s
        )
      );
      setIsStreaming(false);
      abortControllerRef.current = null;
      window.setTimeout(() => {
        void (async () => {
          await profileReadyPromiseRef.current.catch(() => {});
          const activeUser = currentUserRef.current;
          const completed = sessionsRef.current.find(
            (item) => item.id === targetSessionId
          );
          if (activeUser && completed && completed.messages.length > 0) {
            await syncSessionToCloud(
              activeUser.uid,
              completed,
              syncedSessionIdsRef.current
            ).catch(() => {});
          }
        })();
      }, 0);
    }
  };

  const handleStopStreaming = () => {
    abortControllerRef.current?.abort();
    setIsStreaming(false);
  };

  const handleSignOut = async () => {
    if (isStreaming) {
      abortControllerRef.current?.abort();
      setIsStreaming(false);
    }
    stopSpeaking();
    setHistoryDrawerOpen(false);
    setProfileSheetOpen(false);
    setVoiceModalOpen(false);
    await signOut(auth);
  };

  if (firestoreError) {
    throw firestoreError;
  }

  if (!authReady || !currentUser) {
    return (
      <AuthGate
        authReady={authReady}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onSignInWithGoogle={async () => {
          await signInWithPopup(auth, googleProvider);
        }}
      />
    );
  }

  return (
    <div className="flex h-dvh w-full max-w-full flex-col overflow-hidden overflow-x-hidden bg-[#F7F9FF] text-slate-900 dark:bg-[#070A14] dark:text-slate-100">
      {/* Clean Top Bar: Voice/New Chat + Top-Right 3-line Menu for Chat History */}
      <header className="pt-safe sticky top-0 z-30 flex min-h-[56px] shrink-0 items-center justify-end gap-4 border-b border-slate-200/80 bg-[#F7F9FF] px-4 py-1.5 dark:border-slate-800 dark:bg-[#0B0F1D]">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              setVoiceModalOpen(true);
            }}
            aria-label="Sesli sohbet"
            title="Sesli Sohbet"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#7C3AED]/10 text-[#7C3AED] transition-colors hover:bg-[#7C3AED]/20 dark:bg-purple-500/20 dark:text-purple-300"
          >
            <AudioLines className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={handleNewChat}
            aria-label="Yeni sohbet"
            title="Yeni Sohbet"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0066FF]/10 text-[#0066FF] transition-colors hover:bg-[#0066FF]/20 dark:bg-blue-500/20 dark:text-blue-300"
          >
            <Plus className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setHistoryDrawerOpen(true)}
            aria-label="Sohbet geçmişi"
            title="Sohbet Geçmişi"
            className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-700 transition-colors hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Chat Area — full height, zero bottom tabs */}
      <main className="flex min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-hidden overflow-x-hidden">
        <ChatView
          messages={activeSession.messages}
          isStreaming={isStreaming}
          webSearch={webSearch}
          speedMode={speedMode}
          autoSpeak={autoSpeak}
          speakingMessageId={speakingMessageId}
          loadingSpeechId={loadingSpeechId}
          userProfile={userProfile}
          recommendations={recCards}
          photoQuota={photoQuota}
          onToggleWebSearch={() => setWebSearch((w) => !w)}
          onToggleSpeedMode={() =>
            setSpeedMode((m) => (m === "instant" ? "deep" : "instant"))
          }
          onToggleBuddyMode={() => {
            const nextTone = userProfile.tone.toLowerCase().includes("kanka")
              ? "Net ve doğrudan"
              : "Samimi (Kanka) ve Güçlü";
            const updated = { ...userProfile, tone: nextTone };
            setUserProfile(updated);
            localStorage.setItem(
              getUserProfileStorageKey(currentUser.uid),
              JSON.stringify(updated)
            );
            void saveUserProfileToCloud(currentUser.uid, updated).catch(() => {});
          }}
          onToggleAutoSpeak={() => {
            if (autoSpeak) stopSpeaking();
            setAutoSpeak((v) => !v);
          }}
          onSpeakMessage={(id, txt) => speakMessage(id, txt)}
          onStopSpeaking={stopSpeaking}
          onOpenVoiceAssistant={() => {
            stopSpeaking();
            setVoiceModalOpen(true);
          }}
          onSendMessage={(txt, files) => sendMessage(txt, files)}
          onStopStreaming={handleStopStreaming}
          initialDraft={sharedDraft}
          onConsumeInitialDraft={() => setSharedDraft("")}
        />
      </main>

      <HistoryDrawer
        isOpen={historyDrawerOpen}
        sessions={sessions}
        activeSessionId={activeSession.id}
        theme={theme}
        userProfile={userProfile}
        accountUser={{
          displayName: currentUser.displayName,
          email: currentUser.email,
          photoURL: currentUser.photoURL,
        }}
        onClose={() => setHistoryDrawerOpen(false)}
        onToggleTheme={() => setTheme((t) => (t === "light" ? "dark" : "light"))}
        onNewChat={handleNewChat}
        onSelectSession={(id) => {
          setActiveSessionId(id);
          setHistoryDrawerOpen(false);
        }}
        onDeleteSession={handleDeleteSession}
        onRenameSession={handleRenameSession}
        onTogglePinSession={handleTogglePinSession}
        onToggleArchiveSession={handleToggleArchiveSession}
        onToggleLockSession={handleToggleLockSession}
        onMoveToProject={handleMoveToProject}
        onOpenProfile={() => {
          setProfileSheetOpen(true);
          setHistoryDrawerOpen(false);
        }}
        onSignOut={() => {
          void handleSignOut();
        }}
      />

      {profileSheetOpen && (
        <PersonalizationSheet
          isOpen={profileSheetOpen}
          profile={userProfile}
          onClose={() => setProfileSheetOpen(false)}
          onSave={handleSaveProfile}
        />
      )}

      {voiceModalOpen && (
        <VoiceAssistantModal
          isOpen={voiceModalOpen}
          voiceName={userProfile.voiceName || "Zephyr"}
          speechSpeed={userProfile.speechSpeed || 1.0}
          onClose={() => setVoiceModalOpen(false)}
          onAskTurn={(transcript, onThoughtUpdate, onAnswerUpdate) =>
            sendMessage(transcript, [], {
              suppressAutoSpeak: true,
              onThoughtUpdate,
              onAnswerUpdate,
            })
          }
        />
      )}

    </div>
  );
}
