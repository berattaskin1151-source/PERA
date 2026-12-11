import type { User } from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { db, handleFirestoreError, OperationType } from "../firebase";
import type {
  ChatMessage,
  ChatSession,
  PeraVoice,
  UserProfile,
} from "../types/pera";

const ALLOWED_VOICES: ReadonlySet<PeraVoice> = new Set([
  "Kore",
  "Zephyr",
  "Puck",
  "Charon",
  "Fenrir",
]);

function clampStr(value: unknown, maxLen: number, fallback = ""): string {
  if (typeof value !== "string") return fallback;
  return value.trim().slice(0, maxLen);
}

function clampVoice(value: unknown): PeraVoice {
  if (typeof value === "string" && ALLOWED_VOICES.has(value as PeraVoice)) {
    return value as PeraVoice;
  }
  return "Zephyr";
}

function clampSpeed(value: unknown): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return 1.0;
  return Math.min(2.0, Math.max(0.5, Math.round(num * 100) / 100));
}

function clampInterests(items: unknown): string[] {
  if (!Array.isArray(items)) return ["Yapay Zeka & Teknoloji"];
  const cleaned = items
    .map((item) => clampStr(item, 80))
    .filter(Boolean)
    .slice(0, 20);
  return cleaned.length > 0 ? cleaned : ["Yapay Zeka & Teknoloji"];
}

function sanitizeMessagesForCloud(messages: ChatMessage[]): Array<Record<string, unknown>> {
  return messages.slice(-80).map((m) => {
    const cleanMsg: Record<string, unknown> = {
      id: clampStr(m.id, 128, `msg-${Date.now()}`),
      role: m.role === "user" ? "user" : "model",
      text: typeof m.text === "string" ? m.text.slice(0, 20000) : "",
      createdAt: Number(m.createdAt) || Date.now(),
    };
    if (typeof m.thought === "string" && m.thought.trim()) {
      cleanMsg.thought = m.thought.slice(0, 6000);
    }
    if (m.error) {
      cleanMsg.error = true;
    }
    if (Array.isArray(m.sources) && m.sources.length > 0) {
      cleanMsg.sources = m.sources.slice(0, 10).map((s) => ({
        title: clampStr(s.title, 160, "Kaynak"),
        uri: clampStr(s.uri, 500, ""),
      }));
    }
    if (Array.isArray(m.images) && m.images.length > 0) {
      cleanMsg.images = m.images.slice(0, 8).map((img) => ({
        id: clampStr(img.id, 128, "img"),
        url: clampStr(img.url, 500, ""),
        title: clampStr(img.title, 160, ""),
        sourceUrl: clampStr(img.sourceUrl, 500, ""),
        origin: img.origin === "generated" ? "generated" : "web",
      }));
    }
    if (Array.isArray(m.attachments) && m.attachments.length > 0) {
      cleanMsg.attachments = m.attachments.slice(0, 10).map((att) => ({
        id: clampStr(att.id, 128, "att"),
        name: clampStr(att.name, 140, "dosya"),
        mimeType: clampStr(att.mimeType, 100, "application/octet-stream"),
        size: Math.max(0, Number(att.size) || 0),
      }));
    }
    return cleanMsg;
  });
}

function sanitizeSessionId(id: string): string {
  const cleaned = id.replace(/[^a-zA-Z0-9_\-]/g, "-").slice(0, 128);
  return cleaned || `chat-${Date.now()}`;
}

