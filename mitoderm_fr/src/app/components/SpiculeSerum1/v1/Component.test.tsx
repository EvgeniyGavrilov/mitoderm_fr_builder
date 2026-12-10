import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the section with its translated content and neutral zones', () => {
  const view = render(<LanguageProvider><Component id="test-frame" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'test-frame');
  expect(screen.getByText('01 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('SpiculeSerum1.title');
  expect(screen.getByText('SpiculeSerum1.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['SpiculeSerum1.title']).toBeDefined();
  expect(dictionary['SpiculeSerum1.description']).toBeDefined();
});

it('links to contact and moves to the next section', () => {
  const target = document.createElement('div');
  target.dataset.microBoostShot = '2';
  target.scrollIntoView = vi.fn();
  document.body.appendChild(target);
  try {
    render(<LanguageProvider><Component /></LanguageProvider>);
    expect(screen.getByRole('link')).toHaveAttribute('href', '/#contact');
    expect(screen.getByRole('button', { name: /SpiculeSerum1.process/ }).firstChild).toHaveTextContent('↓');
    fireEvent.click(screen.getByRole('button', { name: /SpiculeSerum1.process/ }));
    expect(target.scrollIntoView).toHaveBeenCalledOnce();
  } finally { target.remove(); }
});
