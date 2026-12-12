import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { checkEditPermission, clearToken, TOKEN_KEY } from "../auth/api";
import { getDictionary } from "@i18n/dictionaries";
import { setDocument, translationId, type ReviewDocument } from "@i18n/review/store";
import { renderWithLanguage } from "@test/renderWithLanguage";
import { EditableText } from "./EditableText";
import { EditableInput } from "./EditableInput";
import { VersionInspectionProvider } from "./EditingContext";
import { clearTextSelection } from "./textSelection";

const company = getDictionary()["footer.company"];
const companyID = translationId("footer.company", company);
let document: ReviewDocument;
let fetcher: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.stubEnv("DEV", true);
  vi.stubEnv("MODE", "versions");
  document = { format: 1, entries: {} };
  setDocument(document);
  localStorage.setItem(TOKEN_KEY, "jwt-for-test");
  fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === "/ui-builder/auth/permissions") return Response.json({ canEdit: true });
    if (url === "/ui-builder/translations" && options?.method === "PATCH") {
      const request = JSON.parse(String(options.body));
      document = { format: 1, entries: { ...document.entries, [request.id]: request.translation } };
      return Response.json({ document });
    }
    return new Response("Not found", { status: 404 });
  });
  vi.stubGlobal("fetch", fetcher);
  await checkEditPermission();
});

