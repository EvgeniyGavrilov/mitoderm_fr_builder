import { readFileSync } from 'node:fs';
import { cleanup, render } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { readSceneDefinition } from '@app/scene-animation/sceneDocument';
import { Component } from './Component';
import scene from './scene.json';

vi.mock('@app/scene-animation/ComponentScene', () => ({
  ComponentScene: (props: { height: string; instanceId: string; source: { componentId: string; version: string; sourceFile: string }; document: unknown }) => (
    <div data-testid="scene" data-height={props.height} data-instance={props.instanceId} data-source={JSON.stringify(props.source)} data-document={JSON.stringify(props.document)} />
  ),
}));

afterEach(cleanup);

it('mounts an empty full-height scene with the versioned editor source', () => {
  const view = render(<Component id="scene-instance" />);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'scene-instance');
  const canvas = view.getByTestId('scene');
  expect(canvas).toHaveAttribute('data-height', '100vh');
  expect(canvas).toHaveAttribute('data-instance', 'scene-instance');
  expect(JSON.parse(canvas.dataset.source!)).toEqual({ componentId: 'component_b3d3be2854411ac40086d6eb9a6289e2', version: 'v1', sourceFile: 'src/app/components/component_b3d3be2854411ac40086d6eb9a6289e2/v1/scene.json' });
  expect(JSON.parse(canvas.dataset.document!)).toEqual(scene);
  expect(readSceneDefinition(scene).objects).toEqual([]);
  expect(readSceneDefinition(scene).video).toMatchObject({ loop: true });
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});

it('scopes tooltip styling to this scene and reveals it on hover or keyboard focus', async () => {
  const css = readFileSync('src/app/components/component_b3d3be2854411ac40086d6eb9a6289e2/v1/Component.css', 'utf8');
  expect(css).toContain('[data-link-areas-owner="component_b3d3be2854411ac40086d6eb9a6289e2/v1"]');
  expect(css).toContain('content: attr(aria-label)');
  expect(css).toContain('white-space: nowrap');
  expect(css).toContain('a:hover::after');
  expect(css).toContain('a:focus-visible::after');
  expect(css).toContain('content: attr(data-link-area-tooltip)');
  expect(css).toContain('.link-area-polygon-link:hover + [data-link-area-tooltip]::after');
  expect(css).toContain('.link-area-polygon-link:focus-visible + [data-link-area-tooltip]::after');
});
