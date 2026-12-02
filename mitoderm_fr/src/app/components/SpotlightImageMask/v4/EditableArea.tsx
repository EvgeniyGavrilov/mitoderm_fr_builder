import "./EditableArea.css";
import { useRef, type CSSProperties, type ReactNode } from "react";
import { useEditorAuthenticated } from "@app/auth/useEditorAuthenticated";
import { useTextEditingEnabled, useVersionInspection } from "@app/versioning/EditingContext";

/** Centre x/y and width/height as percentages of the positioned parent. */
export type AreaBounds = [number, number, number, number];
type Mode = "move" | "resize";
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export function adjustArea([x, y, w, h]: AreaBounds, dx: number, dy: number, mode: Mode): AreaBounds {
  if (mode === "resize") return [x, y, clamp(w + dx * 2, 1, Math.min(x, 100 - x) * 2), clamp(h + dy * 2, 1, Math.min(y, 100 - y) * 2)];
  return [clamp(x + dx, w / 2, 100 - w / 2), clamp(y + dy, h / 2, 100 - h / 2), w, h];
}

/** Controlled wrapper; the owner decides how and where to persist bounds. */
export function EditableArea({ bounds, onChange, label, children }: { bounds: AreaBounds; onChange: (bounds: AreaBounds) => void; label: string; children: ReactNode }) {
  const inspect = useVersionInspection();
  const enabled = useTextEditingEnabled();
  const authenticated = useEditorAuthenticated();
  const editing = inspect && enabled && authenticated;
  const area = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: number; x: number; y: number; initial: AreaBounds; mode: Mode; width: number; height: number } | null>(null);
  const [x, y, width, height] = bounds;
  const style: CSSProperties = { left: `${x}%`, top: `${y}%`, width: `${width}%`, height: `${height}%` };
  const start = (event: React.PointerEvent<HTMLButtonElement>, mode: Mode) => {
    if (event.button !== 0) return;
    const parent = area.current?.parentElement?.getBoundingClientRect();
    if (!parent?.width || !parent.height) return;
    event.preventDefault(); event.stopPropagation();
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, initial: bounds, mode, width: parent.width, height: parent.height };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: React.PointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    onChange(adjustArea(d.initial, (event.clientX - d.x) * 100 / d.width, (event.clientY - d.y) * 100 / d.height, d.mode));
  };
  const end = (event: React.PointerEvent<HTMLButtonElement>) => { if (drag.current?.id === event.pointerId) drag.current = null; };
  const key = (event: React.KeyboardEvent<HTMLButtonElement>, mode: Mode) => {
    const delta = event.shiftKey ? 1 : .1;
    const dx = event.key === "ArrowRight" ? delta : event.key === "ArrowLeft" ? -delta : 0;
    const dy = event.key === "ArrowDown" ? delta : event.key === "ArrowUp" ? -delta : 0;
    if (dx || dy) { event.preventDefault(); onChange(adjustArea(bounds, dx, dy, mode)); }
  };
  return <div ref={area} className="editable-area" style={style} data-area-editing={editing || undefined}>
    {children}
    {editing && <>
      <button data-editor-tools type="button" className="editable-area__move" aria-label={`Move ${label}`} onPointerDown={(e) => start(e, "move")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={(e) => key(e, "move")} />
      <button data-editor-tools type="button" className="editable-area__resize" aria-label={`Resize ${label}`} onPointerDown={(e) => start(e, "resize")} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onKeyDown={(e) => key(e, "resize")} />
    </>}
  </div>;
}
