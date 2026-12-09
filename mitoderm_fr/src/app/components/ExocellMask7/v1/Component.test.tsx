import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, suffix, ...props }: any) => <Tag {...props}>{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders frame 7 with its content and neutral component zones', () => {
  const view = render(<LanguageProvider><Component id="frame-7" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'frame-7');
  expect(screen.getByText('07 / 08')).toBeInTheDocument();
  expect(screen.getByText('EXOCELL MASK')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExocellMask7.title');
  expect(screen.getByText('ExocellMask7.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(view.container.querySelector('a')).toBeNull();
});
