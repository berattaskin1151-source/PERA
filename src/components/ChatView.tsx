import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  AlertCircle,
  Brain,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Square,
  Volume2,
  X,
} from "lucide-react";
import type {
  AttachmentItem,
  ChatMessage,
  PeraImageItem,
  PhotoQuotaState,
  RecommendationCard,
  SpeedMode,
  UserProfile,
} from "../types/pera";
import { ChatComposer } from "./ChatComposer";

interface ChatViewProps {
  messages: ChatMessage[];
  isStreaming: boolean;
  webSearch: boolean;
  speedMode: SpeedMode;
  autoSpeak: boolean;
  speakingMessageId: string | null;
  loadingSpeechId: string | null;
  userProfile: UserProfile;
  recommendations: RecommendationCard[];
  photoQuota: PhotoQuotaState;
  onToggleWebSearch: () => void;
  onToggleSpeedMode: () => void;
  onToggleBuddyMode: () => void;
  onToggleAutoSpeak: () => void;
  onSpeakMessage: (id: string, text: string) => void;
  onStopSpeaking: () => void;
  onOpenVoiceAssistant: () => void;
  onSendMessage: (text: string, attachments: AttachmentItem[]) => void;
  onStopStreaming: () => void;
  initialDraft?: string;
  onConsumeInitialDraft?: () => void;
}

const STARTER_PROMPTS = [
  {
    kicker: "Yazılım · Robotik Kodlama",
    title: "ESP32/Arduino ile PID kontrollü otonom robot kodu ve devresi tasarla",
    prompt:
      "Kanka, ESP32 veya Arduino kullanarak ultrasonik ve IMU sensörlü, PID kontrollü engelden kaçan otonom robot için pin bağlantısını, algoritmayı ve eksiksiz C++ kodunu yaz.",
    accent: "blue",
  },
  {
    kicker: "Etik Hacker'lık · Siber Güvenlik",
    title: "OWASP Top 10 açıklarını, ağ güvenliğini ve nasıl kapatıldıklarını anlat",
    prompt:
      "Kanka, etik hacker'lık ve siber güvenlik açısından SQL Injection, XSS ve SSRF açıklarının teknik olarak nasıl oluştuğunu, Wireshark/Nmap mantığını ve güvenli kodla nasıl kapatıldığını örnekle anlat.",
    accent: "purple",
  },
  {
    kicker: "Tarih · Diller · Miğferler",
    title: "Fetihleri, büyük devletlerin miğferlerini anlat ve Google'dan fotoğraf bul",
    prompt:
      "Kanka, Osmanlı tolgalarından Roma miğferlerine kadar tarihî miğferleri ve büyük fetih tarihlerini özetle; ayrıca Google'dan Osmanlı miğferi fotoğrafı bul.",
    accent: "pink",
  },
];

const REMARK_PLUGINS = [remarkGfm];

function getSourceHostLabel(rawUrl?: string): string {
  if (!rawUrl) return "Web Kaynağı";
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, "");
  } catch {
    return "Web Kaynağı";
  }
}

interface WebImageCardProps {
  img: PeraImageItem;
  onZoom: (img: PeraImageItem) => void;
  onDownload: (img: PeraImageItem) => void;
}

