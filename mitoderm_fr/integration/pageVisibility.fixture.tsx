import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { PageBlock, usePageBlock } from '../src/app/versioning/PageBlock';
import { setHiddenPageBlocksVisible } from '../src/app/versioning/pageVisibility';
import { VersionControlOverlay } from '../src/app/versioning/VersionControlOverlay';
import { ComponentScrollZones } from '../src/app/component-layout/ComponentLayout';
import { TOKEN_KEY } from '../src/app/auth/api';

const placement = { sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'hidden', componentId: 'Example' };
function HiddenBlock() {
  const block = usePageBlock(placement)!;
  return <VersionControlOverlay muted={block.hidden} onSelectionChange={block.setSelected}
    control={close => <div className="version-tools-row"><select aria-label="Version"><option>v1</option></select><button id="close" onClick={close}>Close</button></div>}>
    <ComponentScrollZones><section id="hidden">
      <VersionControlOverlay control={<button id="nested-panel">Nested component</button>}>
        <div>Hidden block</div>
      </VersionControlOverlay>
    </section></ComponentScrollZones>
  </VersionControlOverlay>;
}

async function run() {
  localStorage.setItem(TOKEN_KEY, 'browser-test-token');
  window.fetch = async () => Response.json({ canEdit: true });
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  const check = (condition: unknown, message: string) => { if (!condition) throw new Error(message); };
  const select = () => flushSync(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', code: 'KeyE', ctrlKey: true, cancelable: true })));
  flushSync(() => root.render(<><section id="before">Before</section><PageBlock {...placement} hidden><HiddenBlock /></PageBlock><section id="after">After</section></>));
  const after = document.querySelector('#after')!;
  const initialTop = after.getBoundingClientRect().top;
  check(!document.querySelector('#hidden'), 'hidden block mounted with previews disabled');
  setHiddenPageBlocksVisible(true);
  const hidden = document.querySelector<HTMLElement>('#hidden')!;
  check(hidden, 'visibility control did not reveal hidden block');
  check(getComputedStyle(hidden).opacity === '0.4', 'hidden block is not translucent');
  check(after.getBoundingClientRect().top > initialTop, 'hidden block does not occupy its original position');
  check(hidden.closest('[data-component-content-zone]')?.getAttribute('style') === 'display: contents;', 'preview changed scroll zone styles');
  const bounds = hidden.getBoundingClientRect();
  flushSync(() => hidden.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, ctrlKey: true, clientX: bounds.left + 10, clientY: bounds.top + 10 })));
  select();
  setHiddenPageBlocksVisible(false);
  check(document.querySelector('#hidden'), 'disabling previews removed pending selection');
  for (let i = 0; i < 30 && !document.querySelector('#close'); i++) await new Promise(resolve => setTimeout(resolve, 10));
  const close = document.querySelector<HTMLButtonElement>('#close');
  check(close, 'Ctrl+E did not open the selector');
  check(!document.querySelector('#nested-panel'), 'nested component intercepted the hidden page slot');
  check(getComputedStyle(close!.closest('.version-tools-anchor')!).visibility === 'visible', 'selector is invisible');
  flushSync(() => close!.click());
  check(!document.querySelector('#hidden'), 'close did not hide the block');
  check(after.getBoundingClientRect().top === initialTop, 'closing changed the ordinary page layout');

  const settle = () => new Promise<void>(resolve => setTimeout(resolve, 50));
  const sameTop = (element: Element, expected: number, message: string) => check(Math.abs(element.getBoundingClientRect().top - expected) < 1, message);
  for (const anchoring of ['none', 'auto']) {
    document.documentElement.style.overflowAnchor = anchoring;
    flushSync(() => root.render(<>
      <ComponentScrollZones><section style={{ height: 1200 }}>Before</section></ComponentScrollZones>
      <PageBlock {...placement} hidden><HiddenBlock /></PageBlock>
      <ComponentScrollZones><section id="stable" style={{ height: 2400 }}>Visible content</section></ComponentScrollZones>
    </>));
    window.scrollTo({ top: 1800, behavior: 'instant' });
    await settle();
    const stable = document.querySelector('#stable')!;
    const top = stable.getBoundingClientRect().top;
    setHiddenPageBlocksVisible(true);
    await settle();
    sameTop(stable, top, `showing hidden blocks moved visible content (overflow-anchor: ${anchoring})`);
    // Intentional scrolling while previews are shown must survive hiding them.
    window.scrollBy({ top: 240, behavior: 'instant' });
    await settle();
    const movedTop = stable.getBoundingClientRect().top;
    check(movedTop < top, 'manual scrolling was blocked');
    setHiddenPageBlocksVisible(false);
    await settle();
    sameTop(stable, movedTop, `hiding hidden blocks moved visible content (overflow-anchor: ${anchoring})`);
  }

  flushSync(() => root.render(<div id="scroller" style={{ height: 300, overflowY: 'auto', overflowAnchor: 'none' }}>
    <ComponentScrollZones><section style={{ height: 500 }}>Before</section></ComponentScrollZones>
    <PageBlock {...placement} hidden><HiddenBlock /></PageBlock>
    <ComponentScrollZones><section id="inner-stable" style={{ height: 1200 }}>Inner content</section></ComponentScrollZones>
  </div>));
  window.scrollTo({ top: 0, behavior: 'instant' });
  const scroller = document.querySelector<HTMLElement>('#scroller')!;
  scroller.scrollTop = 600;
  await settle();
  const inner = document.querySelector('#inner-stable')!;
  const innerTop = inner.getBoundingClientRect().top;
  setHiddenPageBlocksVisible(true);
  await settle();
  sameTop(inner, innerTop, 'showing hidden blocks moved content inside a scroll container');
  setHiddenPageBlocksVisible(false);
  await settle();
  sameTop(inner, innerTop, 'hiding hidden blocks moved content inside a scroll container');
  flushSync(() => root.unmount());
}

run().then(() => report({ passed: true }), error => report({ error: String(error) }));
function report(result: unknown) {
  const output = document.createElement('pre'); output.id = 'result'; output.textContent = JSON.stringify(result); document.body.append(output);
}
