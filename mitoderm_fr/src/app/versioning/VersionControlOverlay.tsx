import { useLayoutEffect, useRef, useState, type ReactNode, type CSSProperties } from "react";
import { registerVersionTarget } from "./versionInteraction";
import { VersionInspectionProvider, useVersionInspection } from "./EditingContext";
import { createPortal } from "react-dom";
import { getControlTop } from "./controlPosition";
import { componentLayoutRoots } from '@app/component-layout/ComponentLayout';

type Bounds = { left: number; top: number; width: number; height: number };

/** No layout wrapper: implementations remain direct flex/grid items of their parent. */
export function VersionControlOverlay({ children, control, version, muted = false, onSelectionChange }: { children: ReactNode; control: ReactNode | ((close: () => void) => ReactNode); version?: string; muted?: boolean; onSelectionChange?: (selected: boolean) => void }) {
  const start = useRef<HTMLSpanElement>(null);
  const end = useRef<HTMLSpanElement>(null);
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const toolsAnchor = useRef<HTMLDivElement>(null);
  const [controlTop, setControlTop] = useState<number | null>(null);

  const [interaction, setInteraction] = useState({ hovered: false, selected: false });
  const [accessPending, setAccessPending] = useState(false);
  const registration = useRef<ReturnType<typeof registerVersionTarget> | null>(null);
  const parentInspection = useVersionInspection();
  const active = interaction.hovered || interaction.selected;
  const previousVersion = useRef(version);
  const hiddenPageBlock = useRef(muted);
  useLayoutEffect(() => { hiddenPageBlock.current = muted; }, [muted]);

  useLayoutEffect(() => {
    const target = registerVersionTarget({
      start: start.current!,
      onAccessPending: setAccessPending,
      isHiddenPageBlock: () => hiddenPageBlock.current,
      contains(node) {
        let root = start.current?.nextElementSibling;
        while (root && root !== end.current) {
          if (!root.hasAttribute("hidden") && root.contains(node)) return true;
          root = root.nextElementSibling;
        }
        return false;
      },
      update(hovered, selected) {
        setInteraction((previous) => previous.hovered === hovered && previous.selected === selected ? previous : { hovered, selected });
      },
    });
    registration.current = target;
    return () => { target.dispose(); registration.current = null; };
  }, []);

  useLayoutEffect(() => {
    onSelectionChange?.(interaction.selected || accessPending);
  }, [interaction.selected, accessPending, onSelectionChange]);

  useLayoutEffect(() => {
    if (!muted) return;
    const roots: Element[] = [];
    let node = start.current?.nextElementSibling;
    while (node && node !== end.current) {
      for (const root of componentLayoutRoots(node)) {
        if (!root.hasAttribute('hidden')) { root.setAttribute('data-page-hidden-preview', 'true'); roots.push(root); }
      }
      node = node.nextElementSibling;
    }
    return () => roots.forEach(root => root.removeAttribute('data-page-hidden-preview'));
  }, [muted, version]);

  useLayoutEffect(() => {
    if (previousVersion.current === version) return;
    previousVersion.current = version;
    const wasSelected = interaction.selected;
    // Keep the registration/selection active when switching versions so the
    // overlay remains open. Force a bounds recomputation so the overlay can
    // adapt to the new implementation's size.
    if (!wasSelected) return;
    // The new implementation may have a different height. Keep the component
    // being compared visible, without moving to unrelated instances elsewhere.
    let root = start.current?.nextElementSibling;
    while (root && root !== end.current) {
      const content = componentLayoutRoots(root).find(node => node instanceof HTMLElement && !node.hidden && getComputedStyle(node).display !== 'none') as HTMLElement | undefined;
      if (content) {
        content.scrollIntoView?.({ block: "nearest", inline: "nearest", behavior: "instant" });
        break;
      }
      root = root.nextElementSibling;
    }
  }, [version, interaction.selected]);

  useLayoutEffect(() => {
    if (!active) return;
    let frame: number;
    const measure = () => {
      const boxes: DOMRect[] = [];
      let node = start.current?.nextElementSibling;
      while (node && node !== end.current) {
        for (const root of componentLayoutRoots(node)) {
          if (!root.hasAttribute("hidden") && getComputedStyle(root).display !== "none") boxes.push(root.getBoundingClientRect());
        }
        node = node.nextElementSibling;
      }
      let next: Bounds | null = null;
      if (boxes.length) {
        const left = Math.min(...boxes.map((box) => box.left));
        const top = Math.min(...boxes.map((box) => box.top));
        next = {
          left, top,
          width: Math.max(...boxes.map((box) => box.right)) - left,
          height: Math.max(...boxes.map((box) => box.bottom)) - top,
        };
      }
      setBounds((previous) => previous?.left === next?.left && previous?.top === next?.top
        && previous?.width === next?.width && previous?.height === next?.height ? previous : next);
      // Measure the complete panel, including its padding and changing input/errors.
      const row = toolsAnchor.current?.querySelector(".version-tools-row");
      setControlTop(next ? getControlTop(next.top, next.height, window.innerHeight, row?.getBoundingClientRect().height ?? 0) : null);
      // Also follows fixed elements, Motion transforms and layouts with several roots.
      frame = requestAnimationFrame(measure);
    };
    measure();
    return () => cancelAnimationFrame(frame);
  }, [active, version]);

  return <>
    <span hidden aria-hidden="true" ref={start} />
    <VersionInspectionProvider value={parentInspection || interaction.selected}>{children}</VersionInspectionProvider>
    <span hidden aria-hidden="true" ref={end} />
    {active && bounds && createPortal(
      <div className="version-control-overlay version-control-highlight" data-version-selected={interaction.selected ? "true" : undefined}
        style={{ ...bounds, "--version-control-height": `${bounds.height}px` } as CSSProperties}>
        {interaction.selected && <div ref={toolsAnchor} className="version-tools-anchor"
          style={{ top: controlTop ?? 0, visibility: controlTop === null ? "hidden" : "visible" }}>
          {typeof control === "function" ? control(() => registration.current?.close()) : control}
        </div>}
      </div>,
      document.body,
    )}
  </>;
}
