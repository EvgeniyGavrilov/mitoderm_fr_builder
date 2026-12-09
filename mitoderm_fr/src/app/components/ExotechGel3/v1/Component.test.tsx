import { cleanup, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component } from './Component';
import { Component as First } from '../../ExotechGel1/v1/Component';
import { Component as Second } from '../../ExotechGel2/v1/Component';

vi.mock('@app/versioning/EditableText', () => ({ EditableText: ({ as: Tag = 'span', translationKey, suffix, children, ...props }: any) => <Tag {...props}>{translationKey ?? children}{suffix}</Tag> }));
afterEach(cleanup);

it('renders the third frame and follows the language direction in all three frames', async () => {
  const view = renderWithLanguage(<><First id="first" /><Second id="second" /><Component id="third" /></>);
  const third = view.target.querySelector('#third')!;
  expect(within(third as HTMLElement).getByText('03 / 08')).toBeInTheDocument();
  expect(within(third as HTMLElement).getByRole('heading', { level: 2 })).toHaveTextContent('ExotechGel3.title');
  for (const [language, direction] of [['en', 'ltr'], ['he', 'rtl'], ['ru', 'ltr']] as const) {
    if (language !== 'en') await view.switchLanguage(language);
    for (const id of ['first', 'second', 'third']) expect(view.target.querySelector(`#${id} > div`)).toHaveAttribute('dir', direction);
  }
  expect(view.target.querySelectorAll('[data-component-scroll-zone]')).toHaveLength(3);
});
