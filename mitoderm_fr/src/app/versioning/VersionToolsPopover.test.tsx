import { useState } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { expect, it } from 'vitest';
import { VersionToolsPopover } from './VersionToolsPopover';

function Example({ busy = false }: { busy?: boolean }) {
  const [open, setOpen] = useState(false);
  return <div className="version-tools-row"><VersionToolsPopover open={open} onOpenChange={setOpen} busy={busy}
    label="Action" trigger={<button>Open</button>}><input aria-label="Name" data-popover-autofocus /></VersionToolsPopover></div>;
}

it('portals the form, focuses its input and returns focus to the unchanged trigger on Escape', async () => {
  const view = render(<Example />);
  const trigger = screen.getByRole('button', { name: 'Open' });
  fireEvent.click(trigger);
  expect(screen.getByRole('textbox')).toHaveFocus();
  expect(view.container.querySelector('[role="dialog"]')).toBeNull();
  expect(view.container.querySelector('.version-tools-row')?.children).toHaveLength(1);
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  await waitFor(() => expect(trigger).toHaveFocus());
});

it('dismisses outside, but keeps a pending operation visible', async () => {
  const view = render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: 'Open' }));
  view.rerender(<Example busy />);
  fireEvent.pointerDown(document.body);
  fireEvent.keyDown(screen.getByRole('textbox'), { key: 'Escape' });
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  view.rerender(<Example />);
  fireEvent.pointerDown(document.body);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
});
