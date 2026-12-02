import { cleanup, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { languageCycle } from '@test/translationChecks';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { dictionary } from './Component.dict';

afterEach(cleanup);
it.each([Component, PublicComponent])('renders the evidence content inside neutral component zones', Implementation => {
  const view = renderWithLanguage(<Implementation id="results" />);
  const section = view.target.querySelector('section')!;
  expect(section.id).toBe('results');
  const zone = section.closest<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
  expect(section.closest('[data-component-content-zone]')).not.toBeNull();
  expect(within(section).getByRole('heading', { level: 2 })).toBeVisible();
  expect(within(section).getAllByRole('listitem')).toHaveLength(3);
  const action = within(section).getByRole('link');
  expect(action).toHaveAttribute('aria-disabled', 'true');
  expect(action).not.toHaveAttribute('href');
  expect(action.querySelector('[aria-hidden="true"]')).toHaveTextContent('←');
});
it('renders all visible text in each supported language', async () => {
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, lang => {
    for (const [key, value] of Object.entries(dictionary)) if (!key.endsWith('.factsLabel')) expect(view.target).toHaveTextContent(value[lang]);
    expect(within(view.target).getByRole('list')).toHaveAttribute('aria-label', dictionary['component_e20d3bc35cc446b1ba1a92dbc6f54580.factsLabel'][lang]);
  });
});
