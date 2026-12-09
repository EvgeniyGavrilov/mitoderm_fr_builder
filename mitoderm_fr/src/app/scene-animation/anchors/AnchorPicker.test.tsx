import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { AnchorPicker } from './AnchorPicker';
import { readFileSync } from 'node:fs';
const pickerCSS = readFileSync('src/app/scene-animation/anchors/AnchorPicker.css', 'utf8');
afterEach(cleanup);
it('hides the whole editor and its detached launcher only while the page picker is mounted', () => {
  const menu = render(<><style>{pickerCSS}</style><div className="scene-editor"><aside>Дерево объектов</aside><input aria-label="Черновик" defaultValue="Не терять" /><footer>Действия</footer></div><button className="scene-editor__toggle">Редактор</button></>);
  const editor = screen.getByText('Дерево объектов'), launcher = screen.getByRole('button', { name: 'Редактор' });
  expect(editor).toBeVisible(); expect(launcher).toBeVisible();
  const picker = render(<AnchorPicker onChoose={vi.fn()} onCancel={vi.fn()} />);
  expect(editor).not.toBeVisible(); expect(launcher).not.toBeVisible();
  expect(screen.getByRole('dialog', { name: 'Выбор якоря на странице' })).toBeVisible();
  picker.unmount();
  expect(editor).toBeVisible(); expect(launcher).toBeVisible();
  expect(screen.getByLabelText('Черновик')).toHaveValue('Не терять'); menu.unmount();
});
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

it('highlights and selects a component when pointing at an empty video content window', () => {
  const choose = vi.fn();
  render(<><div data-component-scroll-zone="" data-scene-video-section="true"><div data-component-content-zone="" data-scene-video-window="" data-testid="window"><section data-scene-node="frame" id="frame">Frame</section></div></div><AnchorPicker initialMode="component" onChoose={choose} onCancel={vi.fn()} /></>);
  const windowNode = screen.getByTestId('window');
  const section = document.getElementById('frame')!;
  vi.spyOn(section, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 500));
  vi.spyOn(windowNode, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 600, 700));
  fireEvent.pointerMove(windowNode);
  expect(screen.getByRole('status')).toHaveTextContent('Frame');
  expect(document.querySelector('.scene-anchor-highlight')).toBeInTheDocument();
  fireEvent.click(windowNode);
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ element: section }));
});
it('cancels with Escape, ignores its own controls and removes all click interception on unmount', () => {
  const choose = vi.fn(), cancel = vi.fn();
  const page = document.createElement('button'), click = vi.fn(); page.addEventListener('click', click); document.body.append(page);
  const view = render(<AnchorPicker onChoose={choose} onCancel={cancel} />);
  fireEvent.click(screen.getByRole('button', { name: 'Отменить выбор' })); expect(cancel).toHaveBeenCalledOnce(); expect(choose).not.toHaveBeenCalled();
  fireEvent.keyDown(window, { key: 'Escape' }); expect(cancel).toHaveBeenCalledTimes(2);
  view.unmount(); fireEvent.click(page); expect(click).toHaveBeenCalledOnce(); page.remove();
});

it('marks assigned blocks separately from hover and removes marks when picking ends', () => {
  const section = document.createElement('section'); section.id = 'assigned'; document.body.append(section);
  const rect = vi.spyOn(section, 'getBoundingClientRect').mockReturnValue({ left: 10, top: 20, width: 300, height: 400 } as DOMRect);
  const choose = vi.fn();
  const view = render(<AnchorPicker anchors={[
    { name: 'Первый', selector: '#assigned' }, { name: 'Повторный', selector: '#assigned' },
    { name: 'Отсутствует', selector: '#missing' }, { name: 'Некорректный', selector: '[' },
  ]} onChoose={choose} onCancel={vi.fn()} />);
  const mark = document.querySelector('.scene-anchor-highlight--assigned')!;
  expect(mark).toHaveStyle({ top: '20px', height: '400px', pointerEvents: 'none' });
  expect(mark).toHaveTextContent('1 · Первый'); expect(mark).toHaveTextContent('2 · Повторный');
  expect(document.querySelectorAll('.scene-anchor-highlight--assigned')).toHaveLength(1);
  rect.mockReturnValue({ left: 10, top: -80, width: 300, height: 400 } as DOMRect);
  fireEvent.scroll(window); expect(mark).toHaveStyle({ top: '-80px' });
  fireEvent.pointerMove(section);
  expect(document.querySelectorAll('.scene-anchor-highlight')).toHaveLength(2);
  fireEvent.click(section); expect(choose).toHaveBeenCalledWith(expect.objectContaining({ element: section }));
  view.unmount(); expect(document.querySelector('.scene-anchor-highlight')).toBeNull(); section.remove();
});

it('clips assigned video content to its visible window and does not mark inactive windows', () => {
  const windowNode = document.createElement('mito-content-zone'); windowNode.dataset.sceneVideoWindow = '';
  windowNode.innerHTML = '<section id="video-content"></section>'; document.body.append(windowNode);
  const section = windowNode.firstElementChild!;
  vi.spyOn(section, 'getBoundingClientRect').mockReturnValue({ left: 0, top: -1000, width: 600, height: 3000 } as DOMRect);
  vi.spyOn(windowNode, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 600, height: 800 } as DOMRect);
  windowNode.style.clipPath = 'inset(0px 0px 200px 0px)';
  const view = render(<AnchorPicker anchors={[{ name: 'Видео', selector: '#video-content' }]} onChoose={vi.fn()} onCancel={vi.fn()} />);
  expect(document.querySelector('.scene-anchor-highlight--assigned')).toHaveStyle({ top: '0px', height: '600px' });
  windowNode.inert = true; fireEvent.scroll(window);
  expect(document.querySelector('.scene-anchor-highlight--assigned')).toBeNull();
  view.unmount(); windowNode.remove();
});

it('selects a disabled action on pointerdown without activating it', () => {
  const choose = vi.fn(), activate = vi.fn();
  render(<><button id="disabled-menu-action" disabled onClick={activate}>Main</button><AnchorPicker initialMode="action" onChoose={choose} onCancel={vi.fn()} /></>);
  const button = screen.getByRole('button', { name: 'Main' });
  fireEvent(button, new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 }));
  expect(choose).toHaveBeenCalledWith(expect.objectContaining({ element: button, selector: '[id="disabled-menu-action"]' }));
  expect(activate).not.toHaveBeenCalled();
});
