import { cleanup, screen, fireEvent } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { renderWithLanguage } from '@test/renderWithLanguage';
import { Component } from './Component';

afterEach(cleanup);
it('calculates points and switches the mobile menu', async () => {
  const view = renderWithLanguage(<Component id="club" />, { lang: 'ru' });
  expect(view.container.querySelector('#club')).toBeInTheDocument();
  expect(view.container.querySelector('.mitocard__header nav')).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole('slider'), { target: { value: '5000' } });
  expect(screen.getByText('50')).toBeInTheDocument();
  await view.user.click(screen.getByRole('button', { name: /10.000 ₪/ }));
  expect(screen.getByRole('slider')).toHaveValue('10000');
  expect(screen.getByText('100')).toBeInTheDocument();
  await view.user.click(screen.getByRole('button', { name: 'Открыть меню' }));
  expect(screen.getByRole('button', { name: 'Закрыть меню' })).toHaveAttribute('aria-expanded', 'true');
  expect(view.container.querySelector('.mitocard__mobile-nav')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Вступить в клуб' })).toBeDisabled();
  const zone = view.container.querySelector<HTMLElement>('[data-component-scroll-zone]')!;
  expect(zone.style.display).toBe('contents');
  expect(zone.style.height).toBe('');
});

it('identifies only the empty preceding placeholder on the MitoCard page', () => {
  const site = document.createElement('div');
  site.className = 'mito-site';
  site.innerHTML = '<main><section class="min-h-24" data-scene-component="component_d9f63bbd6281a36b612e96fa1d147069"></section><section class="min-h-24" data-scene-component="other"></section><section class="mitocard"></section></main>';
  document.body.append(site);
  const selector = '.mito-site:has(.mitocard) section.min-h-24[data-scene-component~="component_d9f63bbd6281a36b612e96fa1d147069"]:empty';
  expect(document.querySelectorAll(selector)).toHaveLength(1);
  site.querySelector('.mitocard')!.remove();
  expect(document.querySelectorAll(selector)).toHaveLength(0);
  site.remove();
});

it('keeps form fields usable and translates their placeholders', async () => {
  const view = renderWithLanguage(<Component />, { lang: 'ru' });
  const firstName = screen.getByLabelText(/^Имя/);
  await view.user.type(firstName, 'Анна');
  expect(firstName).toHaveValue('Анна');
  expect(screen.getByPlaceholderText('Название вашей клиники или кабинета')).toBeRequired();
  expect(screen.getByLabelText(/Instagram/)).not.toBeRequired();
  await view.switchLanguage('en');
  expect(screen.getByLabelText(/^First name/)).toHaveValue('Анна');
  expect(screen.getByPlaceholderText('Your clinic or practice name')).toBeInTheDocument();
});
