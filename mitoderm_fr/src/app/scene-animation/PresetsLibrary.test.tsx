import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PresetsLibrary } from './PresetsLibrary';
import { BUILTIN_PRESETS, PRESET_STORAGE_KEY, parsePresets } from './presets';
import { emptyProject } from './model';
beforeEach(() => localStorage.clear());
afterEach(cleanup);
it('instantiates the built-in preset on the selected object', () => {
  const onApply = vi.fn();
  render(<PresetsLibrary project={emptyProject()} targetId="card" onApply={onApply} />);
  fireEvent.click(screen.getByText('Добавить пресет в проект'));
  const [project, clipId] = onApply.mock.calls[0];
  expect(project.bindings[0].targetId).toBe('card'); expect(project.clips[0].id).toBe(clipId);
  expect(project.anchors[0].endSelector).toBe('footer[data-version]');
});
it('stores a reusable user preset independently from the current scene and can delete it', () => {
  const project = BUILTIN_PRESETS[0].project;
  const view = render(<PresetsLibrary project={project} clip={project.clips[0]} targetId="envelope" onApply={vi.fn()} />);
  fireEvent.click(screen.getByText('Сохранить анимацию в пресеты'));
  const presets = parsePresets(localStorage.getItem(PRESET_STORAGE_KEY)!);
  expect(presets).toHaveLength(1); view.unmount();
  render(<PresetsLibrary project={emptyProject()} targetId="particles" onApply={vi.fn()} />);
  fireEvent.change(screen.getByLabelText('Пресет из хранилища'), { target: { value: presets[0].id } });
  fireEvent.click(screen.getByText('Удалить мой пресет'));
  expect(parsePresets(localStorage.getItem(PRESET_STORAGE_KEY)!)).toEqual([]);
});
