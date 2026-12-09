import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the translated section and preserves its layout contract', () => {
  const view = render(<LanguageProvider><Component id="frame-1" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'frame-1');
  expect(screen.getByText('01 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('ExosignalSpray1.title');
  expect(screen.getByText('ExosignalSpray1.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['ExosignalSpray1.title']).toBeDefined();
  expect(dictionary['ExosignalSpray1.description']).toBeDefined();
  expect(screen.getByRole('link')).toHaveAttribute('href', '/#contact');
  const actions = view.container.querySelector('.spray-shot-1__actions')!;
  expect(actions.firstElementChild).toHaveTextContent('ExosignalSpray1.process');
  expect(actions.lastElementChild).toHaveTextContent('ExosignalSpray1.details');
  for (const action of Array.from(actions.children)) {
    expect(action).toHaveAttribute('dir', 'ltr');
    expect(action.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  }
  expect(Object.values(dictionary['ExosignalSpray1.process']).every(text => !text.includes('↓'))).toBe(true);
});
