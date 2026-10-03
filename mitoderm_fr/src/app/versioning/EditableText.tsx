import { createElement, forwardRef, useCallback, useEffect, useRef, useState, type ForwardedRef, type Ref, type ReactElement, type ComponentPropsWithoutRef, type ElementType, type ReactNode } from "react";
import { useOptionalLang, type Localized } from "@i18n/i18n";
import type { DictKey } from "@i18n/dictionary";
import { useEditorAuthenticated } from "../auth/useEditorAuthenticated";
import { EditingAvailabilityProvider, editingTextClass, useTextEditingEnabled, useVersionInspection } from "./EditingContext";

import { ACTIVATE_TEXT_EVENT, releaseText, selectText, useTextSelection } from "./textSelection";

export type EditableTextProps<T extends ElementType = "span"> = {
  as?: T;
  editField?: "text" | "placeholder";
  translationKey?: DictKey;
  localized?: Localized;
  prefix?: ReactNode;
  suffix?: ReactNode;
  children?: ReactNode;
} & Omit<ComponentPropsWithoutRef<T>, "as" | "children" | "prefix" | "suffix">;

/** Preserve the text element; double-click selects it for editing. */
function EditableTextImpl<T extends ElementType = "span">({
  as, editField = "text", translationKey, localized, prefix, suffix, children, ...props
}: EditableTextProps<T>, forwardedRef: ForwardedRef<HTMLElement>) {
  const language = useOptionalLang();
  const authenticated = useEditorAuthenticated();
  const inspecting = useVersionInspection();
  const editingAvailable = useTextEditingEnabled();
  const enabled = editingAvailable && (editField === "text" || (inspecting && (translationKey !== undefined || localized !== undefined || Boolean(props.placeholder))));
  const anchor = useRef<HTMLElement | null>(null);
  const [identity] = useState(() => Symbol("editable-text"));
  const selected = useTextSelection(identity);
  const [inline, setInline] = useState(false);
  const attachRef = useCallback((node: HTMLElement | null) => {
    anchor.current = node;
    if (typeof forwardedRef === "function") forwardedRef(node);
    else if (forwardedRef) forwardedRef.current = node;
  }, [forwardedRef]);
  const activate = useCallback(() => {
    if (!authenticated) return;
    const node = anchor.current;
    if (!node) return;
    // Inspection routes double-clicks here through ACTIVATE_TEXT_EVENT,
    // bypassing React mouse handlers to prevent application actions.
    const style = getComputedStyle(node);
    setInline(style.display === "inline" && !["absolute", "fixed", "sticky"].includes(style.position));
    selectText(identity, node);
    node.focus({ preventScroll: true });
  }, [authenticated, identity, translationKey]);
  useEffect(() => {
    const node = anchor.current;
    if (!enabled || !node) return;
    node.addEventListener(ACTIVATE_TEXT_EVENT, activate);
    return () => node.removeEventListener(ACTIVATE_TEXT_EVENT, activate);
  }, [activate, enabled]);
  if (!language && (translationKey !== undefined || localized !== undefined)) {
    throw new Error("EditableText translations require LanguageProvider");
  }
  const content = translationKey !== undefined ? language!.t(translationKey) : localized !== undefined ? language!.tr(localized) : children;
  useEffect(() => () => releaseText(identity), [identity, enabled, translationKey, localized]);

  // Clear underlying input/textarea when editing is enabled or this element
  // becomes the selected editable target. Preserve the previous value in
  // a data attribute and restore it once editing is fully disabled.
  useEffect(() => {
    const node = anchor.current;
    if (!node) return;
    if (!(node instanceof HTMLInputElement) && !(node instanceof HTMLTextAreaElement)) return;

    const shouldClear = Boolean(enabled || selected);
    if (shouldClear) {
      // Only stash the original value once.
      if (node.dataset.editableOldValue === undefined) node.dataset.editableOldValue = node.value;
      try { node.value = ""; } catch (e) { /* ignore DOM write failures */ }
    } else {
      const prev = node.dataset.editableOldValue;
      if (prev !== undefined) {
        try { node.value = prev; } catch (e) { /* ignore */ }
        delete node.dataset.editableOldValue;
      }
    }

    return () => {
      const prev = node.dataset.editableOldValue;
      if (prev !== undefined) {
        try { node.value = prev; } catch (e) { /* ignore */ }
        delete node.dataset.editableOldValue;
      }
    };
  }, [enabled, selected]);

  // Подсвечиваем отсутствие ключа только после подтверждённого входа в редактор.
  const baseClass = enabled ? editingTextClass(selected, props.className, inline) : props.className;
  const finalClassName = authenticated && translationKey === undefined ? [baseClass, "noTranslationKey"].filter(Boolean).join(" ") : baseClass;

  const element = createElement(as ?? "span", {
    ...props,
    ref: attachRef,
    className: finalClassName,
    ...(inspecting ? { "data-version-inspection": "true" } : {}),
    ...(editField === "placeholder" ? {
      placeholder: translationKey !== undefined || localized !== undefined ? content : props.placeholder,
      readOnly: inspecting || props.readOnly,
    } : {}),
    ...(enabled ? {
      "data-editable-text": "true",
      "data-translation-key": translationKey,
      "data-editable-field": editField,
      "data-text-selected": selected ? "true" : undefined,
      tabIndex: props.tabIndex ?? 0,
      // Only freeze navigation while this component is being inspected.
      // Merely running dev:versions must not disable ordinary links.
      onClick: (event: React.MouseEvent<HTMLElement>) => {
        if (inspecting && event.currentTarget.closest("a[href]")) {
          event.preventDefault();
          event.stopPropagation();
          return;
        }
        props.onClick?.(event);
      },
      onDoubleClick: (event: React.MouseEvent<HTMLElement>) => {
        if (!authenticated) {
          props.onDoubleClick?.(event);
          return;
        }
        if (!inspecting) props.onDoubleClick?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        activate();
      },
    } : {}),
  }, editField === "placeholder" ? children
    : prefix === undefined && suffix === undefined ? content
    : <>{prefix}{content}{suffix}</>);

  return <EditingAvailabilityProvider value={false}>{element}</EditingAvailabilityProvider>;
}

export const EditableText = forwardRef(EditableTextImpl) as <T extends ElementType = "span">(
  props: EditableTextProps<T> & { ref?: Ref<HTMLElement> },
) => ReactElement;
