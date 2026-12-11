import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowUp,
  AudioLines,
  Brain,
  FileText,
  Globe,
  ImagePlus,
  Mic,
  MicOff,
  Smile,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import type {
  AttachmentItem,
  PhotoQuotaState,
  SpeedMode,
} from "../types/pera";
import { formatFileSize, processSelectedFiles } from "../utils/fileReader";

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike extends EventTarget {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

const CHAT_EMOJIS = [
  "😊", "😄", "🥳", "😎", "🤩", "🤔", "😉", "🙏",
  "❤️", "✨", "🔥", "🚀", "⚡", "💡", "🎯", "🏆",
  "💻", "🤖", "🛡️", "🔐", "⚙️", "🧠", "📡", "🔬",
  "📚", "📝", "🎨", "📸", "🌍", "👑", "👍", "👏",
];

interface ChatComposerProps {
  isStreaming: boolean;
  webSearch: boolean;
  speedMode: SpeedMode;
  autoSpeak: boolean;
  isBuddyMode: boolean;
  photoQuota: PhotoQuotaState;
  onToggleWebSearch: () => void;
  onToggleSpeedMode: () => void;
  onToggleBuddyMode: () => void;
  onToggleAutoSpeak: () => void;
  onOpenVoiceAssistant: () => void;
  onSendMessage: (text: string, attachments: AttachmentItem[]) => void;
  onStopStreaming: () => void;
  initialDraft?: string;
  onConsumeInitialDraft?: () => void;
}

export const ChatComposer: React.FC<ChatComposerProps> = React.memo(
  ({
    isStreaming,
    webSearch,
    speedMode,
    autoSpeak,
    isBuddyMode,
    photoQuota,
    onToggleWebSearch,
    onToggleSpeedMode,
    onToggleBuddyMode,
    onToggleAutoSpeak,
    onOpenVoiceAssistant,
    onSendMessage,
    onStopStreaming,
    initialDraft,
    onConsumeInitialDraft,
  }) => {
    const [input, setInput] = useState("");
    const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
    const [fileError, setFileError] = useState<string | null>(null);
    const [isListening, setIsListening] = useState(false);
    const [emojiPickerOpen, setEmojiPickerOpen] = useState(false);

    const photoInputRef = useRef<HTMLInputElement>(null);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
    const emojiPickerRef = useRef<HTMLDivElement>(null);
    const lastHeightRef = useRef<number>(44);

    const speechSupported =
      typeof window !== "undefined" &&
      ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

    const attachedPhotoCount = attachments.filter((a) =>
      a.mimeType.startsWith("image/")
    ).length;
    const userPhotoRemaining = Math.max(
      0,
      photoQuota.userDailyLimit - photoQuota.userSentToday - attachedPhotoCount
    );

    useLayoutEffect(() => {
      const el = textareaRef.current;
      if (!el) return;
      if (!input) {
        if (lastHeightRef.current !== 0) {
          el.style.height = "";
          lastHeightRef.current = 0;
        }
        return;
      }
      el.style.height = "auto";
      const nextHeight = Math.max(36, Math.min(el.scrollHeight, 240));
      el.style.height = `${nextHeight}px`;
      lastHeightRef.current = nextHeight;
    }, [input]);

    useEffect(() => {
      if (initialDraft && initialDraft.trim()) {
        setInput(initialDraft);
        onConsumeInitialDraft?.();
      }
    }, [initialDraft, onConsumeInitialDraft]);

    useEffect(() => {
      if (!emojiPickerOpen) return;
      const handleOutsideClick = (event: PointerEvent) => {
        if (
          emojiPickerRef.current &&
          !emojiPickerRef.current.contains(event.target as Node)
        ) {
          setEmojiPickerOpen(false);
        }
      };
      const handleEscape = (event: KeyboardEvent) => {
        if (event.key === "Escape") {
          setEmojiPickerOpen(false);
        }
      };
      document.addEventListener("pointerdown", handleOutsideClick);
      document.addEventListener("keydown", handleEscape);
      return () => {
        document.removeEventListener("pointerdown", handleOutsideClick);
        document.removeEventListener("keydown", handleEscape);
      };
    }, [emojiPickerOpen]);

    useEffect(() => {
      return () => {
        recognitionRef.current?.stop();
      };
    }, []);

    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
      if (!e.target.files || e.target.files.length === 0) return;
      setFileError(null);
      const { items, errors } = await processSelectedFiles(e.target.files);
      if (errors.length > 0) {
        setFileError(errors[0]);
      }
      if (items.length > 0) {
        const currentAttachedPhotos = attachments.filter((a) =>
          a.mimeType.startsWith("image/")
        ).length;
        let remaining = Math.max(
          0,
          photoQuota.userDailyLimit - photoQuota.userSentToday - currentAttachedPhotos
        );

        const accepted: AttachmentItem[] = [];
        let blockedPhotos = 0;

        for (const item of items) {
          if (item.mimeType.startsWith("image/")) {
            if (remaining > 0) {
              accepted.push(item);
              remaining -= 1;
            } else {
              blockedPhotos += 1;
            }
          } else {
            accepted.push(item);
          }
        }

        if (blockedPhotos > 0) {
          setFileError(
            `Günlük en fazla ${photoQuota.userDailyLimit} fotoğraf gönderebilirsiniz (bugün ${photoQuota.userSentToday}/${photoQuota.userDailyLimit} kullanıldı).`
          );
        }
        if (accepted.length > 0) {
          setAttachments((prev) => [...prev, ...accepted]);
        }
      }
      e.target.value = "";
    };

    const removeAttachment = (id: string) => {
      setAttachments((prev) => prev.filter((item) => item.id !== id));
    };

    const insertEmojiAtCursor = (emoji: string) => {
      const el = textareaRef.current;
      if (!el) {
        setInput((prev) => `${prev}${emoji}`);
        return;
      }
      const start = el.selectionStart ?? input.length;
      const end = el.selectionEnd ?? input.length;
      const updated = `${input.slice(0, start)}${emoji}${input.slice(end)}`;
      setInput(updated);
      requestAnimationFrame(() => {
        el.focus();
        const nextPos = start + emoji.length;
        el.setSelectionRange(nextPos, nextPos);
      });
    };

    const handleSubmit = (e?: React.FormEvent) => {
      e?.preventDefault();
      if (isStreaming) return;
      const trimmed = input.trim();
      if (!trimmed && attachments.length === 0) return;

      onSendMessage(trimmed, attachments);
      setInput("");
      setAttachments([]);
      setFileError(null);
      setEmojiPickerOpen(false);
    };

    const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleSubmit();
      }
    };

    const toggleVoiceInput = () => {
      if (!speechSupported) return;
      if (isListening) {
        recognitionRef.current?.stop();
        setIsListening(false);
        return;
      }

      const win = window as unknown as {
        SpeechRecognition?: new () => SpeechRecognitionLike;
        webkitSpeechRecognition?: new () => SpeechRecognitionLike;
      };
      const RecognitionCtor = win.SpeechRecognition || win.webkitSpeechRecognition;
      if (!RecognitionCtor) return;

      const recognition = new RecognitionCtor();
      recognition.lang = "tr-TR";
      recognition.interimResults = true;
      recognition.continuous = false;

      const baseText = input.trim();
      recognition.onresult = (event) => {
        let transcript = "";
        for (let i = 0; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        setInput(baseText ? `${baseText} ${transcript}` : transcript);
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);

      recognitionRef.current = recognition;
      setIsListening(true);
      recognition.start();
    };

    return (
      <div className="shrink-0 border-t border-slate-200/80 bg-[#F7F9FF] px-3 py-3 sm:px-6 dark:border-slate-800 dark:bg-[#070A14]">
        <form
          onSubmit={handleSubmit}
          className="mx-auto flex w-full max-w-3xl flex-col gap-2"
        >
          {fileError && (
            <div className="flex items-center justify-between rounded-xl bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">
              <span>{fileError}</span>
              <button
                type="button"
                onClick={() => setFileError(null)}
                className="p-1"
                aria-label="Hata mesajını kapat"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {attachments.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {attachments.map((file) => (
                <div
                  key={file.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFF] py-1.5 pr-1.5 pl-2.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {file.previewUrl ? (
                    <img
                      src={file.previewUrl}
                      alt={file.name}
                      className="h-6 w-6 rounded object-cover"
                    />
                  ) : (
                    <FileText className="h-4 w-4 text-[#7C3AED]" />
                  )}
                  <span className="max-w-[140px] truncate font-medium text-slate-800 dark:text-slate-200">
                    {file.name}
                  </span>
                  <span className="tabular-nums text-[11px] text-slate-400">
                    {formatFileSize(file.size)}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeAttachment(file.id)}
                    aria-label={`${file.name} dosyasını kaldır`}
                    className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Mode toggles — all 4 aligned cleanly on 1 single row */}
          <div className="grid w-full grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={onToggleWebSearch}
              className={`inline-flex min-h-[36px] w-full min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                webSearch
                  ? "border-[#0066FF]/40 bg-[#0066FF]/10 text-[#0052CC] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-400"
              }`}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate sm:hidden">
                {webSearch ? "Web Açık" : "Web"}
              </span>
              <span className="hidden truncate sm:inline">
                {webSearch ? "Web Erişimi" : "Web Kapalı"}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleSpeedMode}
              className={`inline-flex min-h-[36px] w-full min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                speedMode === "deep"
                  ? "border-[#7C3AED]/40 bg-[#7C3AED]/10 text-[#6D28D9] dark:border-purple-500/40 dark:bg-purple-500/15 dark:text-purple-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-400"
              }`}
            >
              {speedMode === "deep" ? (
                <>
                  <Brain className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate sm:hidden">Derin</span>
                  <span className="hidden truncate sm:inline">Derin Analiz</span>
                </>
              ) : (
                <>
                  <Zap className="h-3.5 w-3.5 shrink-0 text-[#0066FF]" />
                  <span className="truncate sm:hidden">Anlık</span>
                  <span className="hidden truncate sm:inline">Anlık Yanıt</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleBuddyMode}
              className={`inline-flex min-h-[36px] w-full min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                isBuddyMode
                  ? "border-[#EC4899]/40 bg-[#EC4899]/10 text-[#BE185D] dark:border-pink-500/40 dark:bg-pink-500/15 dark:text-pink-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-400"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate sm:hidden">
                {isBuddyMode ? "Kanka" : "Standart"}
              </span>
              <span className="hidden truncate sm:inline">
                {isBuddyMode ? "Kanka Modu" : "Standart Mod"}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleAutoSpeak}
              className={`inline-flex min-h-[36px] w-full min-w-0 items-center justify-center gap-1 rounded-xl border px-1.5 text-[11px] font-semibold transition-colors sm:gap-1.5 sm:px-2.5 sm:text-xs ${
                autoSpeak
                  ? "border-[#0066FF]/40 bg-[#0066FF]/10 text-[#0052CC] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300"
                  : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-400"
              }`}
            >
              {autoSpeak ? (
                <>
                  <Volume2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate sm:hidden">Ses Açık</span>
                  <span className="hidden truncate sm:inline">Sesli Açık</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate sm:hidden">Sesli</span>
                  <span className="hidden truncate sm:inline">Sesli Yanıt</span>
                </>
              )}
            </button>
          </div>

          {/* Input container — starting row inline like ChatGPT, buttons pinned at top as text grows downward */}
          <div
            ref={emojiPickerRef}
            className="relative flex w-full min-w-0 max-w-full items-start gap-0.5 rounded-2xl border border-slate-200 bg-[#EEF3FF] p-1.5 transition-colors focus-within:border-[#0066FF] focus-within:bg-[#F5F8FF] sm:gap-1 dark:border-slate-800 dark:bg-[#0E1426] dark:focus-within:border-[#0066FF] dark:focus-within:bg-[#121A32]"
          >
            {emojiPickerOpen && (
              <div
                role="dialog"
                aria-label="Emoji seçici"
                className="absolute bottom-full left-0 z-30 mb-2 w-72 max-w-[calc(100vw-24px)] rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xl shadow-slate-900/10 dark:border-slate-700 dark:bg-[#0E1426] dark:shadow-black/40"
              >
                <div className="mb-1.5 flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Emoji Ekle
                  </span>
                  <button
                    type="button"
                    onClick={() => setEmojiPickerOpen(false)}
                    aria-label="Emoji penceresini kapat"
                    className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {CHAT_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => insertEmojiAtCursor(emoji)}
                      className="flex h-8 w-8 items-center justify-center rounded-lg text-lg transition-transform hover:scale-110 hover:bg-slate-100 active:scale-95 dark:hover:bg-slate-800"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <input
              ref={photoInputRef}
              type="file"
              multiple
              accept="image/*"
              onChange={handleFileChange}
              className="hidden"
            />

            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              disabled={userPhotoRemaining <= 0}
              aria-label="Fotoğraf gönder"
              title={
                userPhotoRemaining > 0
                  ? `Fotoğraf gönder (kalan ${userPhotoRemaining}/${photoQuota.userDailyLimit})`
                  : "Günlük 10 fotoğraf gönderme limiti doldu"
              }
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-xl text-slate-500 transition-colors hover:bg-slate-200/70 hover:text-[#EC4899] disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <ImagePlus className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
            </button>

            <button
              type="button"
              onClick={() => setEmojiPickerOpen((prev) => !prev)}
              aria-label="Emoji ekle"
              aria-expanded={emojiPickerOpen}
              title="Emoji ekle"
              className={`flex h-9 w-8 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-10 sm:w-10 ${
                emojiPickerOpen
                  ? "bg-[#EC4899]/15 text-[#EC4899]"
                  : "text-slate-500 hover:bg-slate-200/70 hover:text-[#EC4899] dark:text-slate-400 dark:hover:bg-slate-800"
              }`}
            >
              <Smile className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
            </button>

            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              enterKeyHint="send"
              placeholder="Pera'ya yaz"
              className="pera-chat-textarea max-h-[240px] min-h-[36px] min-w-0 flex-1 resize-none appearance-none overscroll-contain border-0 bg-transparent px-1 py-1.5 text-[16px] leading-[24px] text-slate-900 placeholder-slate-400 shadow-none ring-0 outline-none focus:ring-0 focus:outline-none sm:min-h-[40px] sm:py-2 sm:text-[15px] dark:text-white dark:placeholder-slate-500"
            />

            {speechSupported && (
              <button
                type="button"
                onClick={toggleVoiceInput}
                aria-label={isListening ? "Sesli girişi durdur" : "Sesle yaz"}
                className={`flex h-9 w-8 shrink-0 items-center justify-center rounded-xl transition-colors sm:h-10 sm:w-10 ${
                  isListening
                    ? "bg-[#EC4899]/15 text-[#EC4899]"
                    : "text-slate-500 hover:bg-slate-200/70 hover:text-[#0066FF] dark:text-slate-400 dark:hover:bg-slate-800"
                }`}
              >
                {isListening ? (
                  <MicOff className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                ) : (
                  <Mic className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
                )}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenVoiceAssistant}
              aria-label="Sesli Sohbet Başlat"
              title="Sesli Sohbet (Konuş & Dinle)"
              className="flex h-9 w-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#7C3AED]/30 bg-[#7C3AED]/10 text-xs font-semibold text-[#6D28D9] transition-colors hover:bg-[#7C3AED]/20 sm:h-10 sm:w-auto sm:px-3 dark:border-purple-500/40 dark:bg-purple-500/15 dark:text-purple-300"
            >
              <AudioLines className="h-4 w-4" />
              <span className="hidden sm:inline">Sesli Konuş</span>
            </button>

            {isStreaming ? (
              <button
                type="button"
                onClick={onStopStreaming}
                aria-label="Yanıtı durdur"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-900 text-white transition-transform active:scale-95 sm:h-10 sm:w-10 dark:bg-white dark:text-slate-900"
              >
                <Square className="h-4 w-4 fill-current" />
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() && attachments.length === 0}
                aria-label="Gönder"
                className="pera-gradient-bg flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white shadow-sm transition-all hover:opacity-95 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 sm:h-10 sm:w-10"
              >
                <ArrowUp className="h-[18px] w-[18px] sm:h-5 sm:w-5" />
              </button>
            )}
          </div>
        </form>
      </div>
    );
  }
);

ChatComposer.displayName = "ChatComposer";
