import { editorFetch } from "@app/auth/api";
import { LANGS, type Localized } from "@i18n/i18n";
import { parseDocument, type ReviewDocument } from "@i18n/review/store";
import { saveReviewTranslation } from '@i18n/review/session';
import { ReviewRequestError } from '@i18n/review/client';

export class TranslationSaveError extends Error {
  constructor(public status: number, public code: string) {
    super(code);
    this.name = "TranslationSaveError";
  }
}

type TranslationResponse = {
  document?: unknown;
  error?: { code?: string };
};

export async function saveTranslation(
  id: string,
  expected: Partial<Localized> | null,
  translation: Localized,
  signal?: AbortSignal,
): Promise<ReviewDocument> {
  if (import.meta.env.MODE === 'review') {
    try { return await saveReviewTranslation(id, expected, translation, signal); }
    catch (error) {
      if (error instanceof ReviewRequestError) throw new TranslationSaveError(error.status, 'cloud_save_failed');
      throw error;
    }
  }
  const response = await editorFetch("/ui-builder/translations", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ id, expected, translation }),
    signal,
  });
  const result = await response.json().catch(() => null) as TranslationResponse | null;
  if (!response.ok) {
    throw new TranslationSaveError(response.status, result?.error?.code ?? "request_failed");
  }
  let saved: ReviewDocument;
  try {
    saved = parseDocument(result?.document);
  } catch {
    throw new TranslationSaveError(500, "invalid_response");
  }
  if (LANGS.some(({ code }) => saved.entries[id]?.[code] !== translation[code])) {
    throw new TranslationSaveError(500, "invalid_response");
  }
  return saved;
}
