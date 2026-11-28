import { expect, it, vi } from 'vitest';
import { registerSceneReadiness, readSceneReady, subscribeSceneReadiness } from './sceneReadiness';

it('publishes readiness transitions, isolates sources and removes stale instances', () => {
  const source = { componentId: 'test', version: 'v1' }, other = { ...source, instanceId: 'other' };
  const listener = vi.fn(), unsubscribe = subscribeSceneReadiness(listener);
  const first = registerSceneReadiness(source), second = registerSceneReadiness(other);
  try {
    expect(readSceneReady(source)).toBe(false);
    first.setReady(true); expect(readSceneReady(source)).toBe(true);
    expect(readSceneReady(other)).toBe(false);
    const calls = listener.mock.calls.length;
    first.setReady(true); expect(listener).toHaveBeenCalledTimes(calls);
    const replacement = registerSceneReadiness(source);
    expect(readSceneReady(source)).toBe(false);
    replacement.setReady(true); expect(readSceneReady(source)).toBe(true);
    first.dispose(); expect(readSceneReady(source)).toBe(true);
    replacement.dispose(); expect(readSceneReady(source)).toBe(false);
    replacement.setReady(true); expect(readSceneReady(source)).toBe(false);
  } finally { first.dispose(); second.dispose(); unsubscribe(); }
});
