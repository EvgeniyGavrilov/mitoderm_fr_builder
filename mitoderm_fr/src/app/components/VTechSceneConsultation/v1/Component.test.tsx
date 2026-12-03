import { cleanup, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { languageCycle } from '@test/translationChecks';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { dictionary } from './Component.dict';

afterEach(cleanup);
it.each([Component, PublicComponent])('renders the consultation content inside neutral component zones', Implementation => {
  const view = renderWithLanguage(<Implementation id="consultation" />);
  const section = view.target.querySelector('section')!;
  expect(section.id).toBe('consultation');
  const zone = section.closest<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
  expect(section.closest('[data-component-content-zone]')).not.toBeNull();
  expect(within(section).getByRole('heading', { level: 2 })).toBeVisible();
  const action = within(section).getByRole('link');
  expect(action).toHaveAttribute('aria-disabled', 'true');
  expect(action).not.toHaveAttribute('href');
  expect(action.querySelector('[aria-hidden="true"]')).toHaveTextContent('←');
});
it('shows the complete translated content in each language', async () => {
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, lang => {
    for (const value of Object.values(dictionary)) expect(view.target).toHaveTextContent(value[lang]);
  });
});
