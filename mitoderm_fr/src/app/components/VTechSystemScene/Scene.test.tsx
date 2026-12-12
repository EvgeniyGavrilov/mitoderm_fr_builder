import { act, render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { Scene } from './Scene';

let publish: ((ready: boolean) => void) | undefined;
vi.mock('@app/scene-animation/ComponentScene', () => ({ ComponentScene: ({ onReadyChange }: { onReadyChange?(ready: boolean): void }) => {
  publish = onReadyChange; return <div data-testid="scene-canvas" />;
} }));

it('publishes scene identity and live readiness on its selectable root', () => {
  const view = render(<Scene id="main-scene" document={{ version: 2, objects: [] }} version="v3" />);
  const root = view.container.querySelector('section')!;
  expect(root).toHaveAttribute('data-readiness-provider', 'scene'); expect(root).toHaveAttribute('data-ready', 'false');
  act(() => publish?.(true)); expect(root).toHaveAttribute('data-ready', 'true');
  act(() => publish?.(false)); expect(root).toHaveAttribute('data-ready', 'false');
});
