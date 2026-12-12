import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { VersionControlOverlay } from '../src/app/versioning/VersionControlOverlay';
import { TOKEN_KEY } from '../src/app/auth/api';
import { ComponentNameEditor } from '../src/app/versioning/ComponentNameEditor';
import { ComponentDelete } from '../src/app/versioning/ComponentDelete';

const frame = () => new Promise<void>(resolve => setTimeout(resolve, 20));
const settle = async () => { for (let i = 0; i < 4; i++) await frame(); };
const check = (value: unknown, message: string) => { if (!value) throw new Error(message); };

async function run() {
  const widthProbe = document.createElement('div');
  widthProbe.className = 'version-tools-row';
  widthProbe.style.setProperty('--version-tools-width', '602px');
  widthProbe.style.setProperty('--version-tools-compact-width', '522px');
  widthProbe.style.setProperty('--version-tools-available-width', '895px');
  document.body.append(widthProbe);
  check(Math.abs(widthProbe.getBoundingClientRect().width - 602) < 0.5, 'full toolbar width does not match its controls');
  widthProbe.dataset.compactSelector = 'true';
  check(Math.abs(widthProbe.getBoundingClientRect().width - 522) < 0.5, 'compact toolbar width does not match its controls');
  widthProbe.remove();
  localStorage.setItem(TOKEN_KEY, 'browser-test-token');
  window.fetch = async () => Response.json({ canEdit: true });
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<VersionControlOverlay control={<div className="version-tools-row" style={{ width: 360 }}>
    <button className="editor-drag-handle" aria-label="Move panel">Move</button><select className="version-tools-component-select"><option></option></select><button>Another control</button>
  </div>}><section id="target">Target</section></VersionControlOverlay>));
  const target = document.querySelector<HTMLElement>('#target')!;
  const bounds = target.getBoundingClientRect();
  flushSync(() => target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, ctrlKey: true, clientX: bounds.left + 10, clientY: bounds.top + 10 })));
  flushSync(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', ctrlKey: true, cancelable: true })));
  for (let i = 0; i < 120 && !document.querySelector('.editor-drag-handle'); i++) await frame();
  const handle = document.querySelector<HTMLElement>('.editor-drag-handle');
  check(handle, 'selection did not open the toolbar');
  const initialPanel = handle!.closest<HTMLElement>('.version-tools-row')!;
  const initialPanelAnchor = handle!.closest<HTMLElement>('.version-tools-anchor')!;
  initialPanel.style.width = '200px';
  check(getComputedStyle(initialPanelAnchor).opacity === '0', 'intermediate toolbar was visible');
  await frame();
  initialPanel.style.width = '360px';
  check(getComputedStyle(initialPanelAnchor).opacity === '0', 'toolbar appeared before its width settled');
  for (let i = 0; i < 60 && getComputedStyle(initialPanelAnchor).opacity !== '1'; i++) await frame();
  check(getComputedStyle(initialPanelAnchor).opacity === '1', 'toolbar did not appear after its width settled');
  const panel = handle!.closest<HTMLElement>('.version-tools-row')!;
  const selector = panel.querySelector<HTMLElement>('.version-tools-component-select')!;
  check(Math.abs(selector.getBoundingClientRect().width - 112) < 0.5, 'expanded component selector width is not 112px');
  panel.style.width = '80px';
  await settle();
  check(Math.abs(selector.getBoundingClientRect().width - 112) < 0.5, 'empty expanded component selector shrank under flex pressure');
  panel.style.width = '360px';
  await settle();
  panel.dataset.compactSelector = 'true';
  await settle();
  check(Math.abs(selector.getBoundingClientRect().width - 32) < 0.5, 'compact component selector width is not 32px');
  delete panel.dataset.compactSelector;
  await settle();
  check(Math.abs(selector.getBoundingClientRect().width - 112) < 0.5, 'component selector did not return to its expanded width');
  const anchor = handle!.closest<HTMLElement>('.version-tools-anchor')!;
  const initialX = handle!.getBoundingClientRect().left;
  const handleBounds = handle!.getBoundingClientRect();
  check(Math.abs(bounds.bottom - handleBounds.bottom - handleBounds.height) <= 2, 'initial bottom gap differs from one icon height');
  const initialAnchor = anchor.getBoundingClientRect().left;
  for (const width of [200, 80, 160, 360, 80, 360]) {
    panel.style.width = `${width}px`;
    await settle();
    check(Math.abs(anchor.getBoundingClientRect().left - initialAnchor) < 0.5, `anchor moved at width ${width}`);
    check(Math.abs(handle!.getBoundingClientRect().left - initialX) < 0.5, `handle moved at width ${width}`);
  }
  for (let i = 0; i < 3; i++) {
    const previous = document.querySelector<HTMLElement>('.version-tools-row')!;
    previous.style.width = '200px';
    await settle();
    flushSync(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', ctrlKey: true, cancelable: true })));
    await settle();
    const reopened = document.querySelector<HTMLElement>('.version-tools-row')!;
    const reopenedHandle = reopened.querySelector<HTMLElement>('.editor-drag-handle')!;
    const box = reopened.getBoundingClientRect();
    const grip = reopenedHandle.getBoundingClientRect();
    check(reopened !== previous, 'reselection reused stale toolbar state');
    check(Math.abs((box.left + box.right) / 2 - (bounds.left + bounds.right) / 2) < 1, 'reopened toolbar is not centered');
    check(Math.abs(bounds.bottom - grip.bottom - grip.height) <= 2, 'reopened toolbar bottom gap differs from one icon height');
  }
  flushSync(() => root.unmount());
  const actions = createRoot(host);
  flushSync(() => actions.render(<div className="version-tools-row" style={{ position: 'fixed', left: 8, top: 40, margin: 0 }}>
    <ComponentNameEditor componentId="Example" versions={{ Example: 'v1' }} onRenamed={() => {}} />
    <ComponentDelete componentId="Example" onDeleted={() => {}} />
  </div>));
  const row = host.querySelector<HTMLElement>('.version-tools-row')!;
  for (const [direction, right, bottom] of [['ltr', false, false], ['ltr', true, true], ['rtl', true, false], ['rtl', false, true]] as const) {
    document.documentElement.dir = direction;
    row.style.left = right ? 'auto' : '8px'; row.style.right = right ? '8px' : 'auto';
    row.style.top = bottom ? 'auto' : '40px'; row.style.bottom = bottom ? '8px' : 'auto';
    for (const button of Array.from(row.querySelectorAll<HTMLButtonElement>('button'))) {
      const before = row.getBoundingClientRect();
      flushSync(() => button.click());
      await settle();
      const popup = document.querySelector<HTMLElement>('.version-tools-popover')!;
      check(popup && !row.contains(popup), 'action form is inside the measured toolbar');
      const after = row.getBoundingClientRect(), box = popup.getBoundingClientRect();
      check(Math.abs(before.width - after.width) < .5 && Math.abs(before.height - after.height) < .5, 'opening an action resized the toolbar');
      check(Math.abs(before.left - after.left) < .5 && Math.abs(before.top - after.top) < .5, 'opening an action moved the toolbar');
      check(box.left >= 7 && box.top >= 7 && box.right <= innerWidth - 7 && box.bottom <= innerHeight - 7, 'action form escaped viewport');
      flushSync(() => document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })));
      await frame();
      check(!document.querySelector('.version-tools-popover'), 'Escape did not close the action');
      check(document.activeElement === button, 'focus did not return to action trigger');
    }
  }
  flushSync(() => actions.unmount());
}

run().then(() => report({ passed: true }), error => report({ error: String(error) }));
function report(result: unknown) {
  const output = document.createElement('pre'); output.id = 'result'; output.textContent = JSON.stringify(result); document.body.append(output);
}
