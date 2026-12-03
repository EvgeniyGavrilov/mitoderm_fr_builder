import { cleanup, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { languageCycle } from '@test/translationChecks';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { dictionary } from './Component.dict';

afterEach(cleanup);
it.each([Component, PublicComponent])('renders the mask content in neutral component zones', Implementation => {
  const view = renderWithLanguage(<Implementation id="mask" />);
  const section = view.target.querySelector('section')!;
  expect(section.id).toBe('mask');
  const zone = section.closest<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
  expect(section.closest('[data-component-content-zone]')).not.toBeNull();
  expect(within(section).getByRole('heading', { level: 2 })).toBeVisible();
  const action = within(section).getByRole('link');
  expect(action).toHaveAttribute('aria-disabled', 'true');
  expect(action).not.toHaveAttribute('href');
  expect(action.querySelector('[aria-hidden="true"]')).toHaveTextContent('↓');
});
it('renders all texts in each supported language', async () => {
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, lang => {
    for (const value of Object.values(dictionary)) expect(view.target).toHaveTextContent(value[lang]);
  });
});
