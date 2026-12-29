// VersoPad audio — take export / share (S2, phase 2).
//
// Turns a stored take blob into a named audio file and hands it to the
// platform: the Web Share sheet when it can share files (Android share
// targets: Drive, messages, DAW apps), otherwise a browser download.
// The environment is injectable — tests drive it with fakes, and the
// native shell can pass its own callbacks (e.g. a Capacitor share /
// filesystem bridge) through PerformanceStrip's onExportTake prop
// instead of relying on WebView download behaviour.
//
// Cancelling the share sheet is a result, not an error, and never
// falls through to a surprise download.

import type { VoiceTake } from "./takes";

const MIME_EXTENSIONS: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/ogg": "ogg",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/flac": "flac",
  "audio/aac": "aac",
};

/** File extension for an audio mime type ("audio/webm;codecs=opus" -> "webm"). */
export function extensionForMime(mimeType: string | null | undefined): string {
  const base = (mimeType ?? "").split(";")[0].trim().toLowerCase();
  return MIME_EXTENSIONS[base] ?? "webm";
}

const MAX_FILE_NAME = 80;

/**
 * Safe, human file name for a take: "Verse 1 2.webm". Strips path
 * separators and characters filesystems/share targets reject, collapses
 * whitespace, keeps an existing correct extension, caps the length.
 */
export function takeFileName(
  name: string | null | undefined,
  mimeType: string | null | undefined,
): string {
  const extension = extensionForMime(mimeType);
  let base = (name ?? "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .replace(/\.+$/, "")
    .trim();
  // Drop a trailing extension we are about to re-add (or a wrong audio
  // one) so names never end up "take.webm.webm" / "take.wav.webm".
  const known = new Set(Object.values(MIME_EXTENSIONS));
  const dot = base.lastIndexOf(".");
  if (dot > 0 && known.has(base.slice(dot + 1).toLowerCase())) {
    base = base.slice(0, dot).trim();
  }
  if (known.has(base.toLowerCase())) base = ""; // name was just ".webm"
  if (!base) base = "VersoPad take";
  const room = MAX_FILE_NAME - extension.length - 1;
  if ([...base].length > room) {
    base = [...base].slice(0, room).join("").trimEnd();
  }
  return `${base}.${extension}`;
}

export interface ExportableAudio {
  blob: Blob;
  fileName: string;
  mimeType: string;
}

/** Blob + file name for a take, ready for share/download/native code. */
export function buildTakeExport(take: VoiceTake, blob: Blob): ExportableAudio {
  const mimeType = blob.type || take.mimeType || "audio/webm";
  return { blob, fileName: takeFileName(take.name, mimeType), mimeType };
}

/** Wrap as a File when the platform has one (share sheets want Files). */
export function toExportFile(audio: ExportableAudio): File | Blob {
  if (typeof File !== "undefined") {
    return new File([audio.blob], audio.fileName, { type: audio.mimeType });
  }
  return audio.blob;
}

export interface TakeExportEnv {
  /** True when the platform share sheet accepts this file. */
  canShareFiles?: (file: File | Blob) => boolean;
  /** Open the share sheet. Reject with an AbortError on user cancel. */
  share?: (data: { title: string; files: (File | Blob)[] }) => Promise<void>;
  /** Save the blob as a downloaded file. */
  download?: (blob: Blob, fileName: string) => void | Promise<void>;
}

export interface TakeExportResult {
  method: "share" | "download" | "cancelled";
  fileName: string;
}

function isAbortError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: unknown }).name === "AbortError"
  );
}

/** Default browser environment; every API is feature-detected. */
export function browserExportEnv(): TakeExportEnv {
  const env: TakeExportEnv = {};
  const nav = typeof navigator !== "undefined" ? navigator : undefined;
  if (nav && typeof nav.share === "function") {
    env.share = (data) =>
      nav.share({ title: data.title, files: data.files as File[] });
    env.canShareFiles = (file) =>
      typeof nav.canShare === "function" &&
      file instanceof File &&
      nav.canShare({ files: [file] });
  }
  if (typeof document !== "undefined" && typeof URL !== "undefined") {
    env.download = (blob, fileName) => {
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = fileName;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      try {
        anchor.click();
      } finally {
        anchor.remove();
        // Give the browser a beat to start the download before revoking.
        setTimeout(() => URL.revokeObjectURL(url), 4000);
      }
    };
  }
  return env;
}

/**
 * Export one take: share sheet when available (and preferred), else
 * download. Throws only when neither route exists or the download
 * itself fails; a share failure other than user-cancel falls back to
 * download so the take still gets out.
 */
export async function exportTake(
  take: VoiceTake,
  blob: Blob,
  env: TakeExportEnv = browserExportEnv(),
  options: { preferShare?: boolean } = {},
): Promise<TakeExportResult> {
  if (!blob || blob.size === 0) {
    throw new Error("That take is empty, so there is nothing to export.");
  }
  const audio = buildTakeExport(take, blob);
  const file = toExportFile(audio);
  let canShare = false;
  try {
    canShare =
      options.preferShare !== false &&
      typeof env.share === "function" &&
      (env.canShareFiles ? env.canShareFiles(file) : file instanceof File);
  } catch {
    // Some WebViews throw from canShare instead of returning false;
    // that must fall through to download, not fail the export.
    canShare = false;
  }
  if (canShare && env.share) {
    try {
      await env.share({ title: take.name || audio.fileName, files: [file] });
      return { method: "share", fileName: audio.fileName };
    } catch (error) {
      if (isAbortError(error)) {
        return { method: "cancelled", fileName: audio.fileName };
      }
      if (!env.download) throw error;
      // Share sheet failed for another reason: fall through to download.
    }
  }
  if (!env.download) {
    throw new Error(
      "Sharing and downloading are not available here yet — the take is still saved in VersoPad.",
    );
  }
  await env.download(audio.blob, audio.fileName);
  return { method: "download", fileName: audio.fileName };
}
