import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';
import { dictionary } from './Component.dict';
vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, prefix, suffix, ...props }: any) => <Tag {...props}>{prefix}{translationKey}{suffix}</Tag> }));
afterEach(cleanup);
it('renders the section with its translated content and neutral zones', () => {
  const view = render(<LanguageProvider><Component id="test-frame" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'test-frame');
  expect(screen.getByText('08 / 08')).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('BiospiculeSerumDefense8.title');
  expect(screen.getByText('BiospiculeSerumDefense8.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(dictionary['BiospiculeSerumDefense8.title']).toBeDefined();
  expect(dictionary['BiospiculeSerumDefense8.description']).toBeDefined();
});
