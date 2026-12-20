import { useEffect } from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { MemoryRouter, Routes, Route, Link } from 'react-router';
import { Root } from './Root';
vi.mock('@components/Navbar', () => ({ Navbar: () => null }));
vi.mock('@components/Footer', () => ({ Footer: () => null }));
vi.mock('@components/CookieBanner', () => ({ CookieBanner: () => null }));
vi.mock('@app/routing/RoutingMap', () => ({ RoutingMapLauncher: () => null }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });
it('resets inherited page scroll before the new scene initializes in effects', () => {
  let scroll = 0;
  vi.spyOn(window, 'scrollTo').mockImplementation(() => { scroll = 0; });
  const initialized = vi.fn();
  function Scene() { useEffect(() => { initialized(scroll); }, []); return null; }
  render(<MemoryRouter initialEntries={['/']}><Routes><Route element={<Root />}><Route index element={<Link to="/v-tech-system">V Tech</Link>} /><Route path="/v-tech-system" element={<Scene />} /></Route></Routes></MemoryRouter>);
  scroll = 6000;
  fireEvent.click(screen.getByRole('link', { name: 'V Tech' }));
  expect(initialized).toHaveBeenCalledWith(0);
});