export async function ensureUserProfileAndLoad(
  user: User,
  defaultProfile: UserProfile
): Promise<UserProfile> {
  const path = `users/${user.uid}`;
  const ref = doc(db, "users", user.uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const authDisplayName = clampStr(user.displayName, 120);
  const authEmail = clampStr(user.email, 200);
  const authPhoto = clampStr(user.photoURL, 500);

  if (!snap.exists()) {
    const initialProfile: UserProfile = {
      name: authDisplayName || clampStr(defaultProfile.name, 120),
      role: clampStr(defaultProfile.role, 120),
      interests: clampInterests(defaultProfile.interests),
      tone: clampStr(defaultProfile.tone, 80, "Samimi (Kanka) ve Güçlü"),
      voiceName: clampVoice(defaultProfile.voiceName),
      speechSpeed: clampSpeed(defaultProfile.speechSpeed),
    };

    try {
      await setDoc(ref, {
        uid: user.uid,
        displayName: initialProfile.name,
        email: authEmail,
        photoURL: authPhoto,
        role: initialProfile.role,
        interests: initialProfile.interests,
        tone: initialProfile.tone,
        voiceName: initialProfile.voiceName,
        speechSpeed: initialProfile.speechSpeed,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }

    return initialProfile;
  }

  const data = snap.data();
  const resolvedName =
    clampStr(data.displayName, 120) || authDisplayName;

  if (
    data.email !== authEmail ||
    data.photoURL !== authPhoto ||
    (!data.displayName && resolvedName)
  ) {
    try {
      await updateDoc(ref, {
        displayName: resolvedName,
        email: authEmail,
        photoURL: authPhoto,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, path);
    }
  }

  return {
    name: resolvedName,
    role: clampStr(data.role, 120, defaultProfile.role),
    interests: clampInterests(data.interests),
    tone: clampStr(data.tone, 80, defaultProfile.tone),
    voiceName: clampVoice(data.voiceName),
    speechSpeed: clampSpeed(data.speechSpeed),
  };
}

export async function saveUserProfileToCloud(
  uid: string,
  profile: UserProfile
): Promise<void> {
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);
  try {
    await updateDoc(ref, {
      displayName: clampStr(profile.name, 120),
      role: clampStr(profile.role, 120),
      interests: clampInterests(profile.interests),
      tone: clampStr(profile.tone, 80, "Samimi (Kanka) ve Güçlü"),
      voiceName: clampVoice(profile.voiceName),
      speechSpeed: clampSpeed(profile.speechSpeed),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserSessionsFromCloud(
  uid: string
): Promise<{ sessions: ChatSession[]; syncedIds: Set<string> }> {
  const path = `users/${uid}/sessions`;
  const syncedIds = new Set<string>();

  try {
    const q = query(
      collection(db, "users", uid, "sessions"),
      where("ownerId", "==", uid),
      limit(50)
    );
    const snap = await getDocs(q);
    const loaded: ChatSession[] = snap.docs.map((docSnap) => {
      const data = docSnap.data();
      syncedIds.add(docSnap.id);

      let updatedAtMs = Number(data.lastUpdatedAt) || 0;
      if (!updatedAtMs && data.updatedAt instanceof Timestamp) {
        updatedAtMs = data.updatedAt.toMillis();
      }
      if (!updatedAtMs) {
        updatedAtMs = Date.now();
      }

      const messages: ChatMessage[] = Array.isArray(data.messages)
        ? (data.messages as ChatMessage[])
        : [];

      return {
        id: clampStr(data.id, 128, docSnap.id),
        title: clampStr(data.title, 120, "Yeni Sohbet") || "Yeni Sohbet",
        messages,
        updatedAt: updatedAtMs,
        pinned: Boolean(data.pinned),
        archived: Boolean(data.archived),
        locked: Boolean(data.locked),
        projectName: clampStr(data.projectName, 60) || undefined,
      };
    });

    loaded.sort((a, b) => b.updatedAt - a.updatedAt);
    return { sessions: loaded, syncedIds };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function syncSessionToCloud(
  uid: string,
  session: ChatSession,
  syncedIds: Set<string>
): Promise<void> {
  const sid = sanitizeSessionId(session.id);
  const path = `users/${uid}/sessions/${sid}`;
  const ref = doc(db, "users", uid, "sessions", sid);

  const safeTitle = clampStr(session.title, 120, "Yeni Sohbet") || "Yeni Sohbet";
  const safeMessages = sanitizeMessagesForCloud(session.messages);
  const safeUpdatedAt = Math.max(1, Number(session.updatedAt) || Date.now());

  if (!syncedIds.has(sid)) {
    try {
      const existingSnap = await getDoc(ref);
      if (existingSnap.exists()) {
        syncedIds.add(sid);
        await updateDoc(ref, {
          title: safeTitle,
          messages: safeMessages,
          lastUpdatedAt: safeUpdatedAt,
          updatedAt: serverTimestamp(),
        });
        return;
      }

      await setDoc(ref, {
        id: sid,
        ownerId: uid,
        title: safeTitle,
        pinned: Boolean(session.pinned),
        archived: Boolean(session.archived),
        locked: Boolean(session.locked),
        projectName: clampStr(session.projectName ?? "", 60),
        messages: safeMessages,
        lastUpdatedAt: safeUpdatedAt,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      syncedIds.add(sid);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
    return;
  }

  try {
    await updateDoc(ref, {
      title: safeTitle,
      messages: safeMessages,
      lastUpdatedAt: safeUpdatedAt,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateSessionMetaInCloud(
  uid: string,
  session: ChatSession,
  syncedIds: Set<string>,
  patch: Partial<{
    title: string;
    pinned: boolean;
    archived: boolean;
    locked: boolean;
    projectName: string;
  }>
): Promise<void> {
  const sid = sanitizeSessionId(session.id);
  if (!syncedIds.has(sid)) {
    await syncSessionToCloud(uid, session, syncedIds);
    return;
  }

  const path = `users/${uid}/sessions/${sid}`;
  const ref = doc(db, "users", uid, "sessions", sid);

  const payload: Record<string, unknown> = {
    lastUpdatedAt: Math.max(1, Number(session.updatedAt) || Date.now()),
    updatedAt: serverTimestamp(),
  };

  if (typeof patch.title === "string") {
    payload.title = clampStr(patch.title, 120, "Yeni Sohbet") || "Yeni Sohbet";
  }
  if (typeof patch.pinned === "boolean") {
    payload.pinned = patch.pinned;
  }
  if (typeof patch.archived === "boolean") {
    payload.archived = patch.archived;
  }
  if (typeof patch.locked === "boolean") {
    payload.locked = patch.locked;
  }
  if (typeof patch.projectName === "string") {
    payload.projectName = clampStr(patch.projectName, 60);
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSessionInCloud(
  uid: string,
  sessionId: string,
  syncedIds: Set<string>
): Promise<void> {
  const sid = sanitizeSessionId(sessionId);
  if (!syncedIds.has(sid)) return;
  const path = `users/${uid}/sessions/${sid}`;
  const ref = doc(db, "users", uid, "sessions", sid);
  try {
    await deleteDoc(ref);
    syncedIds.delete(sid);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
