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
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('DermaRecoveryCream1.title');
  expect(screen.getByText('DermaRecoveryCream1.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['DermaRecoveryCream1.title']).toBeDefined();
  expect(dictionary['DermaRecoveryCream1.description']).toBeDefined();
});

it('keeps arrows before the labels and navigates to the next section', () => {
  const target = document.createElement('div');
  target.dataset.dermaRecoveryShot = '2';
  target.scrollIntoView = vi.fn();
  document.body.appendChild(target);
  try {
    render(<LanguageProvider><Component /></LanguageProvider>);
    const button = screen.getByRole('button', { name: /DermaRecoveryCream1.process/ });
    expect(button.firstChild).toHaveTextContent('↓');
    const link = screen.getByRole('link');
    expect(link.firstChild).toHaveTextContent('←');
    expect(link).toHaveAttribute('href', '/#contact');
    fireEvent.click(button);
    expect(target.scrollIntoView).toHaveBeenCalledOnce();
  } finally { target.remove(); }
});