const WebImageCard: React.FC<WebImageCardProps> = React.memo(
  ({ img, onZoom, onDownload }) => {
    const [imgState, setImgState] = useState<"loading" | "loaded" | "error">(
      "loading"
    );
    const [activeSrc, setActiveSrc] = useState<string>(img.url);
    const resolvedSource = img.sourceUrl || img.url;
    const sourceLabel = getSourceHostLabel(resolvedSource);

    const handleImageError = () => {
      if (img.thumbnailUrl && activeSrc !== img.thumbnailUrl) {
        setActiveSrc(img.thumbnailUrl);
        setImgState("loading");
        return;
      }
      setImgState("error");
    };

    return (
      <div className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFF] dark:border-slate-800 dark:bg-[#0B1020]">
        <div className="relative min-h-[190px] w-full overflow-hidden bg-slate-100 dark:bg-slate-900">
          {imgState === "loading" && (
            <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0066FF]/10 via-[#7C3AED]/10 to-[#EC4899]/10 animate-pulse">
              <Loader2 className="h-6 w-6 animate-spin text-[#0066FF]" />
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Görsel yükleniyor...
              </span>
            </div>
          )}

          {imgState === "error" ? (
            <div className="flex h-[190px] flex-col items-center justify-center gap-2 px-4 text-center text-xs text-slate-500 dark:text-slate-400">
              <AlertCircle className="h-5 w-5 text-amber-500" />
              <span>Görsel doğrudan önizlenemedi; kaynaktan açabilirsiniz.</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onZoom({ ...img, url: activeSrc })}
              className="block w-full overflow-hidden text-left"
              aria-label={`${img.title} görselini büyüt`}
            >
              <img
                src={activeSrc}
                alt={img.title}
                referrerPolicy="no-referrer"
                onLoad={() => setImgState("loaded")}
                onError={handleImageError}
                className={`max-h-[340px] w-full object-cover transition-all duration-300 group-hover:scale-[1.02] ${
                  imgState === "loaded" ? "opacity-100" : "opacity-0"
                }`}
              />
            </button>
          )}
        </div>

        <div className="space-y-1.5 px-3 py-2.5 text-xs">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <span className="font-semibold text-[#0066FF] dark:text-blue-400">
                Web Görseli
              </span>
              <p className="truncate text-[12px] font-medium text-slate-800 dark:text-slate-200">
                {img.title}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDownload(img)}
              aria-label="Görseli indir"
              className="flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-semibold text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              <Download className="h-3.5 w-3.5" />
              <span>İndir</span>
            </button>
          </div>

          <a
            href={resolvedSource}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-white px-2 py-1 text-[11px] font-medium text-[#0052CC] ring-1 ring-slate-200/80 transition-colors hover:bg-[#0066FF]/5 hover:ring-[#0066FF]/40 dark:bg-slate-900 dark:text-blue-300 dark:ring-slate-800"
          >
            <ExternalLink className="h-3 w-3 shrink-0" />
            <span className="truncate">Kaynak: {sourceLabel}</span>
          </a>
        </div>
      </div>
    );
  }
);

WebImageCard.displayName = "WebImageCard";

const MarkdownBlock = React.memo(({ text }: { text: string }) => (
  <div className="pera-prose text-slate-800 dark:text-slate-200">
    <ReactMarkdown remarkPlugins={REMARK_PLUGINS}>{text}</ReactMarkdown>
  </div>
));

MarkdownBlock.displayName = "MarkdownBlock";

interface MessageItemProps {
  msg: ChatMessage;
  webSearch: boolean;
  isSpeaking: boolean;
  isLoadingSpeech: boolean;
  isCopied: boolean;
  thoughtExpanded: boolean;
  onToggleThought: (id: string, currentlyOpen: boolean) => void;
  onSpeakMessage: (id: string, text: string) => void;
  onStopSpeaking: () => void;
  onCopyMessage: (id: string, text: string) => void;
  onZoomImage: (img: PeraImageItem) => void;
  onDownloadImage: (img: PeraImageItem) => void;
}

