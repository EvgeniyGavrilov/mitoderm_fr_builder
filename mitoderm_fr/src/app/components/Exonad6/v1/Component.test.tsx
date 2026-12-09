import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, suffix, ...props }: any) => <Tag {...props}>{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders frame 6 without scroll handlers and retains its layout', () => {
  const view = render(<LanguageProvider><Component id="frame-6" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'frame-6');
  expect(screen.getByText('06 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('Exonad6.title');
  expect(screen.getByText('Exonad6.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(view.container.querySelectorAll('button, a')).toHaveLength(0);
});
