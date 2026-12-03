import { cleanup, within } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component } from './Component';
import { Component as PublicComponent } from '../index';
import { languageCycle } from '@test/translationChecks';

afterEach(cleanup);
it.each([Component, PublicComponent])('renders the hero with its contact link and component zones', Implementation => {
  const view = renderWithLanguage(<Implementation id="hero-test" />);
  const section = view.target.querySelector('section')!;
  expect(section.id).toBe('hero-test');
  expect(section.closest('[data-component-content-zone]')).not.toBeNull();
  expect(within(section).getByRole('heading', { level: 1 })).toHaveTextContent('V-TECH SYSTEM');
  const links = within(section).getAllByRole('link');
  expect(links).toHaveLength(2);
  links.forEach(link => { expect(link).not.toHaveAttribute('href'); expect(link).toHaveAttribute('aria-disabled', 'true'); });
});
it('localizes the heading and both links', async () => {
  const view = renderWithLanguage(<Component />);
  await languageCycle(view, () => {
    expect(within(view.target).getByRole('heading', { level: 1 })).toHaveTextContent('V-TECH SYSTEM');
    expect(within(view.target).getAllByRole('link')).toHaveLength(2);
  });
});
