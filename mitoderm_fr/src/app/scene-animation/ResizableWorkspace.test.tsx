import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { ResizableWorkspace } from './ResizableWorkspace';
beforeEach(() => localStorage.clear());
afterEach(cleanup);
const workspace = () => <ResizableWorkspace storageKey="scene"><aside>Objects</aside><main>Settings</main></ResizableWorkspace>;
it('resizes by dragging and restores the persisted width after reopening', async () => {
  const user = userEvent.setup(), view = render(workspace());
  const handle = screen.getByRole('separator', { name: 'Ширина меню объектов' });
  await user.pointer([{ keys: '[MouseLeft>]', target: handle, coords: { clientX: 190 } }, { target: handle, coords: { clientX: 320 } }, { keys: '[/MouseLeft]', target: handle }]);
  expect(handle).toHaveAttribute('aria-valuenow', '320');
  expect(localStorage.getItem('scene:sidebar-width')).toBe('320');
  view.unmount(); render(workspace());
  expect(screen.getByRole('separator')).toHaveAttribute('aria-valuenow', '320');
});
it('supports keyboard resizing, clamps extremes and resets on double click', () => {
  render(workspace()); const handle = screen.getByRole('separator');
  fireEvent.keyDown(handle, { key: 'ArrowRight' }); expect(handle).toHaveAttribute('aria-valuenow', '198');
  fireEvent.keyDown(handle, { key: 'Home' }); fireEvent.keyDown(handle, { key: 'ArrowLeft' }); expect(handle).toHaveAttribute('aria-valuenow', '120');
  fireEvent.keyDown(handle, { key: 'End' }); fireEvent.keyDown(handle, { key: 'ArrowRight' }); expect(handle).toHaveAttribute('aria-valuenow', '520');
  fireEvent.doubleClick(handle); expect(handle).toHaveAttribute('aria-valuenow', '190');
});
