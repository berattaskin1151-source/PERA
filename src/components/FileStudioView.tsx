import React, { useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileCode2,
  FileImage,
  FileText,
  Globe,
  Lightbulb,
  Loader2,
  Scale,
  SearchCheck,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UploadCloud,
} from "lucide-react";
import type {
  AttachmentItem,
  DecisionAnalysisResult,
  FileAnalysisResult,
  MemoryItem,
  SiteRiskReport,
  StudioSubTab,
  UserProfile,
} from "../types/pera";
import { formatFileSize, processSelectedFiles } from "../utils/fileReader";

interface FileStudioViewProps {
  userProfile: UserProfile;
  memories: MemoryItem[];
  initialTab?: StudioSubTab;
  onContinueInChat: (prompt: string, files: AttachmentItem[]) => void;
}

type AnalysisMode = "vision" | "summary" | "deep" | "risks" | "custom";

const MODES: Array<{ id: AnalysisMode; label: string; desc: string }> = [
  {
    id: "vision",
    label: "Görsel Algılama",
    desc: "Fotoğraf, ekran görüntüsü, grafik ve tablolar",
  },
  {
    id: "summary",
    label: "Özet Çıkar",
    desc: "Hızlı yönetici özeti ve temel bulgular",
  },
  {
    id: "deep",
    label: "Derin Analiz",
    desc: "Yapısal veri, kod ve argüman incelemesi",
  },
  {
    id: "risks",
    label: "Risk & Fırsat",
    desc: "Hatalar, tutarsızlıklar ve iyileştirmeler",
  },
  {
    id: "custom",
    label: "Özel Komut",
    desc: "Kendi özel sorunuzla analiz edin",
  },
];

