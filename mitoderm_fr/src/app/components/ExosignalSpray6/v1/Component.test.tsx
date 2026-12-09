import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the translated section and preserves its layout contract', () => {
  const view = render(<LanguageProvider><Component id="frame-6" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'frame-6');
  expect(screen.getByText('06 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExosignalSpray6.title');
  expect(screen.getByText('ExosignalSpray6.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['ExosignalSpray6.title']).toBeDefined();
  expect(dictionary['ExosignalSpray6.description']).toBeDefined();
});
