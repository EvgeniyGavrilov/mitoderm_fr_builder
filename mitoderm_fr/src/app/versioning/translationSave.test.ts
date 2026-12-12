import { afterEach, expect, it, vi } from "vitest";
import { editorFetch } from "../auth/api";
import { saveTranslation, TranslationSaveError } from "./translationSave";

vi.mock("../auth/api", () => ({ editorFetch: vi.fn() }));

const original = { en: "Title", ru: "Название", he: "כותרת" };
const id = JSON.stringify(["title", original.en, original.ru, original.he]);
const translation = { en: "New title", ru: "Новое название", he: "כותרת חדשה" };

afterEach(() => vi.resetAllMocks());

it("saves one translation with its expected override and validates the returned document", async () => {
  const expected = { ru: "Старое название" };
  const document = { format: 1, entries: { [id]: translation } };
  vi.mocked(editorFetch).mockResolvedValue(Response.json({ document }));
  await expect(saveTranslation(id, expected, translation)).resolves.toEqual(document);
  expect(editorFetch).toHaveBeenCalledWith("/ui-builder/translations", expect.objectContaining({
    method: "PATCH",
    body: JSON.stringify({ id, expected, translation }),
  }));
});

it("reports a conflict without treating it as a saved translation", async () => {
  vi.mocked(editorFetch).mockResolvedValue(Response.json({ error: { code: "revision_conflict" } }, { status: 409 }));
  await expect(saveTranslation(id, null, translation)).rejects.toMatchObject<TranslationSaveError>({ status: 409, code: "revision_conflict" });
});

it("rejects a successful response that does not contain the requested translation", async () => {
  vi.mocked(editorFetch).mockResolvedValue(Response.json({ document: { format: 1, entries: {} } }));
  await expect(saveTranslation(id, null, translation)).rejects.toMatchObject({ code: "invalid_response" });
});
