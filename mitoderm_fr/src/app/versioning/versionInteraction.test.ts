import { expect, it, vi } from 'vitest';
import { fireEvent } from '@testing-library/react';
import { isPointerOverVersionTarget, registerVersionTarget } from './versionInteraction';

it('keeps data-editor-tools usable inside an inspected component without inheriting toolbar CSS', () => {
  const scene = document.createElement('section'); scene.dataset.versionInspection = 'true';
  const controls = document.createElement('div'); controls.dataset.editorTools = '';
  const tool = document.createElement('button'), action = document.createElement('button');
  controls.append(tool); scene.append(controls, action); document.body.append(scene);
  const target = registerVersionTarget({ start: scene, contains: node => scene.contains(node), update: vi.fn() });
  try {
    fireEvent.pointerMove(tool, { ctrlKey: true }); expect(isPointerOverVersionTarget()).toBe(false);
    expect(fireEvent.click(tool)).toBe(true);
    expect(fireEvent.click(action)).toBe(false);
  } finally { target.dispose(); scene.remove(); }
});

it('logs the hovered DOM element and ignore reason without consuming the event or copying field values', () => {
  const log = vi.spyOn(console, 'info').mockImplementation(() => {});
  const scene = document.createElement('section');
  const input = document.createElement('input'); input.value = 'private-field-value';
  document.body.append(scene, input);
  const target = registerVersionTarget({ start: scene, contains: node => scene.contains(node), update: vi.fn() });
  try {
    fireEvent.pointerMove(input, { ctrlKey: true });
    expect(fireEvent.keyDown(input, { key: 'у', code: 'KeyE', ctrlKey: true })).toBe(true);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('element-under-pointer'), input);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('ignored'), expect.objectContaining({ reason: 'no-target-under-pointer' }));
    fireEvent.pointerMove(scene, { ctrlKey: true });
    log.mockClear();
    expect(fireEvent.keyDown(input, { key: 'e', code: 'KeyE', ctrlKey: true, repeat: true })).toBe(true);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('element-under-pointer'), scene);
    expect(log).toHaveBeenCalledWith(expect.stringContaining('ignored'), expect.objectContaining({ reason: 'repeat' }));
    expect(JSON.stringify(log.mock.calls)).not.toContain('private-field-value');
  } finally { target.dispose(); scene.remove(); input.remove(); log.mockRestore(); }
});
