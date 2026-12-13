import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import { Component } from './Component';
import scene from './scene.json';

const sceneProps = vi.hoisted(() => vi.fn());
vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: unknown) => {
    sceneProps(props);
    return <div data-testid="scene" />;
  },
}));

afterEach(() => {
  cleanup();
  sceneProps.mockClear();
});

it('connects an empty editable scene to the component version', () => {
  const view = render(<Component id="video-scene" />);
  expect(view.container.querySelector('section')?.id).toBe('video-scene');
  expect(readSceneDefinition(scene).objects).toEqual([]);
  expect(sceneProps).toHaveBeenCalledWith(expect.objectContaining({
    height: '100vh',
    document: scene,
    instanceId: 'video-scene',
    source: {
      componentId: 'component_3579894468dc7e3d58d271ea877285c9',
      version: 'v1',
      sourceFile: 'src/app/components/component_3579894468dc7e3d58d271ea877285c9/v1/scene.json',
    },
  }));
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});
