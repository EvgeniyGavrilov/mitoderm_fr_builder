import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { LayerOverlay } from '../src/app/versioning/link-areas/LayerOverlay';
import { ComponentScrollZones } from '../src/app/component-layout/ComponentLayout';
import type { LayerController } from '../src/app/versioning/link-areas/useLayerState';
import type { LinkAreasDocument } from '../src/app/versioning/link-areas/document';
const host = document.createElement('div'); host.id = 'grid'; document.body.append(host);
const root = createRoot(host);
let documentValue: LinkAreasDocument = { schemaVersion: 1, enabled: true, areas: [{ id: 'one', name: 'Товар', href: '#target', label: { en: '', ru: '', he: '' }, desktop: [50, 50, 20, 20], mobile: [25, 25, 40, 30] }] };
let mobile = false, editing = true;
function render() {
  const controller = { owner: 'Example/v1', document: documentValue, saved: documentValue, editing, revision: 'a'.repeat(64), loading: false, saving: false, viewport: mobile ? 'mobile' : 'desktop', change: (value: LinkAreasDocument) => { documentValue = value; render(); } } as LayerController;
  flushSync(() => root.render(<><ComponentScrollZones><LayerOverlay controller={controller}><section id="content"><h1>Component without an image</h1><p>Real layout and link geometry</p></section></LayerOverlay></ComponentScrollZones><section id="sibling">Sibling</section></>));
}
const delay = () => new Promise(resolve => setTimeout(resolve, 40));
const assert = (ok: boolean, message: string) => { if (!ok) throw new Error(message); };
const near = (a: number, b: number) => Math.abs(a - b) < 1;
async function run() {
  render(); await delay();
  const content = document.querySelector<HTMLElement>('#content')!, sibling = document.querySelector<HTMLElement>('#sibling')!;
  const initial = content.getBoundingClientRect();
  assert(content.parentElement?.tagName === 'MITO-CONTENT-ZONE', 'content was reparented');
  assert(near(initial.width, 400) && near(sibling.getBoundingClientRect().width, 300), 'grid geometry changed');
  const link = () => document.querySelector<HTMLAnchorElement>('[data-link-areas-owner] a')!;
  let area = link().getBoundingClientRect();
  assert(near(area.left, initial.left + initial.width * .4) && near(area.top, initial.top + initial.height * .4), 'desktop area misplaced');
  assert(near(area.width, initial.width * .2) && near(area.height, initial.height * .2), 'desktop size incorrect');
  const move = document.querySelector<HTMLButtonElement>('[aria-label="Переместить Товар"]')!;
  move.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', shiftKey: true, bubbles: true })); await delay();
  assert(documentValue.areas[0].desktop[0] === 51 && documentValue.areas[0].mobile[0] === 25, 'keyboard move changed wrong viewport');
  mobile = true; render(); await delay(); area = link().getBoundingClientRect();
  assert(near(area.width, initial.width * .4) && near(area.left, initial.left + initial.width * .05), 'mobile coordinates incorrect');
  window.scrollTo(0, 200);
  // Chrome virtual-time mode can defer compositor scroll events past timer callbacks.
  window.dispatchEvent(new Event('scroll')); await delay();
  const scrolled = content.getBoundingClientRect(); area = link().getBoundingClientRect();
  assert(near(area.top, scrolled.top + scrolled.height * .1), `layer did not follow scroll: area=${area.top}, content=${scrolled.top}, height=${scrolled.height}, scroll=${window.scrollY}`);
  documentValue = { ...documentValue, enabled: false }; render(); await delay(); assert(!link(), 'disabled layer still rendered');
  documentValue = { ...documentValue, enabled: true }; editing = false; render(); await delay();
  assert(!!link() && getComputedStyle(link()).pointerEvents === 'auto', 'reenabled runtime link is inactive');
  assert(!document.querySelector('.link-area-handle'), 'runtime contains editor handles');
  assert(near(content.getBoundingClientRect().width, initial.width), 'toggle changed layout');
  const result = document.createElement('pre'); result.id = 'result'; result.textContent = JSON.stringify({ ok: true, checks: 10 }); document.body.append(result);
}
void run().catch(error => { const result = document.createElement('pre'); result.id = 'result'; result.textContent = JSON.stringify({ error: String(error) }); document.body.append(result); });
