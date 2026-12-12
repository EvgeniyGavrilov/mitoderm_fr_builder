import { useId, useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { Sparkles, X } from "lucide-react";
import { LANGS, useLang, type Lang, type Localized } from "@i18n/i18n";
import { setDocument, useReviewDocument } from "@i18n/review/store";
import type { TranslationAgentContext } from "../agent/translationContext";
import { saveTranslation, TranslationSaveError } from "./translationSave";

export function TranslationEditor({ anchor, id, translationKey, original, onClose }: {
  anchor: HTMLElement;
  id: string;
  translationKey: string;
  original: Localized;
  onClose: () => void;
}) {
  const { lang } = useLang();
  const { entries } = useReviewDocument();
  const savedEntry = entries[id] ?? null;
  const panel = useRef<HTMLFormElement>(null);
  const formID = useId();
  const initialLanguage = useRef(lang);
  const pending = useRef(false);
  const abort = useRef<AbortController | null>(null);
  const [draft, setDraft] = useState<Localized>(() => Object.fromEntries(
    LANGS.map(({ code }) => [code, savedEntry?.[code] ?? original[code]]),
  ) as Localized);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState(false);
  const [error, setError] = useState<"save" | "conflict" | null>(null);
  const dirty = LANGS.some(({ code }) => draft[code] !== (savedEntry?.[code] ?? original[code]));
  const invalid = LANGS.some(({ code }) => !draft[code].trim());

  useLayoutEffect(() => {
    const element = panel.current;
    if (!element) return;
    let frame = 0;
    const position = () => {
      const rect = anchor.getBoundingClientRect();
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
      const below = rect.bottom + 12;
      const top = below + height <= window.innerHeight - 8
        ? below
        : Math.max(8, rect.top - height - 12);
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      frame = requestAnimationFrame(position);
    };
    position();
    element.querySelector<HTMLElement>(`[data-translation-language="${initialLanguage.current}"]`)?.focus();
    return () => {
      cancelAnimationFrame(frame);
      abort.current?.abort();
    };
  }, [anchor]);

  function requestAI(targetLanguage: Lang) {
    const translation: TranslationAgentContext = {
      id,
      key: translationKey,
      targetLanguage,
      values: { ...draft },
    };
    window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { translation } }));
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    if (pending.current || !dirty || invalid) return;
    pending.current = true;
    setBusy(true);
    setNotice(false);
    setError(null);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const saved = await saveTranslation(id, savedEntry, { ...draft }, controller.signal);
      if (controller.signal.aborted) return;
      setDocument(saved);
      setNotice(true);
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof TranslationSaveError && cause.status === 409 ? "conflict" : "save");
    } finally {
      pending.current = false;
      if (!controller.signal.aborted) setBusy(false);
    }
  }

  return createPortal(
    <form
      ref={panel}
      role="dialog"
      aria-label="Редактирование перевода"
      className="translation-editor"
      data-editor-tools
      data-translation-editor
      onSubmit={event => void save(event)}
      onKeyDown={event => {
        if (event.key === "Escape" && !event.isComposing && !busy) {
          event.preventDefault();
          onClose();
        }
        event.stopPropagation();
      }}
    >
      <div className="translation-editor-header">
        <div>
          <strong>Редактирование перевода</strong>
          <code>{translationKey || "Локализованный текст"}</code>
        </div>
        <button type="button" aria-label="Закрыть редактор перевода" title="Закрыть" disabled={busy} onClick={onClose}>
          <X size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="translation-editor-fields">
        {LANGS.map(item => (
          <div className="translation-editor-field" key={item.code}>
            <div className="translation-editor-label">
              <label htmlFor={`${formID}-${item.code}`}>{item.label} <small>{item.short}</small></label>
              {import.meta.env.MODE !== "review" && <button
                type="button"
                className="translation-editor-ai"
                aria-label={`AI перевод: ${item.label}`}
                title="AI перевод"
                disabled={busy}
                onClick={() => requestAI(item.code)}
              >
                <Sparkles size={15} aria-hidden="true" />
              </button>}
            </div>
            <textarea
              id={`${formID}-${item.code}`}
              data-translation-language={item.code}
              aria-label={item.label}
              dir={item.code === "he" ? "rtl" : "ltr"}
              value={draft[item.code]}
              disabled={busy}
              onChange={event => {
                setDraft(current => ({ ...current, [item.code]: event.target.value }));
                setNotice(false);
                setError(null);
              }}
            />
          </div>
        ))}
      </div>
      {invalid && <p role="alert">Все три перевода должны содержать текст.</p>}
      {error && <p role="alert">{error === "conflict"
        ? "JSON изменился в другом редакторе. Черновик сохранён; перезагрузите страницу перед повторным сохранением."
        : import.meta.env.MODE === 'review'
          ? "Не удалось сохранить перевод на AWS. Черновик сохранён; проверьте соединение и повторите попытку."
          : "Не удалось сохранить перевод. Черновик сохранён; проверьте Go-сервис и повторите попытку."}</p>}
      <div className="translation-editor-actions">
        <button type="submit" disabled={busy || !dirty || invalid}>
          {busy ? "Сохранение…" : "Сохранить"}
        </button>
        {notice && !dirty && <span role="status">Переводы сохранены</span>}
      </div>
    </form>,
    document.body,
  );
}
