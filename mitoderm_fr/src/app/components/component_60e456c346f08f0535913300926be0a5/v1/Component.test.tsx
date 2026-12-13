import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import { Component } from './Component';

const sceneProps = vi.hoisted(() => vi.fn());
vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: unknown) => {
    sceneProps(props);
    return <div data-testid="scene" />;
  },
}));

afterEach(() => { cleanup(); sceneProps.mockClear(); });

it('connects an empty viewport-height scene and retains neutral layout zones', () => {
  const view = render(<Component id="video-scene" />);
  expect(view.container.querySelector('section')?.id).toBe('video-scene');
  expect(sceneProps).toHaveBeenCalledWith(expect.objectContaining({
    height: '100vh',
    instanceId: 'video-scene',
    source: {
      componentId: 'component_60e456c346f08f0535913300926be0a5',
      version: 'v1',
      sourceFile: 'src/app/components/component_60e456c346f08f0535913300926be0a5/v1/scene.json',
    },
  }));
  const document = sceneProps.mock.calls[0][0].document;
  expect(document.version).toBe(2);
  expect(readSceneDefinition(document).objects).toEqual([]);
  for (const selector of ['[data-component-scroll-zone]', '[data-component-content-zone]']) {
    const zone = view.container.querySelector<HTMLElement>(selector)!;
    expect(zone.style.display).toBe('contents');
    expect(zone.style.height).toBe('');
  }
});
