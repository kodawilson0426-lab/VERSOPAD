/*
 * Document-type wording shared by the ToolsHub binder shell and its
 * lazily loaded tab panels. Kept in its own light module so the
 * shell never has to import a tab chunk (or the shared helpers) just
 * to name the piece. Moved verbatim from ToolsHub.tsx in the
 * identity split.
 */

import type { WorkspaceId } from "../../engine";

export function plainDocType(docType: string): string {
  const key = docType.trim().toLowerCase();
  const labels: Record<string, string> = {
    song: "song", poem: "poem", novel: "novel", screenplay: "screenplay",
    journal: "journal entry", general: "piece",
  };
  return labels[key] ?? (key || "piece");
}

export function workspaceFor(docType: string): WorkspaceId | null {
  const key = docType.trim().toLowerCase();
  return (["song", "poem", "novel", "screenplay", "journal", "general"] as const)
    .includes(key as WorkspaceId)
    ? (key as WorkspaceId)
    : null;
}
