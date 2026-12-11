import React, { useState } from "react";
import {
  Check,
  Database,
  Edit3,
  Plus,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type { MemoryCategory, MemoryItem } from "../types/pera";

interface MemoryViewProps {
  memories: MemoryItem[];
  memoryEnabled: boolean;
  onToggleMemoryEnabled: () => void;
  onAddMemory: (category: MemoryCategory, content: string) => void;
  onUpdateMemory: (id: string, category: MemoryCategory, content: string) => void;
  onDeleteMemory: (id: string) => void;
  onClearAll: () => void;
}

const CATEGORY_LABELS: Record<MemoryCategory, string> = {
  preference: "Tercih",
  project: "Proje",
  decision: "Karar",
  goal: "Hedef",
  fact: "Bilgi",
};

export const MemoryView: React.FC<MemoryViewProps> = ({
  memories,
  memoryEnabled,
  onToggleMemoryEnabled,
  onAddMemory,
  onUpdateMemory,
  onDeleteMemory,
  onClearAll,
}) => {
  const [filter, setFilter] = useState<MemoryCategory | "all">("all");
  const [newCategory, setNewCategory] = useState<MemoryCategory>("project");
  const [newContent, setNewContent] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCategory, setEditCategory] = useState<MemoryCategory>("project");
  const [editContent, setEditContent] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);

  const filtered =
    filter === "all"
      ? memories
      : memories.filter((m) => m.category === filter);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newContent.trim();
    if (!trimmed) return;
    onAddMemory(newCategory, trimmed);
    setNewContent("");
  };

  const startEdit = (item: MemoryItem) => {
    setEditingId(item.id);
    setEditCategory(item.category);
    setEditContent(item.content);
  };

  const saveEdit = (id: string) => {
    const trimmed = editContent.trim();
    if (!trimmed) return;
    onUpdateMemory(id, editCategory, trimmed);
    setEditingId(null);
  };

  return (
    <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              PERA Memory — Uzun Süreli Hafıza
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Kısa süreli sohbet bağlamından bağımsız olarak yalnızca izin verdiğiniz
              tercihler, projeler, kararlar ve hedefler saklanır.
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleMemoryEnabled}
            className={`inline-flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 rounded-xl border px-4 py-2 text-xs font-semibold transition-colors ${
              memoryEnabled
                ? "border-[#0066FF]/40 bg-[#0066FF]/10 text-[#0052CC] dark:border-blue-500/40 dark:bg-blue-500/15 dark:text-blue-300"
                : "border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-[#0E1426] dark:text-slate-300"
            }`}
          >
            <ShieldCheck className="h-4 w-4" />
            <span>{memoryEnabled ? "Hafıza Kullanımı Açık" : "Hafıza Duraklatıldı"}</span>
          </button>
        </div>

        {/* Add new memory */}
        <form
          onSubmit={handleAdd}
          className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 dark:border-slate-800 dark:bg-[#0E1426]"
        >
          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Yeni Hafıza Kaydı Ekle
          </span>
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value as MemoryCategory)}
              aria-label="Hafıza kategorisi"
              className="min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-medium text-slate-800 outline-none focus:border-[#0066FF] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            >
              {(Object.keys(CATEGORY_LABELS) as MemoryCategory[]).map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={newContent}
              onChange={(e) => setNewContent(e.target.value)}
              placeholder="Örn. Android için Pera uygulamasını geliştiriyorum veya Kısa yanıtları tercih ederim"
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm text-slate-900 outline-none focus:border-[#0066FF] focus:bg-white dark:border-slate-700 dark:bg-slate-900 dark:text-white"
            />

            <button
              type="submit"
              disabled={!newContent.trim()}
              className="pera-gradient-bg inline-flex min-h-[44px] items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-45"
            >
              <Plus className="h-4 w-4" />
              <span>Kaydet</span>
            </button>
          </div>
        </form>

        {/* Filter bar + Clear */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setFilter("all")}
              className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                filter === "all"
                  ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
              }`}
            >
              Tümü ({memories.length})
            </button>
            {(Object.keys(CATEGORY_LABELS) as MemoryCategory[]).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setFilter(cat)}
                className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                  filter === cat
                    ? "bg-white text-slate-900 shadow-xs dark:bg-[#0E1426] dark:text-white"
                    : "text-slate-600 hover:text-slate-900 dark:text-slate-400"
                }`}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {memories.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClear ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                    className="min-h-[36px] rounded-xl bg-rose-600 px-3 text-xs font-semibold text-white"
                  >
                    Evet, Tümünü Sil
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[36px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  >
                    Vazgeç
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClear(true)}
                  className="min-h-[36px] rounded-xl px-3 text-xs font-semibold text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40"
                >
                  Hafızayı Sıfırla
                </button>
              )}
            </div>
          )}
        </div>

        {/* Memory list */}
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-[#0E1426]">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#7C3AED]/10 text-[#7C3AED] dark:bg-purple-500/20 dark:text-purple-300">
              <Database className="h-6 w-6" />
            </div>
            <h2 className="font-display mt-3 text-base font-bold text-slate-900 dark:text-white">
              Henüz kayıtlı hafıza yok
            </h2>
            <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
              Yukarıdan kendi bilgilerinizi ekleyebilir veya sohbet sırasında Pera&apos;nın
              önerdiği kalıcı bilgileri tek dokunuşla onaylayabilirsiniz.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-[#0E1426]">
            {filtered.map((item) => {
              const isEditing = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                >
                  {isEditing ? (
                    <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                      <select
                        value={editCategory}
                        onChange={(e) =>
                          setEditCategory(e.target.value as MemoryCategory)
                        }
                        className="min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold dark:border-slate-700 dark:bg-slate-900 dark:text-white"
                      >
                        {(Object.keys(CATEGORY_LABELS) as MemoryCategory[]).map(
                          (cat) => (
                            <option key={cat} value={cat}>
                              {CATEGORY_LABELS[cat]}
                            </option>
                          )
                        )}
                      </select>
                      <input
                        type="text"
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                        className="min-h-[40px] flex-1 rounded-xl border border-[#0066FF] bg-white px-3 text-sm text-slate-900 outline-none dark:bg-slate-900 dark:text-white"
                      />
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => saveEdit(item.id)}
                          aria-label="Değişikliği kaydet"
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#0066FF] text-white"
                        >
                          <Check className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          aria-label="Düzenlemeyi iptal et"
                          className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-semibold text-[#7C3AED] dark:text-purple-400">
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {new Date(item.updatedAt).toLocaleDateString("tr-TR", {
                              day: "numeric",
                              month: "short",
                            })}
                          </span>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                          {item.content}
                        </p>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label="Hafızayı düzenle"
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0066FF] dark:text-slate-400 dark:hover:bg-slate-800"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteMemory(item.id)}
                          aria-label="Hafızayı sil"
                          className="flex h-10 w-10 items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