export const FileStudioView: React.FC<FileStudioViewProps> = ({
  userProfile,
  memories,
  initialTab = "vision",
  onContinueInChat,
}) => {
  const [subTab, setSubTab] = useState<StudioSubTab>(initialTab);

  // Vision & File state
  const [files, setFiles] = useState<AttachmentItem[]>([]);
  const [mode, setMode] = useState<AnalysisMode>("vision");
  const [customPrompt, setCustomPrompt] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [fileResult, setFileResult] = useState<FileAnalysisResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  // Site Risk state
  const [siteUrl, setSiteUrl] = useState("");
  const [siteLoading, setSiteLoading] = useState(false);
  const [siteError, setSiteError] = useState<string | null>(null);
  const [siteReport, setSiteReport] = useState<SiteRiskReport | null>(null);

  // Decision Analysis state
  const [ideaText, setIdeaText] = useState("");
  const [ideaCriteria, setIdeaCriteria] = useState("");
  const [decisionLoading, setDecisionLoading] = useState(false);
  const [decisionError, setDecisionError] = useState<string | null>(null);
  const [decisionResult, setDecisionResult] =
    useState<DecisionAnalysisResult | null>(null);

  const handleFiles = async (fileList: FileList | File[]) => {
    setFileError(null);
    const { items, errors } = await processSelectedFiles(fileList);
    if (errors.length > 0) setFileError(errors[0]);
    if (items.length > 0) {
      setFiles((prev) => [...prev, ...items]);
      setFileResult(null);
    }
  };

  const handleAnalyzeFiles = async () => {
    if (files.length === 0) {
      setFileError("Lütfen önce analiz edilecek bir görsel veya dosya seçin.");
      return;
    }
    setFileError(null);
    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/pera/analyze-file", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          attachments: files.map((f) => ({
            name: f.name,
            mimeType: f.mimeType,
            size: f.size,
            base64: f.base64,
            textContent: f.textContent,
          })),
          mode,
          customPrompt,
          userProfile,
          memories,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Analiz başarısız oldu.");
      setFileResult(data.analysis as FileAnalysisResult);
    } catch (err) {
      setFileError(
        err instanceof Error ? err.message : "Beklenmeyen bir hata oluştu."
      );
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleAnalyzeSite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!siteUrl.trim()) return;
    setSiteError(null);
    setSiteLoading(true);
    try {
      const res = await fetch("/api/pera/analyze-site", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: siteUrl.trim(), userProfile, memories }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Site analizi başarısız oldu.");
      setSiteReport(data.report as SiteRiskReport);
    } catch (err) {
      setSiteError(
        err instanceof Error ? err.message : "Site analizi sırasında hata oluştu."
      );
    } finally {
      setSiteLoading(false);
    }
  };

  const handleDecisionAnalyze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ideaText.trim()) return;
    setDecisionError(null);
    setDecisionLoading(true);
    try {
      const res = await fetch("/api/pera/decision-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ideaText,
          criteria: ideaCriteria,
          userProfile,
          memories,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Karar analizi başarısız oldu.");
      setDecisionResult(data.decision as DecisionAnalysisResult);
    } catch (err) {
      setDecisionError(
        err instanceof Error ? err.message : "Karar analizi sırasında hata oluştu."
      );
    } finally {
      setDecisionLoading(false);
    }
  };

  const renderFileIcon = (mime: string) => {
    if (mime.startsWith("image/")) {
      return <FileImage className="h-5 w-5 text-[#EC4899]" />;
    }
    if (
      mime.includes("json") ||
      mime.includes("javascript") ||
      mime.includes("text/")
    ) {
      return <FileCode2 className="h-5 w-5 text-[#0066FF]" />;
    }
    return <FileText className="h-5 w-5 text-[#7C3AED]" />;
  };

  const getRiskDisplay = (level: SiteRiskReport["riskLevel"]) => {
    if (level === "Düşük") {
      return {
        cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-900",
        label: "Düşük Risk Göstergesi",
      };
    }
    if (level === "Orta") {
      return {
        cls: "bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-900",
        label: "Orta Risk / Dikkatli Olun",
      };
    }
    if (level === "Yüksek") {
      return {
        cls: "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900",
        label: "Yüksek Risk / Şüpheli",
      };
    }
    return {
      cls: "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
      label: "Belirsiz / Yetersiz Veri",
    };
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              PERA Analiz Merkezi
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Görsel algılama, belge inceleme, web sitesi güvenlik analizi ve 6
              adımlı karar değerlendirme araçları.
            </p>
          </div>

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setSubTab("vision")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                subTab === "vision"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <Eye className="h-3.5 w-3.5 text-[#7C3AED]" />
              <span>Görsel &amp; Dosya</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("site-risk")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                subTab === "site-risk"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5 text-[#0066FF]" />
              <span>Site Güvenliği</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab("decision")}
              className={`inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-xs font-semibold transition-colors ${
                subTab === "decision"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              <Scale className="h-3.5 w-3.5 text-[#EC4899]" />
              <span>Karar Sistemi</span>
            </button>
          </div>
        </div>

        {/* TAB 1: PERA VISION & FILE INTELLIGENCE */}
        {subTab === "vision" && (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-5 lg:col-span-5">
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragging(false);
                  if (e.dataTransfer.files.length > 0) {
                    handleFiles(e.dataTransfer.files);
                  }
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-6 text-center transition-colors ${
                  isDragging
                    ? "border-[#7C3AED] bg-[#7C3AED]/5"
                    : "border-slate-200 bg-[#F8FAFF] hover:border-[#0066FF]/50 dark:border-slate-800 dark:bg-[#0E1426]"
                }`}
              >
                <input
                  ref={inputRef}
                  type="file"
                  multiple
                  accept=".pdf,.txt,.md,.csv,.json,.js,.jsx,.ts,.tsx,.py,.kt,.java,.html,.css,.xml,.log,image/*,audio/*"
                  onChange={(e) => {
                    if (e.target.files) handleFiles(e.target.files);
                    e.target.value = "";
                  }}
                  className="hidden"
                />
                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={(e) => {
                    if (e.target.files) handleFiles(e.target.files);
                    e.target.value = "";
                  }}
                  className="hidden"
                />

                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED]/10 text-[#7C3AED] dark:bg-purple-500/20 dark:text-purple-300">
                  <UploadCloud className="h-6 w-6" />
                </div>
                <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                  Fotoğraf, ekran görüntüsü veya belge yükleyin
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Fotoğraf · Ekran Görüntüsü · Grafik/Tablo · PDF · Kod
                </p>
                <div className="mt-4 flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => inputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-800 shadow-xs hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    Dosya Seç
                  </button>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#EC4899]/30 bg-[#EC4899]/10 px-4 py-2 text-xs font-semibold text-[#BE185D] hover:bg-[#EC4899]/20 dark:text-pink-300"
                  >
                    <Camera className="h-4 w-4" />
                    <span>Kamera</span>
                  </button>
                </div>
              </div>

              {files.length > 0 && (
                <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0E1426]">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Seçili Öğeler ({files.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setFiles([]);
                        setFileResult(null);
                      }}
                      className="text-xs font-medium text-slate-500 hover:text-rose-600"
                    >
                      Temizle
                    </button>
                  </div>

                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {files.map((file) => (
                      <div
                        key={file.id}
                        className="flex min-h-[52px] items-center justify-between gap-3 py-2"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          {file.previewUrl ? (
                            <img
                              src={file.previewUrl}
                              alt={file.name}
                              className="h-10 w-10 shrink-0 rounded-lg object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800">
                              {renderFileIcon(file.mimeType)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                              {file.name}
                            </p>
                            <p className="tabular-nums text-xs text-slate-500 dark:text-slate-400">
                              {formatFileSize(file.size)} ·{" "}
                              {file.mimeType || "dosya"}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setFiles((prev) =>
                              prev.filter((f) => f.id !== file.id)
                            )
                          }
                          aria-label={`${file.name} sil`}
                          className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0E1426]">
                <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  İnceleme Modu
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {MODES.map((m) => {
                    const active = mode === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setMode(m.id)}
                        className={`min-h-[56px] rounded-xl border p-3 text-left transition-colors ${
                          active
                            ? "border-[#7C3AED] bg-[#7C3AED]/10 dark:border-purple-400 dark:bg-purple-500/20"
                            : "border-slate-200 bg-slate-50/70 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
                        }`}
                      >
                        <div
                          className={`text-xs font-bold ${
                            active
                              ? "text-[#6D28D9] dark:text-purple-200"
                              : "text-slate-800 dark:text-slate-200"
                          }`}
                        >
                          {m.label}
                        </div>
                        <div className="mt-0.5 line-clamp-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {m.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label
                    htmlFor="custom-file-note"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                  >
                    {mode === "custom"
                      ? "Analiz Sorunuz"
                      : "Görsel / Dosya Hakkında Özel Soru (İsteğe bağlı)"}
                  </label>
                  <textarea
                    id="custom-file-note"
                    rows={2}
                    value={customPrompt}
                    onChange={(e) => setCustomPrompt(e.target.value)}
                    placeholder="Örn. Bu grafikteki düşüş trendini açıkla veya ekran görüntüsündeki hatayı bul..."
                    className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900 outline-none focus:border-[#7C3AED] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                  />
                </div>

                {fileError && (
                  <div className="flex items-start gap-2 rounded-xl bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{fileError}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={isAnalyzing || files.length === 0}
                  onClick={handleAnalyzeFiles}
                  className="pera-gradient-bg flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {isAnalyzing ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Analiz Ediliyor...</span>
                    </>
                  ) : (
                    <>
                      <SearchCheck className="h-4 w-4" />
                      <span>Görseli / Dosyayı Analiz Et</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              {fileResult ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 dark:border-slate-800 dark:bg-[#0E1426]">
                    <p className="text-xs font-semibold text-[#7C3AED] dark:text-purple-400">
                      {fileResult.fileTypeSummary}
                    </p>
                    <h2 className="font-display mt-1 text-xl font-bold text-slate-900 dark:text-white">
                      {fileResult.title}
                    </h2>
                    <p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                      {fileResult.executiveSummary}
                    </p>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <ShieldAlert className="h-4 w-4 text-[#0066FF]" />
                        <span>Tespitler &amp; Bulgular</span>
                      </div>
                      <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                        {fileResult.keyFindings.map((finding, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="tabular-nums mt-0.5 text-xs font-bold text-[#0066FF]">
                              {String(idx + 1).padStart(2, "0")}.
                            </span>
                            <span>{finding}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                      <div className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-white">
                        <CheckCircle2 className="h-4 w-4 text-[#EC4899]" />
                        <span>Önerilen Adımlar</span>
                      </div>
                      <ul className="mt-3 space-y-2.5 text-sm text-slate-700 dark:text-slate-300">
                        {fileResult.actionItems.map((action, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="tabular-nums mt-0.5 text-xs font-bold text-[#EC4899]">
                              {String(idx + 1).padStart(2, "0")}.
                            </span>
                            <span>{action}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-5 dark:border-slate-800 dark:bg-[#0B1020]">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Sohbette Devam Et
                    </p>
                    <div className="mt-3 flex flex-col gap-2">
                      {fileResult.followUpQuestions.map((q, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onContinueInChat(q, files)}
                          className="flex min-h-[44px] items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-left text-sm font-medium text-slate-800 transition-colors hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-200"
                        >
                          <span>{q}</span>
                          <ArrowRight className="h-4 w-4 shrink-0 text-[#0066FF]" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex h-full min-h-[320px] flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#0E1426]">
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0066FF]/10 text-[#0066FF] dark:bg-blue-500/15 dark:text-blue-400">
                    <Eye className="h-7 w-7" />
                  </div>
                  <h3 className="font-display mt-4 text-lg font-bold text-slate-900 dark:text-white">
                    PERA Vision &amp; Dosya Raporu
                  </h3>
                  <p className="mt-2 max-w-md text-sm text-slate-500 dark:text-slate-400">
                    Fotoğraf, ekran görüntüsü, grafik, PDF ya da kod dosyası
                    yükleyin; Pera nesneleri tanımlayıp verileri yorumlasın.
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: WEBSITE FRAUD & RISK ANALYSIS */}
        {subTab === "site-risk" && (
          <div className="space-y-6">
            <form
              onSubmit={handleAnalyzeSite}
              className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]"
            >
              <label
                htmlFor="site-url-input"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
              >
                İncelenecek Web Sitesi Adresi (URL)
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id="site-url-input"
                  type="text"
                  value={siteUrl}
                  onChange={(e) => setSiteUrl(e.target.value)}
                  placeholder="Örn. https://ornek-magaza.com"
                  className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[#0066FF] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={siteLoading || !siteUrl.trim()}
                  className="pera-gradient-bg inline-flex min-h-[44px] items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-2.5 text-xs font-semibold text-white disabled:opacity-45"
                >
                  {siteLoading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Web Araştırılıyor...</span>
                    </>
                  ) : (
                    <>
                      <Globe className="h-4 w-4" />
                      <span>Güvenlik &amp; Risk Analizi Yap</span>
                    </>
                  )}
                </button>
              </div>
              {siteError && (
                <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
                  {siteError}
                </p>
              )}
            </form>

            {siteReport && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0E1426]">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Alan Adı · {siteReport.hostname}
                      </p>
                      <h2 className="font-display mt-0.5 text-xl font-bold text-slate-900 dark:text-white">
                        {siteReport.url}
                      </h2>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-1.5 text-xs font-bold ${
                        getRiskDisplay(siteReport.riskLevel).cls
                      }`}
                    >
                      <ShieldCheck className="h-4 w-4" />
                      <span>{getRiskDisplay(siteReport.riskLevel).label}</span>
                    </span>
                  </div>

                  <p className="mt-4 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {siteReport.summary}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                      Alan Adı &amp; Şirket Bulguları
                    </h3>
                    <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {siteReport.domainAndCompanyFindings.length > 0 ? (
                        siteReport.domainAndCompanyFindings.map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))
                      ) : (
                        <li>• Doğrulanabilir şirket kaydı sınırlı.</li>
                      )}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <h3 className="text-sm font-bold text-emerald-700 dark:text-emerald-400">
                      Güven Göstergeleri
                    </h3>
                    <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {siteReport.trustSignals.length > 0 ? (
                        siteReport.trustSignals.map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))
                      ) : (
                        <li>• Belirgin olumlu gösterge tespit edilmedi.</li>
                      )}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <h3 className="text-sm font-bold text-rose-700 dark:text-rose-400">
                      Risk &amp; Uyarı İşaretleri
                    </h3>
                    <ul className="mt-3 space-y-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      {siteReport.redFlags.length > 0 ? (
                        siteReport.redFlags.map((item, i) => (
                          <li key={i}>• {item}</li>
                        ))
                      ) : (
                        <li>• Belirgin dolandırıcılık sinyali görülmedi.</li>
                      )}
                    </ul>
                  </div>
                </div>

                <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
                  <p className="font-semibold">Tavsiye: {siteReport.recommendation}</p>
                  <p className="mt-1 opacity-90">{siteReport.disclaimer}</p>
                </div>

                {siteReport.sources.length > 0 && (
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                      İncelenen Bağımsız Web Kaynakları
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      {siteReport.sources.map((src) => (
                        <a
                          key={src.uri}
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex min-h-[44px] items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-3 text-xs font-medium text-slate-700 hover:border-[#0066FF] hover:text-[#0066FF] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                        >
                          <span className="truncate">{src.title}</span>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: 6-STEP PROJECT & DECISION EVALUATION */}
        {subTab === "decision" && (
          <div className="space-y-6">
            <form
              onSubmit={handleDecisionAnalyze}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]"
            >
              <div>
                <label
                  htmlFor="idea-input"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Proje Fikriniz veya Değerlendirilecek Karar
                </label>
                <textarea
                  id="idea-input"
                  rows={3}
                  value={ideaText}
                  onChange={(e) => setIdeaText(e.target.value)}
                  placeholder="Örn. Türkiye'de üniversite öğrencilerine yönelik yapay zekâ destekli ders notu ve sınav hazırlık uygulaması kurmak istiyorum..."
                  className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm text-slate-900 outline-none focus:border-[#EC4899] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label
                  htmlFor="idea-criteria"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                >
                  Öncelikler, Bütçe veya Kısıtlar (İsteğe bağlı)
                </label>
                <input
                  id="idea-criteria"
                  type="text"
                  value={ideaCriteria}
                  onChange={(e) => setIdeaCriteria(e.target.value)}
                  placeholder="Örn. Tek geliştiriciyim, ilk 3 ayda düşük maliyetle MVP çıkarmam gerekiyor"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[#EC4899] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                />
              </div>

              {decisionError && (
                <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                  {decisionError}
                </p>
              )}

              <button
                type="submit"
                disabled={decisionLoading || !ideaText.trim()}
                className="pera-gradient-bg inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-45"
              >
                {decisionLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>6 Adımlı Değerlendirme Yapılıyor...</span>
                  </>
                ) : (
                  <>
                    <Lightbulb className="h-4 w-4" />
                    <span>Fikri &amp; Seçenekleri Değerlendir</span>
                  </>
                )}
              </button>
            </form>

            {decisionResult && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-[#0E1426]">
                  <p className="text-xs font-semibold text-[#EC4899]">
                    01. Fikir Analizi
                  </p>
                  <h2 className="font-display mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {decisionResult.title}
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {decisionResult.ideaAnalysis}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <p className="text-xs font-semibold text-[#0066FF]">
                      02. Güçlü Yönler
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {decisionResult.strengths.map((s, i) => (
                        <li key={i}>• {s}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <p className="text-xs font-semibold text-[#7C3AED]">
                      03. Zayıf Yönler
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {decisionResult.weaknesses.map((w, i) => (
                        <li key={i}>• {w}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      04. Olası Sorunlar
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {decisionResult.potentialRisks.map((r, i) => (
                        <li key={i}>• {r}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0E1426]">
                    <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                      05. Alternatif Yollar
                    </p>
                    <ul className="mt-3 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                      {decisionResult.alternatives.map((a, i) => (
                        <li key={i}>• {a}</li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="rounded-2xl border border-[#0066FF]/30 bg-[#F2F6FF] p-6 dark:border-blue-500/30 dark:bg-blue-950/30">
                  <p className="text-xs font-semibold text-[#0066FF] dark:text-blue-400">
                    06. En Mantıklı Seçenek &amp; Gerekçesi
                  </p>
                  <h3 className="font-display mt-1 text-lg font-bold text-slate-900 dark:text-white">
                    {decisionResult.recommendedOption}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                    {decisionResult.justification}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
