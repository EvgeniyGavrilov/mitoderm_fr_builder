import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { BuildVersion } from './BuildVersion';
import packageInfo from '../../../../package.json';

it('shows the package build version in the footer', () => {
  render(<BuildVersion />);
  expect(screen.getByText(`v${packageInfo.version}`)).toHaveAttribute('data-build-version', packageInfo.version);
});
