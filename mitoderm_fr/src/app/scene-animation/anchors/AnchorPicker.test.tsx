import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AnchorPicker } from './AnchorPicker';
afterEach(cleanup);
it('highlights a page item and selects it without activating its link', () => {
  const choose = vi.fn(), navigate = vi.fn();
  render(<><section data-scene-node="products"><a href="#product" data-scene-item="a" onClick={navigate}>Product A</a></section><AnchorPicker onChoose={choose} onCancel={vi.fn()} /></>);
  const link = screen.getByRole('link');
  fireEvent.pointerMove(link);
  expect(screen.getByRole('status')).toHaveTextContent('Product A');
  expect(document.querySelector('.scene-anchor-highlight')).toBeInTheDocument();
  fireEvent.click(link);
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ element: link }));
  expect(navigate).not.toHaveBeenCalled();
});
it('cancels with Escape, ignores its own controls and removes all click interception on unmount', () => {
  const choose = vi.fn(), cancel = vi.fn();
  const page = document.createElement('button'), click = vi.fn(); page.addEventListener('click', click); document.body.append(page);
  const view = render(<AnchorPicker onChoose={choose} onCancel={cancel} />);
  fireEvent.click(screen.getByRole('button', { name: 'Отменить выбор' })); expect(cancel).toHaveBeenCalledOnce(); expect(choose).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'Escape' }); expect(cancel).toHaveBeenCalledTimes(2);
  view.unmount(); fireEvent.click(page); expect(click).toHaveBeenCalledOnce(); page.remove();
});
