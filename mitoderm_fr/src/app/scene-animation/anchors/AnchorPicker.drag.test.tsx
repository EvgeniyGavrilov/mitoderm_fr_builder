import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { AnchorPicker } from './AnchorPicker';

beforeEach(() => {
  vi.stubGlobal('PointerEvent', class extends MouseEvent {
    pointerId: number;
    constructor(type: string, init: PointerEventInit = {}) { super(type, init); this.pointerId = init.pointerId ?? 1; }
  });
});
function setup() {
  const choose = vi.fn(), cancel = vi.fn(), navigate = vi.fn();
  const view = render(<><button id="navigation-action" onClick={navigate}>Navigation</button>
    <AnchorPicker initialMode="action" onChoose={choose} onCancel={cancel} /></>);
  const panel = screen.getByRole('dialog'), handle = screen.getByRole('button', { name: 'Переместить панель' });
  vi.spyOn(panel, 'getBoundingClientRect').mockImplementation(() => {
    const [, x, y] = panel.style.transform.match(/translate\(([-\d.]+)px, ([-\d.]+)px\)/)!;
    return { left: 200 + Number(x), top: 14 + Number(y), width: 560, height: 240 } as DOMRect;
  });
  handle.setPointerCapture = vi.fn(); handle.hasPointerCapture = vi.fn(() => true); handle.releasePointerCapture = vi.fn();
  return { panel, handle, choose, cancel, navigate, view };
}
it('moves only from the grip and allows choosing a navigation button after release', () => {
  const { panel, handle, choose, navigate } = setup();
  const initial = panel.style.transform;
  for (const element of [panel, panel.querySelector('strong')!, screen.getByRole('combobox')]) {
    fireEvent.pointerDown(element, { button: 0, clientX: 250, clientY: 30 });
    fireEvent.pointerMove(element, { clientX: 250, clientY: 330 });
    expect(panel.style.transform).toBe(initial);
  }
  expect(handle.setPointerCapture).not.toHaveBeenCalled();
  fireEvent.pointerDown(handle, { button: 2 });
  expect(handle).not.toHaveAttribute('data-dragging');
  fireEvent.pointerDown(handle.querySelector('svg')!, { button: 0, pointerId: 1, clientX: 250, clientY: 30 });
  expect(handle.setPointerCapture).toHaveBeenCalledWith(1);
  expect(handle).toHaveAttribute('data-dragging', 'true');
  fireEvent.pointerMove(handle, { pointerId: 2, clientX: 250, clientY: 330 });
  expect(panel.style.transform).toBe(initial);
  fireEvent.pointerMove(handle, { pointerId: 1, clientX: 250, clientY: 330 });
  expect(panel.style.transform).toBe('translateX(-50%) translate(0px, 300px)');
  fireEvent.pointerUp(handle, { pointerId: 1 });
  expect(handle).not.toHaveAttribute('data-dragging');
  expect(handle.releasePointerCapture).toHaveBeenCalledWith(1);
  fireEvent.click(handle);
  expect(choose).not.toHaveBeenCalled();
  const action = screen.getByRole('button', { name: 'Navigation' });
  fireEvent.pointerMove(action); fireEvent.click(action);
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ element: action }));
  expect(navigate).not.toHaveBeenCalled();
});
it.each(['pointerCancel', 'lostPointerCapture'] as const)('clamps to the viewport and ends on %s', event => {
  const { panel, handle } = setup();
  fireEvent.pointerDown(handle, { button: 0, clientX: 250, clientY: 30 });
  fireEvent.pointerMove(handle, { clientX: -1000, clientY: -1000 });
  expect(panel.style.transform).toBe('translateX(-50%) translate(-200px, -14px)');
  fireEvent[event](handle);
  fireEvent.pointerMove(handle, { clientX: 400, clientY: 400 });
  expect(panel.style.transform).toBe('translateX(-50%) translate(-200px, -14px)');
  expect(handle).not.toHaveAttribute('data-dragging');
});
it('supports arrow keys, keeps the panel reachable after resize, and preserves controls', () => {
  const { panel, handle, choose, cancel, view } = setup();
  fireEvent.keyDown(handle, { key: 'ArrowDown', shiftKey: true });
  fireEvent.keyDown(handle, { key: 'ArrowRight' });
  expect(panel.style.transform).toBe('translateX(-50%) translate(10px, 50px)');
  vi.stubGlobal('innerWidth', 600); vi.stubGlobal('innerHeight', 300);
  fireEvent.resize(window);
  expect(panel.style.transform).toBe('translateX(-50%) translate(-160px, 46px)');
  fireEvent.change(screen.getByRole('combobox'), { target: { value: 'heading' } });
  expect(screen.getByRole('combobox')).toHaveValue('heading');
  fireEvent.click(screen.getByRole('button', { name: 'Отменить выбор' }));
  expect(cancel).toHaveBeenCalledOnce(); expect(choose).not.toHaveBeenCalled();
  view.unmount(); fireEvent.resize(window);
});

it('continues a captured gesture without jumping after a viewport resize', () => {
  const { panel, handle } = setup();
  fireEvent.pointerDown(handle, { button: 0, clientX: 250, clientY: 30 });
  fireEvent.pointerMove(handle, { clientX: 250, clientY: 330 });
  vi.stubGlobal('innerHeight', 500);
  fireEvent.resize(window);
  expect(panel.style.transform).toBe('translateX(-50%) translate(0px, 246px)');
  fireEvent.pointerMove(handle, { clientX: 250, clientY: 320 });
  expect(panel.style.transform).toBe('translateX(-50%) translate(0px, 236px)');
  fireEvent.pointerUp(handle);
});
