import React, { useEffect, useRef, useState } from "react";
import {
  Brain,
  Loader2,
  Mic,
  Repeat,
  Square,
  Volume2,
  X,
  AlertCircle,
} from "lucide-react";
import type { PeraVoice } from "../types/pera";
import { splitSpeechIntoChunks } from "../utils/speechChunks";

type VoicePhase =
  | "idle"
  | "recording"
  | "transcribing"
  | "thinking"
  | "speaking";

interface VoiceAssistantModalProps {
  isOpen: boolean;
  voiceName: PeraVoice;
  speechSpeed: number;
  onClose: () => void;
  onAskTurn: (
    transcript: string,
    onThoughtUpdate: (thought: string) => void,
    onAnswerUpdate: (answer: string) => void
  ) => Promise<string>;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Ses dosyası okunamadı."));
    reader.readAsDataURL(blob);
  });
}

function formatCallDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export const VoiceAssistantModal: React.FC<VoiceAssistantModalProps> = ({
  isOpen,
  voiceName,
  speechSpeed,
  onClose,
  onAskTurn,
}) => {
  const [phase, setPhase] = useState<VoicePhase>("idle");
  const [continuousMode, setContinuousMode] = useState(true);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [turnCount, setTurnCount] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [thoughtPreview, setThoughtPreview] = useState("");
  const [answerPreview, setAnswerPreview] = useState("");
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const activeRef = useRef(true);
  const speechTokenRef = useRef(0);
  const continuousModeRef = useRef(continuousMode);
  const autoListenTimerRef = useRef<number | null>(null);

  useEffect(() => {
    continuousModeRef.current = continuousMode;
  }, [continuousMode]);

  const clearAutoListenTimer = () => {
    if (autoListenTimerRef.current !== null) {
      window.clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = null;
    }
  };

  const stopAudioPlayback = () => {
    speechTokenRef.current += 1;
    clearAutoListenTimer();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
  };

  const cleanupRecording = () => {
    clearAutoListenTimer();
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop());
    mediaStreamRef.current = null;
  };

  useEffect(() => {
    activeRef.current = isOpen;
    if (!isOpen) {
      cleanupRecording();
      stopAudioPlayback();
      setPhase("idle");
      setElapsedSeconds(0);
      setTurnCount(0);
      setError(null);
      return;
    }

    const timer = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);

    return () => {
      window.clearInterval(timer);
      activeRef.current = false;
      cleanupRecording();
      stopAudioPlayback();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const startRecording = async () => {
    setError(null);
    stopAudioPlayback();

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : MediaRecorder.isTypeSupported("audio/webm")
        ? "audio/webm"
        : "audio/mp4";

      const recorder = new MediaRecorder(stream, { mimeType });
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        mediaStreamRef.current = null;
        if (!activeRef.current) return;

        const audioBlob = new Blob(chunksRef.current, { type: mimeType });
        if (audioBlob.size < 400) {
          setPhase("idle");
          setError("Ses algılanamadı. Mikrofona dokunup konuşmayı tekrar deneyin.");
          return;
        }

        await processVoiceTurn(audioBlob, mimeType.split(";")[0]);
      };

      mediaRecorderRef.current = recorder;
      recorder.start(1000);
      setPhase("recording");
    } catch {
      setError(
        "Mikrofon izni verilmedi veya cihaz mikrofonuna erişilemedi."
      );
      setPhase("idle");
    }
  };

  const stopRecording = () => {
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state === "recording"
    ) {
      setPhase("transcribing");
      mediaRecorderRef.current.stop();
    }
  };

  const fetchSpeechChunk = async (chunkText: string): Promise<string> => {
    const ttsRes = await fetch("/api/pera/speak", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: chunkText,
        voiceName,
        buddyMode: true,
      }),
    });

    const ttsData = await ttsRes.json();
    if (!ttsRes.ok || !ttsData.audioBase64) {
      throw new Error(ttsData.error || "Sesli yanıt oluşturulamadı.");
    }
    return ttsData.audioBase64 as string;
  };

  const playAudioChunk = (
    audioBase64: string,
    token: number
  ): Promise<void> =>
    new Promise((resolve, reject) => {
      if (!activeRef.current || speechTokenRef.current !== token) {
        resolve();
        return;
      }
      const audio = new Audio(`data:audio/wav;base64,${audioBase64}`);
      audio.playbackRate = speechSpeed || 1.0;
      audioRef.current = audio;
      audio.onended = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
        resolve();
      };
      audio.onerror = () => {
        if (audioRef.current === audio) {
          audioRef.current = null;
        }
        reject(new Error("Ses oynatılamadı."));
      };
      audio.play().catch(reject);
    });

  const processVoiceTurn = async (blob: Blob, cleanMime: string) => {
    try {
      setPhase("transcribing");
      const audioBase64 = await blobToBase64(blob);

      const trRes = await fetch("/api/pera/transcribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ audioBase64, mimeType: cleanMime }),
      });

      const trData = await trRes.json();
      if (!trRes.ok) {
        throw new Error(trData.error || "Ses yazıya dökülemedi.");
      }

      const spokenText = (trData.text || "").trim();
      if (!spokenText) {
        setPhase("idle");
        setError("Ne söylediğinizi anlayamadım, tekrar dener misiniz?");
        return;
      }

      if (!activeRef.current) return;
      setTranscript(spokenText);
      setThoughtPreview("");
      setAnswerPreview("");
      setPhase("thinking");

      const finalAnswer = await onAskTurn(
        spokenText,
        (thought) => {
          if (activeRef.current) setThoughtPreview(thought);
        },
        (answer) => {
          if (activeRef.current) setAnswerPreview(answer);
        }
      );

      if (!activeRef.current) return;
      if (!finalAnswer.trim()) {
        setPhase("idle");
        return;
      }

      setTurnCount((c) => c + 1);

      const chunks = splitSpeechIntoChunks(finalAnswer, 1400, 16000);
      if (chunks.length === 0) {
        setPhase("idle");
        return;
      }

      setPhase("speaking");
      const token = speechTokenRef.current;
      let nextFetchPromise: Promise<string> | null = fetchSpeechChunk(chunks[0]);

      for (let i = 0; i < chunks.length; i++) {
        if (!activeRef.current || speechTokenRef.current !== token || !nextFetchPromise) {
          break;
        }
        const currentAudioBase64 = await nextFetchPromise;
        if (!activeRef.current || speechTokenRef.current !== token) break;

        nextFetchPromise =
          i + 1 < chunks.length ? fetchSpeechChunk(chunks[i + 1]) : null;

        await playAudioChunk(currentAudioBase64, token);
      }

      if (!activeRef.current || speechTokenRef.current !== token) return;

      if (continuousModeRef.current) {
        setPhase("idle");
        autoListenTimerRef.current = window.setTimeout(() => {
          if (activeRef.current && continuousModeRef.current) {
            void startRecording();
          }
        }, 450);
      } else {
        setPhase("idle");
      }
    } catch (err) {
      if (activeRef.current) {
        setError(
          err instanceof Error ? err.message : "Sesli görüşmede hata oluştu."
        );
        setPhase("idle");
      }
    }
  };

  const handlePrimaryOrbClick = () => {
    if (phase === "idle") {
      void startRecording();
    } else if (phase === "recording") {
      stopRecording();
    } else if (phase === "speaking") {
      stopAudioPlayback();
      setPhase("idle");
    }
  };

  const statusText =
    phase === "recording"
      ? "Dinliyorum... Bitince dokunun"
      : phase === "transcribing"
      ? "Sesiniz çözümleniyor..."
      : phase === "thinking"
      ? "Pera kendi başına düşünüyor..."
      : phase === "speaking"
      ? "Pera konuşuyor... Durdurmak için dokunun"
      : continuousMode
      ? "Sürekli sohbet hazır · Konuşmak için dokunun"
      : "Konuşmak için mikrofona dokunun";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 backdrop-blur-md sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="voice-modal-title"
    >
      <div className="pb-safe flex max-h-[92dvh] w-full max-w-lg flex-col rounded-t-3xl border border-slate-200 bg-white p-6 shadow-2xl sm:rounded-3xl dark:border-slate-800 dark:bg-[#0B0F1D]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2.5">
            <img
              src="/assets/aistudio/file_00000000699482108da9909aedb54213_b3a13a15.png"
              alt="Pera"
              referrerPolicy="no-referrer"
              className="h-9 w-9 shrink-0 rounded-xl object-cover"
            />
            <div className="min-w-0">
              <h2
                id="voice-modal-title"
                className="font-display truncate text-base font-bold text-slate-900 dark:text-white"
              >
                Pera Sesli Sohbet
              </h2>
              <p className="tabular-nums truncate text-xs text-slate-500 dark:text-slate-400">
                Ses: {voiceName} · {formatCallDuration(elapsedSeconds)} · {turnCount} tur
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setContinuousMode((v) => !v)}
              aria-pressed={continuousMode}
              title={
                continuousMode
                  ? "Sürekli sohbet açık (yanıttan sonra otomatik dinler)"
                  : "Sürekli sohbet kapalı"
              }
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-2.5 text-xs font-semibold transition-colors ${
                continuousMode
                  ? "border-[#0066FF]/40 bg-[#0066FF]/10 text-[#0052CC] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300"
                  : "border-slate-200 bg-slate-50 text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400"
              }`}
            >
              <Repeat className="h-3.5 w-3.5" />
              <span>Sürekli</span>
            </button>

            <button
              type="button"
              onClick={() => {
                cleanupRecording();
                stopAudioPlayback();
                onClose();
              }}
              aria-label="Sesli sohbeti kapat"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Interactive Voice Orb */}
        <div className="my-6 flex flex-col items-center justify-center">
          <div className="relative flex items-center justify-center">
            {(phase === "recording" || phase === "speaking" || phase === "thinking") && (
              <span
                className={`pera-gradient-bg absolute h-32 w-32 rounded-full opacity-25 ${
                  phase === "recording" ? "animate-ping" : "animate-pulse"
                }`}
              />
            )}
            <button
              type="button"
              disabled={phase === "transcribing" || phase === "thinking"}
              onClick={handlePrimaryOrbClick}
              aria-label={statusText}
              className="pera-gradient-bg relative flex h-24 w-24 items-center justify-center rounded-full text-white shadow-xl transition-transform active:scale-95 disabled:opacity-75"
            >
              {phase === "recording" ? (
                <Square className="h-8 w-8 fill-current" />
              ) : phase === "transcribing" || phase === "thinking" ? (
                <Loader2 className="h-9 w-9 animate-spin" />
              ) : phase === "speaking" ? (
                <Volume2 className="h-9 w-9" />
              ) : (
                <Mic className="h-9 w-9" />
              )}
            </button>
          </div>

          <p className="mt-5 text-center text-sm font-semibold text-slate-800 dark:text-slate-200">
            {statusText}
          </p>
        </div>

        {error && (
          <div className="mb-4 flex items-start gap-2 rounded-2xl bg-rose-50 p-3 text-xs font-medium text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Live Transcript, Autonomous Thought & Full Scrollable Spoken Reply */}
        <div className="space-y-3 overflow-y-auto overscroll-y-contain pr-1">
          {transcript && (
            <div className="rounded-2xl bg-[#F2F6FF] p-3.5 text-sm text-slate-800 dark:bg-blue-950/30 dark:text-slate-200">
              <span className="block text-[11px] font-semibold text-[#0066FF] dark:text-blue-400">
                Siz söylediniz
              </span>
              <p className="mt-1">{transcript}</p>
            </div>
          )}

          {thoughtPreview && (
            <div className="rounded-2xl border border-slate-200 bg-[#F8FAFF] p-3.5 text-xs leading-relaxed text-slate-600 dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-400">
              <div className="flex items-center gap-1.5 font-semibold text-[#7C3AED] dark:text-purple-400">
                <Brain className="h-3.5 w-3.5" />
                <span>Pera&apos;nın Düşünce Süreci</span>
              </div>
              <p className="mt-1.5 max-h-28 overflow-y-auto whitespace-pre-wrap">
                {thoughtPreview}
              </p>
            </div>
          )}

          {answerPreview && (
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 text-sm leading-relaxed text-slate-800 dark:border-slate-800 dark:bg-[#0E1426] dark:text-slate-200">
              <span className="block text-[11px] font-semibold text-[#EC4899] dark:text-pink-400">
                Pera&apos;nın Yanıtı
              </span>
              <p className="mt-1 max-h-48 overflow-y-auto whitespace-pre-wrap">
                {answerPreview}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
