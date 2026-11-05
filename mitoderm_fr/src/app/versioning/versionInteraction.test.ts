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
