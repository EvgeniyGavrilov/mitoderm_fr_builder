import { createPortal } from "react-dom";
import { requestEditAccess } from "../auth/access";
import { useEditorAuthenticated } from "../auth/useEditorAuthenticated";
import { type BuilderContext } from "./ComponentBuilder/context";
import { editorFetch } from "../auth/api";
import { isPointerOverVersionTarget } from "./versionInteraction";
import { useRef, useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from "react";

export type ComponentBuilderPlacement = {
  sourceFile: string;
  collection: string;
  index?: number;
  before?: string;
  after?: string;
};

export type ComponentBuilderRule = {
  id: string;
  label: string;
  description: string;
  kind: "section" | "cta" | "content" | "media";
  constraints: string[];
};

export type ComponentBlueprint = {
  id: string;
  label: string;
  description?: string;
  rules?: ComponentBuilderRule[];
};
// TODO
// COMPONENT_BUILDER_RULES — список вариантов секции для меню, которое открывается при клике на «+»:
// - section — секция с заголовком и текстом;
// - cta — блок с призывом к действию;
// - media — изображение или витрина;
// - content — текст и список преимуществ.
// Каждый вариант содержит название, описание и constraints — требования для AI, например использовать EditableText и сохранять версионирование.
// При выборе варианта openAgent(rule) передаёт его описание и требования в чат агента вместе с местом вставки.
// При создании пустого компонента через Ctrl + E эти правила не используются: createSection() отправляет запрос в Go, который копирует шаблон.
// Это подсказки для агента, а не программные проверки: сами по себе constraints не гарантируют соблюдение требований.
export const COMPONENT_BUILDER_RULES: ComponentBuilderRule[] = [
  {
    id: "section",
    label: "Section",
    description: "Full-width content block with heading and copy.",
    kind: "section",
    constraints: ["keeps layout in flow", "uses EditableText with translationKey", "preserves versioning"],
  },
  {
    id: "cta",
    label: "CTA",
    description: "Action-oriented block for conversion or signup.",
    kind: "cta",
    constraints: ["keeps form behavior intact", "preserves submit flow", "uses one source of truth for copy"],
  },
  {
    id: "media",
    label: "Media block",
    description: "Image or showcase block with supporting copy.",
    kind: "media",
    constraints: ["maintains aspect ratio", "keeps alt/label metadata", "does not break positioning"],
  },
  {
    id: "content",
    label: "Content stack",
    description: "Text and feature rows for supporting content.",
    kind: "content",
    constraints: ["one logical block per UI section", "do not break links or buttons", "keep accessibility labels"],
  },
];

export function ComponentBuilder({
  sourceFile,
  collection,
  index,
  before,
  after,
  blueprint,
  rules = COMPONENT_BUILDER_RULES,
  onSelect,
  children,
}: ComponentBuilderPlacement & {
  blueprint?: ComponentBlueprint;
  rules?: ComponentBuilderRule[];
  onSelect?: (rule: ComponentBuilderRule) => void;
  children?: ReactNode;
}) {
  const authenticated = useEditorAuthenticated();
  const editorMode = import.meta.env.DEV && import.meta.env.MODE === "versions";
  const creating = useRef(false);
  const anchor = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ left: 0, top: 0, width: 0 });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [visible, setVisible] = useState(false);
  const [open, setOpen] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Слой в body выходит из isolation родителя; маркер сохраняет место вставки.
  useLayoutEffect(() => {
    if (!editorMode || !authenticated || (!visible && !open && !busy && !error)) return;
    let frame: number;
    const measure = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (rect) setPosition(previous => previous.left === rect.left && previous.top === rect.top && previous.width === rect.width
        ? previous : { left: rect.left, top: rect.top, width: rect.width });
      // Следуем за прокруткой, HMR и анимациями соседних секций.
      frame = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(frame);
  }, [editorMode, authenticated, visible, open, busy, error]);

  const label = blueprint?.label ??
    (before && after ? `Add block between ${after} and ${before}` :
      before ? `Add block before ${before}` :
      after ? `Add block after ${after}` :
      index !== undefined ? `Add block at position ${index + 1}` : "Add block");

  useEffect(() => {
    const isControlKey = (event: KeyboardEvent) => event.key === "Control" || event.code === "ControlLeft" || event.code === "ControlRight";
    const isEditShortcut = (event: KeyboardEvent) => {
      const key = event.key?.toLowerCase();
      const code = event.code?.toLowerCase();
      const isE = key === "e" || code === "keye";
      return (event.ctrlKey || event.metaKey) && isE && !event.altKey && !event.shiftKey && !event.repeat && !event.isComposing;
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (editorMode && authenticated && isControlKey(event)) {
        setVisible(true);
        return;
      }
      if (isEditShortcut(event) && visible && hovered && !open) {
        // Hover can survive layout/HMR changes. A component under the pointer
        // owns this shortcut regardless of window listener registration order.
        if (event.defaultPrevented || isPointerOverVersionTarget()) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        void createSection();
        return;
      }
    };
    const handleKeyUp = (event: KeyboardEvent) => {
      if (isControlKey(event)) {
        setVisible(false);
      }
    };
    const handleBlur = () => {
      setVisible(false);
      setOpen(false);
    };

    window.addEventListener("keydown", handleKeyDown, true);
    window.addEventListener("keyup", handleKeyUp, true);
    window.addEventListener("blur", handleBlur);

    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      window.removeEventListener("keyup", handleKeyUp, true);
      window.removeEventListener("blur", handleBlur);
    };
  }, [after, before, hovered, index, label, open, visible, authenticated, editorMode, sourceFile, collection]);

  const summary = useMemo(() => {
    if (blueprint?.description) return blueprint.description;
    if (before && after) return `Insert a new block between ${after} and ${before}.`;
    if (before) return `Insert a new block before ${before}.`;
    if (after) return `Insert a new block after ${after}.`;
    return "The new block should preserve flow, localization, and versioned component rules.";
  }, [after, before, blueprint?.description]);

  async function createSection() {
    if (creating.current) return;
    creating.current = true;
    setBusy(true);
    setError("");
    try {
      const state = await editorFetch(`/ui-builder/component-builder?sourceFile=${encodeURIComponent(sourceFile)}`);
      if (!state.ok) throw new Error(await state.text());
      const { revision } = await state.json();
      const response = await editorFetch("/ui-builder/component-builder", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourceFile, expectedRevision: revision,
          label: "Новая секция", placement: { afterKey: after ?? null, beforeKey: before ?? null },
        }),
      });
      if (!response.ok) throw new Error(await response.text());
      // Vite обновляет JSON и реестр независимо от компонента-владельца списка.
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Не удалось создать секцию");
    } finally {
      creating.current = false;
      setBusy(false);
    }
  }

  function openAgent(rule?: ComponentBuilderRule) {
    requestEditAccess(() => {
      const builder: BuilderContext = {
        sourceFile, collection, afterKey: after ?? null, beforeKey: before ?? null,
        rule: rule ? { id: rule.id, description: rule.description, constraints: rule.constraints } : undefined,
      };
      window.dispatchEvent(new CustomEvent("mitoderm-agent-open", { detail: { builder } }));
      setOpen(false);
    });
  }

  // Маркеры не попадают в публичную страницу и исчезают при выходе.
  if (!editorMode || !authenticated) return null;

  return (
    <>
      <div ref={anchor} data-component-builder-anchor style={{ height: 0, margin: 0 }} />
      {createPortal(<div
      data-component-builder={visible || open ? "true" : undefined}
      aria-hidden={!visible && !open}
      style={{
        position: "fixed",
        ...position,
        height: 0,
        margin: 0,
        opacity: visible || open ? 1 : 0,
        pointerEvents: visible || open ? "auto" : "none",
        transition: "opacity 120ms ease",
        zIndex: 80,
      }}
    >
      {(visible || open) && (
        <>
          <div
            aria-hidden="true"
            style={{
              position: "absolute",
              left: 0,
              right: 0,
              top: "50%",
              transform: "translateY(-50%)",
              height: 4,
              borderRadius: 999,
              // background: "var(--mito-gold, #f2c94c)",
              boxShadow: "0 0 0 1px rgba(0,0,0,0.04)",
              pointerEvents: "none",
            }}
          />
          {!open ? (
            <button
              type="button"
              aria-label={label}
              title={label}
              onMouseEnter={() => setHovered(true)}
              onMouseLeave={() => setHovered(false)}
              onFocus={() => setHovered(true)}
              onBlur={() => setHovered(false)}
              onClick={() => setOpen(true)}
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                width: 30,
                height: 30,
                borderRadius: "50%",
                border: "none",
                background: "var(--mito-gold, #f2c94c)",
                color: "#fff",
                fontSize: 22,
                lineHeight: 1,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                boxShadow: "0 8px 18px rgba(242, 201, 76, 0.32)",
                cursor: "pointer",
                zIndex: 10,
              }}
            >
              <div>ctrl+e</div>
              {/* <div>add new section</div> */}
            </button>
          ) : (
            <div
              role="dialog"
              aria-label={label}
              data-component-builder-panel="true"
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                transform: "translate(-50%, -50%)",
                width: 360,
                maxWidth: "calc(100vw - 32px)",
                padding: "12px 12px 8px",
                borderRadius: 16,
                background: "rgba(17, 15, 14, 0.95)",
                border: "1px solid rgba(242, 201, 76, 0.45)",
                boxShadow: "0 28px 55px rgba(0, 0, 0, 0.28)",
                color: "#f7f2e8",
                zIndex: 120,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <strong style={{ fontSize: 14, letterSpacing: "0.08em", textTransform: "uppercase", color: "#f7d86d" }}>{label}</strong>
                <button type="button" aria-label="Close component builder" onClick={() => setOpen(false)} style={{ border: "none", background: "transparent", color: "#fff", cursor: "pointer", fontSize: 18 }}>×</button>
              </div>
              <p style={{ margin: "0 0 10px", lineHeight: 1.5, color: "#efe4d0", fontSize: 13 }}>{summary}</p>
              <div style={{ display: "grid", gap: 8 }}>
                {rules.map((rule) => (
                  <button
                    key={rule.id}
                    type="button"
                    onClick={() => {
                      openAgent(rule);
                      onSelect?.(rule);
                      setOpen(false);
                    }}
                    style={{
                      width: "100%",
                      border: "1px solid rgba(242, 201, 76, 0.32)",
                      borderRadius: 12,
                      background: "rgba(242, 201, 76, 0.06)",
                      color: "#f7f2e8",
                      padding: "10px 12px",
                      textAlign: "left",
                      cursor: "pointer",
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <span style={{ fontWeight: 700 }}>{rule.label}</span>
                      <span style={{ fontSize: 11, opacity: 0.8, textTransform: "uppercase" }}>{rule.kind}</span>
                    </div>
                    <small style={{ display: "block", marginTop: 4, color: "#d7ebff", lineHeight: 1.4 }}>{rule.description}</small>
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                      {rule.constraints.map((constraint) => (
                        <span key={constraint} style={{ borderRadius: 999, background: "rgba(255,255,255,0.08)", padding: "4px 7px", fontSize: 10, opacity: 0.9 }}>{constraint}</span>
                      ))}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
      {busy && <span role="status">Создаём секцию…</span>}
      {error && <div role="alert" style={{ position: "absolute", background: "#202020", color: "white", padding: 12 }}>{error}</div>}
      </div>, document.body)}
      {children}
    </>
  );
}
