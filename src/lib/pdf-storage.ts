import fs from "fs";
import path from "path";

/**
 * Generated PDFs contain personal data, so they live outside public/ and are
 * only served through the authenticated GET /api/documents/[id]/pdf route.
 *
 * The DB column `pdf_path` stores the file name. Legacy rows store
 * "/resumes/<file>.pdf"; both forms resolve to the same file here.
 */

export const PDF_DIR = path.join(process.cwd(), "storage", "resumes");

export function ensurePdfDir(): void {
  fs.mkdirSync(PDF_DIR, { recursive: true, mode: 0o750 });
}

/** Absolute path on disk for a stored pdf_path value (path traversal safe). */
export function resolvePdfFile(storedPath: string): string {
  return path.join(PDF_DIR, path.basename(storedPath));
}

/** URL the browser should use to download a document's PDF (or null). */
export function pdfDownloadUrl(docId: number, storedPath: string | null | undefined): string | null {
  if (!storedPath) return null;
  return `/api/documents/${docId}/pdf?v=${encodeURIComponent(path.basename(storedPath, ".pdf"))}`;
}

export function deletePdfFile(storedPath: string | null | undefined): void {
  if (!storedPath) return;
  try {
    fs.unlinkSync(resolvePdfFile(storedPath));
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Failed to delete PDF file:", err);
    }
  }
}
