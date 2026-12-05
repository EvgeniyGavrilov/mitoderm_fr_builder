import { act, cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { SceneCanvas } from './SceneCanvas';
import { readSceneReady } from './sceneReadiness';
import { readSceneDefinition } from './sceneDocument';
const state = vi.hoisted(() => ({ ready: false, pageReady: false, fail: false, listeners: new Set<() => void>() }));
vi.mock('./SceneEditor', () => ({ SceneEditor: () => null }));
vi.mock('./sceneFile', () => ({ applySceneFile: () => {} }));
vi.mock('./sceneVisibility', () => ({ observeSceneVisibility: () => ({ visible: true, dispose() {} }) }));
vi.mock('three', async importOriginal => ({ ...await importOriginal<typeof import('three')>(),
  WebGLRenderer: class {
    domElement = document.createElement('canvas');
    constructor() { if (state.fail) throw new Error('WebGL unavailable'); }
    setPixelRatio() {} setSize() {} dispose() {} render() {}
  },
}));
vi.mock('./sceneBridge', () => ({ createSceneBridge: () => ({
  api: { bindViewport() {}, videoStatus: () => ({ ready: state.ready, pageReady: state.pageReady }),
    onVideoStatus: (listener: () => void) => { state.listeners.add(listener); return () => state.listeners.delete(listener); } },
  prepare() {}, apply() {}, isRunning: () => false, dispose() {},
}) }));
afterEach(() => { cleanup(); state.ready = false; state.pageReady = false; state.fail = false; state.listeners.clear(); vi.unstubAllGlobals(); });
const source = { componentId: 'readiness-test', version: 'v1', sourceFile: 'scene.json' };
const revision = readSceneDefinition({ version: 2, objects: [] });
it('publishes decoded readiness, revokes on context loss and cleans up subscriptions', () => {
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  const published = vi.fn();
  const view = render(<SceneCanvas revision={revision} source={source} onReadyChange={published} />);
  expect(readSceneReady(source)).toBe(false); expect(published).toHaveBeenLastCalledWith(false);
  act(() => { state.ready = true; state.pageReady = true; state.listeners.forEach(listener => listener()); });
  expect(readSceneReady(source)).toBe(true); expect(published).toHaveBeenLastCalledWith(true);
  act(() => view.container.querySelector('canvas')!.dispatchEvent(new Event('webglcontextlost', { cancelable: true })));
  expect(readSceneReady(source)).toBe(false); expect(published).toHaveBeenLastCalledWith(false);
  act(() => state.listeners.forEach(listener => listener()));
  expect(readSceneReady(source)).toBe(false);
  view.unmount(); expect(state.listeners.size).toBe(0); expect(readSceneReady(source)).toBe(false);
});
it('uses page initialization independently of transient navigation readiness', () => {
  state.pageReady = true; state.ready = false;
  const view = render(<SceneCanvas revision={revision} source={source} />);
  expect(readSceneReady(source)).toBe(true);
  act(() => { state.pageReady = false; state.listeners.forEach(listener => listener()); });
  expect(readSceneReady(source)).toBe(false); view.unmount();
});
it('keeps a failed WebGL scene unavailable to dependent components', () => {
  state.fail = true;
  const view = render(<SceneCanvas revision={revision} source={source} />);
  expect(readSceneReady(source)).toBe(false);
  view.unmount(); expect(readSceneReady(source)).toBe(false);
});
