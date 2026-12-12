import { render, screen, cleanup } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { PackagingCanvas } from './PackagingCanvas';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import document from './scene.json';
vi.mock('three', async importOriginal => {
  const actual = await importOriginal<typeof import('three')>();
  return { ...actual, WebGLRenderer: class { constructor() { throw new Error('WebGL unavailable'); } } };
});
vi.mock('@app/scene-animation/SceneEditor', () => ({ SceneEditor: () => <button>Editor</button> }));
afterEach(cleanup);
it('shows a local fallback when WebGL is unavailable and omits editor controls', () => {
  const unavailable = vi.fn();
  render(<PackagingCanvas document={document} revision={readSceneDefinition(document)} source={{componentId:'test',version:'v1',sourceFile:'test/scene.json'}} fallback={<p role="status">WebGL</p>} onUnavailable={unavailable} />);
  expect(screen.getByRole('status')).toHaveTextContent('WebGL');
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
  expect(unavailable).toHaveBeenCalledOnce();
});
