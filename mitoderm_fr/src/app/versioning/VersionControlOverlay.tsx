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
  const initialToolsWidth = useRef<number | null>(null);
  const initialMeasurement = useRef({ width: 0, stableFrames: 0, frames: 0 });
  const [toolsWidth, setToolsWidth] = useState(0);
  const [toolsReady, setToolsReady] = useState(false);
  const [controlTop, setControlTop] = useState<number | null>(null);

  const [interaction, setInteraction] = useState({ hovered: false, selected: false });
  useLayoutEffect(() => {
    if (!interaction.selected) { initialToolsWidth.current = null; initialMeasurement.current = { width: 0, stableFrames: 0, frames: 0 }; setToolsWidth(0); setToolsReady(false); }
  }, [interaction.selected]);
  const [pointer, setPointer] = useState<{ x: number; y: number } | null>(null);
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
      update(hovered, selected, position) {
        setInteraction((previous) => previous.hovered === hovered && previous.selected === selected ? previous : { hovered, selected });
        setPointer(previous => previous?.x === position?.x && previous?.y === position?.y ? previous : position);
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
    let lastFrame = performance.now();
    const measure = (animationFrame = false, scheduleFrame = true) => {
      if (animationFrame && scheduleFrame) lastFrame = performance.now();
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
      const tools = toolsAnchor.current?.querySelector<HTMLElement>('.version-tools-row');
      if (toolsAnchor.current && !tools) setToolsReady(true);
      if (initialToolsWidth.current === null && tools && !tools.hasAttribute('data-layout-pending')) {
        const width = tools.getBoundingClientRect().width;
        if (width > 0) {
          const initial = initialMeasurement.current;
          if (Math.abs(initial.width - width) > 0.5) {
            initial.width = width;
            initial.stableFrames = 0;
            setToolsWidth(width);
          } else if (animationFrame) initial.stableFrames++;
          if (animationFrame) initial.frames++;
          if (initial.stableFrames >= 2 || initial.frames >= 12) {
            initialToolsWidth.current = width;
            setToolsReady(true);
          }
        }
      }
      const handle = toolsAnchor.current?.querySelector(".version-tools-row .editor-drag-handle");
      setControlTop(next ? getControlTop(next.top, next.height, window.innerHeight, handle?.getBoundingClientRect().height ?? 0) : null);
      // Also follows fixed elements, Motion transforms and layouts with several roots.
      if (scheduleFrame) frame = requestAnimationFrame(() => measure(true));
    };
    measure();
    // In a throttled or background tab requestAnimationFrame can be suspended.
    const fallback = window.setInterval(() => {
      if (initialToolsWidth.current === null && performance.now() - lastFrame >= 80) measure(true, false);
    }, 80);
    return () => { cancelAnimationFrame(frame); window.clearInterval(fallback); };
  }, [active, interaction.selected, Boolean(bounds), version]);

  return <>
    <span hidden aria-hidden="true" ref={start} />
    <VersionInspectionProvider value={parentInspection || interaction.selected}>{children}</VersionInspectionProvider>
    <span hidden aria-hidden="true" ref={end} />
    {interaction.hovered && pointer && version && createPortal(
      <div className="version-control-cursor-label" data-editor-tools aria-hidden="true" style={{ left: pointer.x, top: pointer.y, pointerEvents: 'none' }}>{version.split('/')[0]}</div>, document.body,
    )}
    {active && bounds && createPortal(
      <div className="version-control-overlay version-control-highlight" data-version-selected={interaction.selected ? "true" : undefined}
        style={{ ...bounds, "--version-control-height": `${bounds.height}px` } as CSSProperties}>
        {interaction.selected && <div ref={toolsAnchor} className="version-tools-anchor"
          data-side="left"
          style={{ left: Math.max(0, (bounds.width - toolsWidth) / 2), top: controlTop ?? 0, visibility: controlTop === null ? "hidden" : "visible", opacity: toolsReady ? 1 : 0, pointerEvents: toolsReady ? undefined : 'none', '--version-tools-available': `${Math.max(1, Math.min(bounds.width, window.innerWidth))}px` } as CSSProperties}>
          {typeof control === "function" ? control(() => registration.current?.close()) : control}
        </div>}
      </div>,
      document.body,
    )}
  </>;
}
