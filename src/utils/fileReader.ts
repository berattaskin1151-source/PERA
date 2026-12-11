import type { AttachmentItem } from "../types/pera";

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB

const TEXT_EXTENSIONS = new Set([
  "txt",
  "md",
  "markdown",
  "csv",
  "tsv",
  "json",
  "js",
  "jsx",
  "ts",
  "tsx",
  "py",
  "java",
  "kt",
  "swift",
  "html",
  "css",
  "xml",
  "yaml",
  "yml",
  "sql",
  "sh",
  "log",
  "env",
]);

function getExtension(filename: string): string {
  const parts = filename.toLowerCase().split(".");
  return parts.length > 1 ? parts[parts.length - 1] : "";
}

function isTextFile(file: File): boolean {
  if (file.type.startsWith("text/")) return true;
  if (file.type === "application/json" || file.type === "application/xml") return true;
  return TEXT_EXTENSIONS.has(getExtension(file.name));
}

function inferMimeType(file: File): string {
  if (file.type) return file.type;
  const ext = getExtension(file.name);
  if (ext === "md" || ext === "markdown") return "text/markdown";
  if (ext === "csv") return "text/csv";
  if (ext === "json") return "application/json";
  if (ext === "pdf") return "application/pdf";
  if (ext === "ts" || ext === "tsx" || ext === "js" || ext === "py" || ext === "kt") {
    return "text/plain";
  }
  return "application/octet-stream";
}

function readAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error(`${file.name} okunamadı.`));
    reader.readAsText(file);
  });
}

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error(`${file.name} okunamadı.`));
    reader.readAsDataURL(file);
  });
}

export async function processSelectedFiles(
  fileList: FileList | File[]
): Promise<{ items: AttachmentItem[]; errors: string[] }> {
  const files = Array.from(fileList);
  const items: AttachmentItem[] = [];
  const errors: string[] = [];

  for (const file of files) {
    if (file.size > MAX_FILE_BYTES) {
      errors.push(`${file.name} dosyası 20 MB sınırını aşıyor.`);
      continue;
    }

    const mimeType = inferMimeType(file);
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

    try {
      if (isTextFile(file)) {
        const textContent = await readAsText(file);
        items.push({
          id,
          name: file.name,
          mimeType,
          size: file.size,
          textContent,
        });
      } else {
        const dataUrl = await readAsDataUrl(file);
        const commaIdx = dataUrl.indexOf(",");
        const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
        items.push({
          id,
          name: file.name,
          mimeType,
          size: file.size,
          base64,
          previewUrl: mimeType.startsWith("image/") ? dataUrl : undefined,
        });
      }
    } catch (err) {
      errors.push(err instanceof Error ? err.message : `${file.name} işlenemedi.`);
    }
  }

  return { items, errors };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
