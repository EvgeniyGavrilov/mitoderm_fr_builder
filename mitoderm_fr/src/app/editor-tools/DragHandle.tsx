import { GripVertical } from 'lucide-react';
import type { ComponentProps } from 'react';
import './DragHandle.css';

/** Visible, focusable grip shared by movable editor panels. */
export function DragHandle({ label, hint = label, ...props }: Omit<ComponentProps<'button'>, 'children'> & { label: string; hint?: string }) {
  return <button {...props} type="button" className="editor-drag-handle" data-editor-tools aria-label={label} title={hint}>
    <GripVertical size={18} aria-hidden="true" /><span>{label}</span>
  </button>;
}
