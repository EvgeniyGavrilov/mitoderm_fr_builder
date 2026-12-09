import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { LanguageProvider } from '@i18n/i18n';
import { Component } from './Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders frame 8 with its translations and neutral component zones', () => {
  const view = render(<LanguageProvider><Component id="frame-8" /></LanguageProvider>);
  const section = view.container.querySelector('section')!;
  expect(section).toHaveAttribute('id', 'frame-8');
  expect(screen.getByText('08 / 08')).toBeInTheDocument();
  expect(screen.getByText('EXOTECH GEL')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExotechGel8.title');
  expect(screen.getByText('ExotechGel8.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
  expect(screen.getByRole('link')).toHaveAttribute('href', '#root');
});
