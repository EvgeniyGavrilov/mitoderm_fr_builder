import { useEffect, useState } from "react";
import { editorFetch } from "@app/auth/api";
import { getVersionIdentity } from "@app/config/identityCatalog";
import { useVersionSnapshot } from "@app/versioning/versions";

type Context = { kind?: "component" | "page"; componentId?: string | null; entityId?: string; version?: string | null };
type Lookup = { key: string; version: string | null; error: string };

function versionNumber(value: unknown): number | null {
  if (typeof value !== "string" || !/^v[1-9][0-9]*$/.test(value)) return null;
  const number = Number(value.slice(1));
  return Number.isSafeInteger(number) ? number : null;
}

/** Паспорт даёт немедленную подпись chip; Go уточняет номер с учётом папок черновиков. */
export function useNextVersion(context: Context | null, open: boolean, pending: boolean) {
  useVersionSnapshot(); // Обновления identity.json через HMR должны менять подпись без закрытия чата.
  const kind = context?.kind === "page" ? "page" : "component";
  const id = kind === "page" ? context?.entityId : context?.componentId;
  const source = context?.version;
  const key = `${kind}:${id ?? ""}:${source ?? ""}`;
  const [lookup, setLookup] = useState<Lookup>({ key: "", version: null, error: "" });
  const counter = id ? getVersionIdentity(id)?.nextVersionNumber : undefined;
  const fallback = Number.isSafeInteger(counter) && counter! > 0 ? counter! : null;

  useEffect(() => {
    if (!open || !id || !source || pending) return;
    const controller = new AbortController();
    const endpoint = kind === "page" ? "pages" : "components";
    const parameter = kind === "page" ? "entityId" : "componentId";
    const url = `/ui-builder/${endpoint}/versions/prepare?${parameter}=${encodeURIComponent(id)}`;
    void (async () => {
      try {
        const response = await editorFetch(url, { signal: controller.signal });
        if (!response.ok) throw new Error((await response.text()) || "Не удалось получить следующую версию");
        const result = await response.json();
        if (versionNumber(result.nextVersion) === null) throw new Error("Некорректный номер следующей версии");
        if (!controller.signal.aborted) setLookup({ key, version: result.nextVersion, error: "" });
      } catch (cause) {
        if (!controller.signal.aborted) setLookup(previous => ({
          key, version: previous.key === key ? previous.version : null,
          error: cause instanceof Error ? cause.message : String(cause),
        }));
      }
    })();
    return () => controller.abort();
  }, [open, id, source, kind, key, pending]);

  const confirmed = lookup.key === key ? versionNumber(lookup.version) : null;
  const number = confirmed === null ? fallback : Math.max(confirmed, fallback ?? confirmed);
  return {
    version: open && id && source && number !== null ? `v${number}` : null,
    error: lookup.key === key ? lookup.error : "",
  };
}
