import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { BuildVersion } from './BuildVersion';
import packageInfo from '../../../../package.json';

vi.mock('../../build-version.json', () => ({ default: { version: '0.0.0-stale' } }));

it('shows the package build version in the footer even when the generated version differs', () => {
  render(<BuildVersion />);
  expect(screen.getByText(`v${packageInfo.version}`)).toHaveAttribute('data-build-version', packageInfo.version);
});
