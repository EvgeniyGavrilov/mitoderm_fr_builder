import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { Component } from './Component';
import { LanguageProvider } from '@i18n/i18n';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag, translationKey, ...props }: any) => <Tag {...props}>{translationKey}</Tag> }));
afterEach(cleanup);

it('renders the second caption with its identity and neutral layout zones', () => {
  const view = render(<LanguageProvider><Component id="exotech-second" /></LanguageProvider>);
  expect(view.container.querySelector('section')).toHaveAttribute('id', 'exotech-second');
  expect(view.container.querySelector('section')).toHaveAttribute('dir', 'rtl');
  expect(screen.getByText('02 / 08')).toBeInTheDocument();
  expect(screen.getByText('EXOTECH GEL')).toHaveAttribute('dir', 'ltr');
  expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent('ExotechGel2.title');
  expect(screen.getByText('ExotechGel2.description')).toBeInTheDocument();
  expect(view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!.style.height).toBe('');
});
