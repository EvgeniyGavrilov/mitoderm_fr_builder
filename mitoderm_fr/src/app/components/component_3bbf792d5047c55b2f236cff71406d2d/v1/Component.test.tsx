import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import source from './Component.tsx?raw';
import { translationChecks } from '@test/translationChecks';
import { renderWithLanguage } from '@test/renderWithLanguage';
translationChecks('VTECH packaging', source);
import { Component as PublicComponent } from '../index';
vi.mock('./PackagingCanvas', () => ({ PackagingCanvas: ({ instanceId, document, source }: { instanceId?: string; document: { version: number }; source: { componentId: string } }) => <div data-testid="packaging" data-instance={instanceId} data-version={document.version} data-component={source.componentId} /> }));
afterEach(cleanup);
it('connects its own scene document and preserves the section anchor', async () => {
  const view = renderWithLanguage(<Component id="vtech-kit" />);
  const canvas = await screen.findByTestId('packaging');
  expect(canvas).toHaveAttribute('data-instance', 'vtech-kit');
  expect(canvas).toHaveAttribute('data-version', '2');
  expect(view.target.querySelector('section')).toHaveAttribute('id', 'vtech-kit');
  expect(screen.queryByRole('combobox')).not.toBeInTheDocument();
});
it('renders through its public facade', async () => {
  renderWithLanguage(<PublicComponent />);
  expect(await screen.findByTestId('packaging')).toHaveAttribute('data-component', 'component_3bbf792d5047c55b2f236cff71406d2d');
});
