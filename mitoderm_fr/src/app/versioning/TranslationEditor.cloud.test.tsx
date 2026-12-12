import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { checkEditPermission, clearToken } from '../auth/api';
import { getDictionary } from '@i18n/dictionaries';
import { setDocument, translationId } from '@i18n/review/store';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { EditableText } from './EditableText';
import { clearTextSelection } from './textSelection';

afterEach(() => {
  cleanup(); clearTextSelection(); clearToken(); setDocument({ format: 1, entries: {} });
  sessionStorage.clear(); vi.unstubAllEnvs();
});

it('uses the existing text dialog in the published build and saves through AWS', async () => {
  vi.stubEnv('MODE', 'review'); vi.stubEnv('DEV', false);
  sessionStorage.setItem('mitoderm-review-token', 'test-token');
  let saved: any = { format: 1, entries: {} };
  const fetcher = vi.fn(async (url: string, options?: RequestInit) => {
    if (url === '/review-config.json') return Response.json({ api: 'https://review.example' });
    if (options?.method === 'PUT') {
      saved = JSON.parse(String(options.body)).document;
      return Response.json({ revision: '"new"' });
    }
    return Response.json({ document: saved, revision: '"old"' });
  });
  vi.stubGlobal('fetch', fetcher);
  const view = renderWithLanguage(<EditableText translationKey="footer.company" />);
  await view.user.dblClick(view.component.getByText('Company'));
  expect(screen.queryByRole('dialog')).toBeNull();
  await act(async () => { expect(await checkEditPermission()).toBe(true); });
  await view.user.dblClick(view.component.getByText('Company'));
  expect(screen.getByRole('dialog', { name: 'Редактирование перевода' })).toHaveClass('translation-editor');
  expect(document.querySelector('.translation-review')).toBeNull();
  fireEvent.change(screen.getByLabelText('Русский'), { target: { value: 'О компании' } });
  await view.user.click(screen.getByRole('button', { name: 'Сохранить' }));
  await screen.findByText('Переводы сохранены');
  expect(saved.entries[translationId('footer.company', getDictionary()['footer.company'])].ru).toBe('О компании');
  expect(fetcher.mock.calls.every(([url]) => !url.startsWith('/ui-builder'))).toBe(true);
});
