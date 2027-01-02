import { DraftStorageSchema, type DraftStorage } from "../../shared/schema.ts";

export const DRAFT_STORAGE_KEY = "verbatim_draft_v1";

function safeStorage(): Storage | null {
  try {
    if (typeof window === "undefined") return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createEmptyDraft(rawText = ""): DraftStorage {
  return {
    schemaVersion: 1,
    rawText,
    analysis: null,
    userEdits: {
      briefTitle: "",
      briefNotes: "",
      customItems: [],
      overrides: {},
      resolvedQuestionIds: [],
      clientReplyText: "",
    },
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Reads and validates the saved browser draft via Zod.
 * Corrupt, tampered, or outdated drafts are cleared cleanly without throwing.
 */
export function loadDraft(): DraftStorage | null {
  const storage = safeStorage();
  if (!storage) return null;

  try {
    const raw = storage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;

    const parsedJson: unknown = JSON.parse(raw);
    const result = DraftStorageSchema.safeParse(parsedJson);
    if (!result.success) {
      storage.removeItem(DRAFT_STORAGE_KEY);
      return null;
    }
    return result.data;
  } catch {
    try {
      storage.removeItem(DRAFT_STORAGE_KEY);
    } catch {
      // Ignore secondary cleanup errors (e.g., restricted privacy mode)
    }
    return null;
  }
}

export function saveDraft(draft: DraftStorage): boolean {
  const storage = safeStorage();
  if (!storage) return false;

  try {
    const validated = DraftStorageSchema.safeParse(draft);
    if (!validated.success) return false;
    storage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(validated.data));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  const storage = safeStorage();
  if (!storage) return;

  try {
    storage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage quota/access errors
  }
}
