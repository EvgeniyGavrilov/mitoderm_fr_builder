import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ComponentScene } from './ComponentScene';
vi.mock('./SceneCanvas', () => ({ SceneCanvas: ({ revision }: { revision: { id: string } }) => <div>Canvas {revision.id}</div> }));
afterEach(cleanup);
const source = { componentId: 'Example', version: 'v1', sourceFile: 'scene.json' };
it('renders an explicitly connected canvas without HTML or scene-version menus', async () => {
  render(<ComponentScene source={source} document={{ version: 2, objects: [] }} />);
  expect(await screen.findByText('Canvas scene')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
  expect(screen.queryByRole('button')).not.toBeInTheDocument();
});
it('reads an existing scene without changing its active revision or exposing legacy menus', async () => {
  render(<ComponentScene source={source} document={{ version: 1, defaultMode: 'html', activeRevision: 's2', revisions: ['s1', 's2'].map(id => ({ id, name: id, htmlVersion: 'v1', htmlFingerprint: '', objects: [] })) }} />);
  expect(await screen.findByText('Canvas s2')).toBeInTheDocument();
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
it('reports invalid scene data without exposing unrelated HTML', () => {
  render(<ComponentScene source={source} document={{ version: 2, objects: [{ kind: 'unknown' }] }} />);
  expect(screen.getByRole('alert')).toBeInTheDocument();
});