const MessageItem: React.FC<MessageItemProps> = React.memo(
  ({
    msg,
    webSearch,
    isSpeaking,
    isLoadingSpeech,
    isCopied,
    thoughtExpanded,
    onToggleThought,
    onSpeakMessage,
    onStopSpeaking,
    onCopyMessage,
    onZoomImage,
    onDownloadImage,
  }) => {
    const isUser = msg.role === "user";

    return (
      <div className={`flex w-full ${isUser ? "justify-end" : "justify-start"}`}>
        {isUser ? (
          <div className="max-w-[88%] min-w-0 space-y-2 sm:max-w-[78%]">
            {msg.attachments && msg.attachments.length > 0 && (
              <div className="flex flex-wrap justify-end gap-2">
                {msg.attachments.map((file) => (
                  <div
                    key={file.id}
                    className="flex max-w-full items-center gap-2 rounded-xl border border-[#0066FF]/20 bg-[#F2F6FF] px-3 py-2 text-xs text-slate-800 dark:border-blue-500/30 dark:bg-blue-950/40 dark:text-slate-200"
                  >
                    {file.previewUrl ? (
                      <img
                        src={file.previewUrl}
                        alt={file.name}
                        className="h-8 w-8 rounded-lg object-cover"
                      />
                    ) : (
                      <FileText className="h-4 w-4 shrink-0 text-[#7C3AED]" />
                    )}
                    <div className="max-w-[160px] truncate font-medium">
                      {file.name}
                    </div>
                  </div>
                ))}
              </div>
            )}
            {msg.text && (
              <div className="rounded-2xl rounded-tr-sm bg-[#0066FF] px-4 py-3 text-[15px] leading-relaxed text-white shadow-sm">
                <p className="whitespace-pre-wrap break-words">{msg.text}</p>
              </div>
            )}
          </div>
        ) : (
          <div className="w-full min-w-0 max-w-full overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:p-5 dark:border-slate-800 dark:bg-[#0E1426]">
            <div className="mb-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <img
                  src="/assets/aistudio/file_00000000699482108da9909aedb54213_b3a13a15.png"
                  alt="Pera"
                  referrerPolicy="no-referrer"
                  className="h-6 w-6 rounded-lg object-cover"
                />
                <span className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  Pera
                </span>
                {msg.sources && msg.sources.length > 0 && (
                  <>
                    <span
                      aria-hidden="true"
                      className="text-slate-300 dark:text-slate-700"
                    >
                      ·
                    </span>
                    <span className="text-xs font-medium text-[#0066FF] dark:text-blue-400">
                      Web Kaynaklı
                    </span>
                  </>
                )}
              </div>

              {msg.text && !msg.error && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (isSpeaking) {
                        onStopSpeaking();
                      } else {
                        onSpeakMessage(msg.id, msg.text);
                      }
                    }}
                    aria-label={
                      isSpeaking ? "Seslendirmeyi durdur" : "Yanıtı sesli dinle"
                    }
                    className={`inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium transition-colors ${
                      isSpeaking
                        ? "bg-[#EC4899]/10 text-[#BE185D] dark:bg-pink-500/20 dark:text-pink-300"
                        : "text-slate-500 hover:bg-slate-100 hover:text-[#0066FF] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-blue-300"
                    }`}
                  >
                    {isLoadingSpeech ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span className="hidden sm:inline">Hazırlanıyor</span>
                      </>
                    ) : isSpeaking ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        <span>Durdur</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Dinle</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onCopyMessage(msg.id, msg.text)}
                    aria-label="Yanıtı kopyala"
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-lg px-2 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                  >
                    {isCopied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#0066FF]" />
                        <span>Kopyalandı</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">Kopyala</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {msg.thought && (
              <div className="mb-3 rounded-xl border border-slate-200/80 bg-[#F8FAFF] dark:border-slate-800 dark:bg-[#0B1020]">
                <button
                  type="button"
                  onClick={() => onToggleThought(msg.id, thoughtExpanded)}
                  className="flex min-h-[40px] w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs font-semibold text-[#7C3AED] dark:text-purple-400"
                >
                  <span className="flex items-center gap-1.5">
                    <Brain className="h-3.5 w-3.5" />
                    <span>
                      {!msg.text
                        ? "Pera kendi başına düşünüyor..."
                        : "Pera'nın Düşünce Süreci"}
                    </span>
                  </span>
                  {thoughtExpanded ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {thoughtExpanded && (
                  <div className="border-t border-slate-200/70 px-3 py-2.5 text-xs leading-relaxed whitespace-pre-wrap text-slate-600 dark:border-slate-800 dark:text-slate-400">
                    {msg.thought}
                  </div>
                )}
              </div>
            )}

            {msg.imageSearching && (
              <div className="mb-3 space-y-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#0066FF] dark:text-blue-400">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {msg.imageSearchQuery
                      ? `"${msg.imageSearchQuery}" için web'den görseller aranıyor...`
                      : "Web'den görseller aranıyor ve yükleniyor..."}
                  </span>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  {[0, 1].map((idx) => (
                    <div
                      key={idx}
                      className="overflow-hidden rounded-2xl border border-slate-200/80 bg-[#F8FAFF] dark:border-slate-800 dark:bg-[#0B1020]"
                    >
                      <div className="flex h-[180px] items-center justify-center bg-gradient-to-br from-[#0066FF]/10 via-[#7C3AED]/10 to-[#EC4899]/10 animate-pulse">
                        <Loader2 className="h-6 w-6 animate-spin text-[#7C3AED]" />
                      </div>
                      <div className="space-y-2 p-3">
                        <div className="h-3 w-2/3 rounded bg-slate-200 animate-pulse dark:bg-slate-800" />
                        <div className="h-2.5 w-1/2 rounded bg-slate-200/80 animate-pulse dark:bg-slate-800/70" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {msg.images && msg.images.length > 0 && (
              <div
                className={`mb-3 grid gap-3 ${
                  msg.images.length > 1 ? "sm:grid-cols-2" : "grid-cols-1"
                }`}
              >
                {msg.images.map((img) => (
                  <WebImageCard
                    key={img.id}
                    img={img}
                    onZoom={onZoomImage}
                    onDownload={onDownloadImage}
                  />
                ))}
              </div>
            )}

            {msg.error ? (
              <div className="flex items-start gap-2.5 rounded-xl bg-rose-50 p-3 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{msg.text}</span>
              </div>
            ) : msg.text ? (
              <MarkdownBlock text={msg.text} />
            ) : (
              <div className="flex items-center gap-2 py-1 text-sm text-slate-500 dark:text-slate-400">
                <Loader2 className="h-4 w-4 animate-spin text-[#0066FF]" />
                <span>
                  {msg.imageSearching
                    ? "Web görselleri getiriliyor..."
                    : msg.thought
                    ? "Düşünceler sentezleniyor..."
                    : msg.images && msg.images.length > 0
                    ? "Görsel açıklaması hazırlanıyor..."
                    : webSearch
                    ? "Web kontrol ediliyor ve düşünülüyor..."
                    : "Pera düşünüyor..."}
                </span>
              </div>
            )}

            {msg.sources && msg.sources.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  Web Kaynakları
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {msg.sources.map((src) => (
                    <a
                      key={src.uri}
                      href={src.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50/80 px-3 py-2 text-xs text-slate-700 transition-colors hover:border-[#0066FF]/40 hover:text-[#0066FF] dark:border-slate-800 dark:bg-slate-900/70 dark:text-slate-300 dark:hover:border-blue-500/40 dark:hover:text-blue-300"
                    >
                      <span className="truncate font-medium">{src.title}</span>
                      <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    );
  }
);

MessageItem.displayName = "MessageItem";

export const ChatView: React.FC<ChatViewProps> = ({
  messages,
  isStreaming,
  webSearch,
  speedMode,
  autoSpeak,
  speakingMessageId,
  loadingSpeechId,
  userProfile,
  recommendations,
  photoQuota,
  onToggleWebSearch,
  onToggleSpeedMode,
  onToggleBuddyMode,
  onToggleAutoSpeak,
  onSpeakMessage,
  onStopSpeaking,
  onOpenVoiceAssistant,
  onSendMessage,
  onStopStreaming,
  initialDraft,
  onConsumeInitialDraft,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [expandedThoughts, setExpandedThoughts] = useState<Record<string, boolean>>({});
  const [logoFailed, setLogoFailed] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<PeraImageItem | null>(null);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const prevMessageCountRef = useRef<number>(messages.length);

  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const countIncreased = messages.length > prevMessageCountRef.current;
    prevMessageCountRef.current = messages.length;

    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    if (countIncreased || (isStreaming && distanceFromBottom < 180)) {
      container.scrollTop = container.scrollHeight;
    }
  }, [messages, isStreaming]);

  const copyMessage = useCallback(async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked
    }
  }, []);

  const toggleThought = useCallback((id: string, currentlyOpen: boolean) => {
    setExpandedThoughts((prev) => ({
      ...prev,
      [id]: !currentlyOpen,
    }));
  }, []);

  const downloadImage = useCallback((img: PeraImageItem) => {
    const a = document.createElement("a");
    a.href = img.url;
    a.download = `${img.title.replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 32) || "pera-gorsel"}.jpg`;
    a.target = "_blank";
    a.rel = "noopener noreferrer";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }, []);

  const quickCards = useMemo(
    () =>
      recommendations.length >= 2
        ? recommendations.slice(0, 2).map((r) => ({
            kicker: r.category,
            title: r.title,
            prompt: r.prompt,
            accent: r.accent,
          }))
        : [],
    [recommendations]
  );

  const isBuddyMode = userProfile.tone.toLowerCase().includes("kanka");

  return (
    <div className="flex h-full min-h-0 min-w-0 max-w-full flex-1 flex-col overflow-x-hidden">
      {/* Scrollable conversation area */}
      <div
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden overscroll-y-contain bg-[#F7F9FF] px-3 py-5 sm:px-6 dark:bg-[#070A14]"
      >
        <div className="mx-auto flex w-full min-w-0 max-w-3xl flex-col gap-5">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center py-6 text-center sm:py-10">
              <div className="relative flex h-20 w-20 items-center justify-center overflow-hidden rounded-3xl bg-[#050816] shadow-lg shadow-[#0066FF]/15 ring-1 ring-slate-200 dark:ring-slate-800">
                {!logoFailed ? (
                  <img
                    src="/assets/aistudio/file_00000000699482108da9909aedb54213_b3a13a15.png"
                    alt="Pera AI Logo"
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

              {userProfile.name && (
                <p className="mt-4 text-xs font-semibold tracking-wide text-[#0066FF] dark:text-blue-400">
                  Merhaba {userProfile.name}
                </p>
              )}

              <h1
                className={`font-display text-balance text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl dark:text-white ${
                  userProfile.name ? "mt-1.5" : "mt-5"
                }`}
              >
                Pera kişisel asistanın, iyi eğlenceler!
              </h1>

              <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                Canlı web araması, görsel ve dosya analizi, sesli sohbet ve derin teknik
                bilgiyle her zaman yanında.
              </p>

              <div className="mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>Anlık Web</span>
                <span aria-hidden="true">·</span>
                <span>Web Görsel Arama</span>
                <span aria-hidden="true">·</span>
                <span>Sesli Sohbet</span>
                <span aria-hidden="true">·</span>
                <span>Dosya Analizi</span>
              </div>

              <div className="mt-7 grid w-full gap-3 text-left sm:grid-cols-3">
                {STARTER_PROMPTS.map((item) => {
                  const accentClass =
                    item.accent === "blue"
                      ? "text-[#0066FF] dark:text-blue-400"
                      : item.accent === "purple"
                      ? "text-[#7C3AED] dark:text-purple-400"
                      : "text-[#EC4899] dark:text-pink-400";
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => onSendMessage(item.prompt, [])}
                      className="group flex min-h-[112px] flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4 text-left transition-all hover:border-[#0066FF]/40 hover:shadow-md hover:shadow-[#0066FF]/5 dark:border-slate-800 dark:bg-[#0E1426] dark:hover:border-[#7C3AED]/50"
                    >
                      <span className={`text-xs font-semibold ${accentClass}`}>
                        {item.kicker}
                      </span>
                      <span className="mt-2 text-sm font-medium leading-snug text-slate-800 group-hover:text-slate-950 dark:text-slate-200 dark:group-hover:text-white">
                        {item.title}
                      </span>
                    </button>
                  );
                })}
              </div>

              {quickCards.length > 0 && (
                <div className="mt-6 w-full text-left">
                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      İlgi Alanlarınıza Özel Öneriler
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {quickCards.map((card) => (
                      <button
                        key={card.title}
                        type="button"
                        onClick={() => onSendMessage(card.prompt, [])}
                        className="flex flex-col rounded-2xl border border-slate-200/90 bg-[#F8FAFF] p-3.5 text-left transition-colors hover:border-[#EC4899]/40 hover:bg-white dark:border-slate-800 dark:bg-[#0B1020] dark:hover:border-pink-500/40"
                      >
                        <span className="text-xs font-semibold text-[#EC4899] dark:text-pink-400">
                          {card.kicker}
                        </span>
                        <span className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
                          {card.title}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            messages.map((msg) => (
              <MessageItem
                key={msg.id}
                msg={msg}
                webSearch={webSearch}
                isSpeaking={speakingMessageId === msg.id}
                isLoadingSpeech={loadingSpeechId === msg.id}
                isCopied={copiedId === msg.id}
                thoughtExpanded={expandedThoughts[msg.id] ?? !msg.text}
                onToggleThought={toggleThought}
                onSpeakMessage={onSpeakMessage}
                onStopSpeaking={onStopSpeaking}
                onCopyMessage={copyMessage}
                onZoomImage={setLightboxImage}
                onDownloadImage={downloadImage}
              />
            ))
          )}
        </div>
      </div>

      {/* Isolated Bottom Composer — keystrokes only update this small tree */}
      <ChatComposer
        isStreaming={isStreaming}
        webSearch={webSearch}
        speedMode={speedMode}
        autoSpeak={autoSpeak}
        isBuddyMode={isBuddyMode}
        photoQuota={photoQuota}
        onToggleWebSearch={onToggleWebSearch}
        onToggleSpeedMode={onToggleSpeedMode}
        onToggleBuddyMode={onToggleBuddyMode}
        onToggleAutoSpeak={onToggleAutoSpeak}
        onOpenVoiceAssistant={onOpenVoiceAssistant}
        onSendMessage={onSendMessage}
        onStopStreaming={onStopStreaming}
        initialDraft={initialDraft}
        onConsumeInitialDraft={onConsumeInitialDraft}
      />

      {lightboxImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImage(null)}
        >
          <div
            className="relative flex max-h-[90vh] max-w-3xl flex-col overflow-hidden rounded-3xl border border-slate-800 bg-[#0B0F1D] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImage.url}
              alt={lightboxImage.title}
              referrerPolicy="no-referrer"
              className="max-h-[75vh] w-auto object-contain"
            />
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 px-4 py-3 text-xs text-slate-200">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{lightboxImage.title}</p>
                <a
                  href={lightboxImage.sourceUrl || lightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-blue-400 hover:underline"
                >
                  <ExternalLink className="h-3 w-3" />
                  <span>
                    Kaynak: {getSourceHostLabel(lightboxImage.sourceUrl || lightboxImage.url)}
                  </span>
                </a>
              </div>
              <div className="flex items-center gap-2">
                <a
                  href={lightboxImage.sourceUrl || lightboxImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 font-semibold text-slate-200 hover:border-blue-500"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Kaynağa Git</span>
                </a>
                <button
                  type="button"
                  onClick={() => downloadImage(lightboxImage)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0066FF] px-3 font-semibold text-white"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>İndir</span>
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxImage(null)}
                  aria-label="Önizlemeyi kapat"
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-800 text-slate-300"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