afterEach(() => {
  act(() => {
    clearTextSelection();
    clearToken();
  });
  setDocument({ format: 1, entries: {} });
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it("opens all languages on double click, saves one JSON entry and updates language switching", async () => {
  const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
  await view.user.dblClick(view.component.getByText("Company"));
  expect(screen.getByRole("dialog", { name: "Редактирование перевода" })).toBeInTheDocument();
  expect(screen.getByLabelText("English")).toHaveValue(company.en);
  expect(screen.getByLabelText("Русский")).toHaveValue(company.ru);
  expect(screen.getByLabelText("עברית")).toHaveValue(company.he);

  fireEvent.change(screen.getByLabelText("English"), { target: { value: "Our company" } });
  fireEvent.change(screen.getByLabelText("Русский"), { target: { value: "О нашей компании" } });
  fireEvent.change(screen.getByLabelText("עברית"), { target: { value: "על החברה שלנו" } });
  await view.user.click(screen.getByRole("button", { name: "Сохранить" }));
  await screen.findByText("Переводы сохранены");
  expect(view.component.getByText("Our company")).toHaveClass("editable-text--active");
  const request = JSON.parse(String(fetcher.mock.calls.find(([url]) => url === "/ui-builder/translations")?.[1]?.body));
  expect(request).toEqual({
    id: companyID,
    expected: null,
    translation: { en: "Our company", ru: "О нашей компании", he: "על החברה שלנו" },
  });
  await view.switchLanguage("ru");
  expect(view.component.getByText("О нашей компании")).toBeInTheDocument();
  await view.switchLanguage("he");
  expect(view.component.getByText("על החברה שלנו")).toBeInTheDocument();
});

it("uses existing overrides and supports localized text and placeholders", async () => {
  const localized = { en: "Local text", ru: "Локальный текст", he: "טקסט מקומי" };
  setDocument({ format: 1, entries: { [companyID]: { en: "Saved company" } } });
  const view = renderWithLanguage(<>
    <EditableText translationKey="footer.company" />
    <EditableText localized={localized} />
    <VersionInspectionProvider value={true}><EditableInput aria-label="Email" placeholderKey="cta.placeholder" /></VersionInspectionProvider>
  </>);
  await view.user.dblClick(view.component.getByText("Saved company"));
  expect(screen.getByLabelText("English")).toHaveValue("Saved company");
  expect(screen.getByLabelText("Русский")).toHaveValue(company.ru);
  await view.user.click(screen.getByRole("button", { name: "Закрыть редактор перевода" }));
  await view.user.dblClick(view.component.getByText("Local text"));
  expect(screen.getByLabelText("English")).toHaveValue(localized.en);
  await view.user.click(screen.getByRole("button", { name: "Закрыть редактор перевода" }));
  await view.user.dblClick(view.component.getByRole("textbox", { name: "Email" }));
  expect(screen.getByLabelText("English")).toHaveValue(getDictionary()["cta.placeholder"].en);
  await view.user.click(screen.getByRole("button", { name: "Закрыть редактор перевода" }));
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("opens chat with the key, target language and current values without saving", async () => {
  const listener = vi.fn();
  window.addEventListener("mitoderm-agent-open", listener);
  try {
    const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
    await view.user.dblClick(view.component.getByText("Company"));
    fireEvent.change(screen.getByLabelText("Русский"), { target: { value: "Несохранённый вариант" } });
    const button = screen.getByRole("button", { name: "AI перевод: Русский" });
    expect(button).toHaveAttribute("title", "AI перевод");
    await view.user.click(button);
    expect(listener).toHaveBeenCalledOnce();
    expect(listener.mock.calls[0][0].detail).toEqual({
      translation: {
        id: companyID,
        key: "footer.company",
        targetLanguage: "ru",
        values: { en: company.en, ru: "Несохранённый вариант", he: company.he },
      },
    });
    expect(screen.getByRole("dialog", { name: "Редактирование перевода" })).toBeInTheDocument();
    expect(fetcher.mock.calls.filter(([url]) => url === "/ui-builder/translations")).toHaveLength(0);
  } finally {
    window.removeEventListener("mitoderm-agent-open", listener);
  }
});

it("keeps Enter inside a field, closes with Escape and leaves plain children without an editor", async () => {
  const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
  const text = view.component.getByText("Company");
  await view.user.dblClick(text);
  const input = screen.getByLabelText("English");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(text).toHaveClass("editable-text--active");
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.keyDown(input, { key: "Escape" });
  expect(text).not.toHaveClass("editable-text--active");
  expect(screen.queryByRole("dialog")).toBeNull();

  render(<EditableText>Plain text</EditableText>);
  await view.user.dblClick(screen.getByText("Plain text"));
  expect(screen.getByText("Plain text")).toHaveClass("editable-text--active");
  expect(screen.queryByRole("dialog")).toBeNull();
});

it("validates empty fields and preserves the draft on conflict", async () => {
  const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
  await view.user.dblClick(view.component.getByText("Company"));
  const input = screen.getByLabelText("English");
  fireEvent.change(input, { target: { value: " " } });
  expect(screen.getByRole("button", { name: "Сохранить" })).toBeDisabled();
  expect(fetcher.mock.calls.filter(([url]) => url === "/ui-builder/translations")).toHaveLength(0);
  fireEvent.change(input, { target: { value: "Unsaved draft" } });
  fetcher.mockImplementationOnce(async () => Response.json({ error: { code: "revision_conflict" } }, { status: 409 }));
  await view.user.click(screen.getByRole("button", { name: "Сохранить" }));
  await screen.findByText(/JSON изменился в другом редакторе/);
  expect(input).toHaveValue("Unsaved draft");
  expect(view.component.getByText("Company")).toBeInTheDocument();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

it("blocks duplicate saves while a request is pending", async () => {
  let resolveSave: (response: Response) => void = () => {};
  fetcher.mockImplementationOnce(() => new Promise<Response>(resolve => { resolveSave = resolve; }));
  const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
  await view.user.dblClick(view.component.getByText("Company"));
  fireEvent.change(screen.getByLabelText("English"), { target: { value: "Pending title" } });
  const save = screen.getByRole("button", { name: "Сохранить" });
  await view.user.click(save);
  expect(screen.getByRole("button", { name: "Сохранение…" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Сохранение…" }));
  expect(fetcher.mock.calls.filter(([url]) => url === "/ui-builder/translations")).toHaveLength(1);
  const translation = { ...company, en: "Pending title" };
  act(() => resolveSave(Response.json({ document: { format: 1, entries: { [companyID]: translation } } })));
  await screen.findByText("Переводы сохранены");
  await waitFor(() => expect(screen.getByRole("button", { name: "Сохранить" })).toBeDisabled());
});
