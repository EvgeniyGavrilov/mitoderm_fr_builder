import { cleanup, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { languageCycle } from '@test/translationChecks';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { dictionary } from './Component.dict';

afterEach(cleanup);
it.each([Component, PublicComponent])('renders the serum section inside neutral component zones', Implementation => {
  const view = renderWithLanguage(<Implementation id="serum" />);
  const section = view.target.querySelector('section')!;
  expect(section.id).toBe('serum');
  const zone = section.closest<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
  expect(section.closest('[data-component-content-zone]')).not.toBeNull();
  expect(within(section).getByRole('heading', { level: 2 })).toBeVisible();
  expect(within(section).queryByRole('link')).toBeNull();
  expect(within(section).queryByRole('button')).toBeNull();
});
it('renders all texts in each supported language', async () => {
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, lang => {
    for (const value of Object.values(dictionary)) expect(view.target).toHaveTextContent(value[lang]);
  });
});
