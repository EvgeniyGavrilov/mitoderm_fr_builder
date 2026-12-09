import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the translated section and preserves its layout contract', () => {
  const view = render(<LanguageProvider><Component id="frame-3" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'frame-3');
  expect(screen.getByText('03 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExosignalSpray3.title');
  expect(screen.getByText('ExosignalSpray3.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['ExosignalSpray3.title']).toBeDefined();
  expect(dictionary['ExosignalSpray3.description']).toBeDefined();
});
