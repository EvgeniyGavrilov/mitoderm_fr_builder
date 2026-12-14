import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { LayerOverlay } from '../src/app/versioning/link-areas/LayerOverlay';
import { ComponentScrollZones } from '../src/app/component-layout/ComponentLayout';
import type { LayerController } from '../src/app/versioning/link-areas/useLayerState';
import type { LinkAreasDocument } from '../src/app/versioning/link-areas/document';
import { ComponentLinkAreas, LinkAreasPanel } from '../src/app/versioning/link-areas/ComponentLinkAreas';
import { Component as Intro } from '../src/app/components/Intro/v1/Component';
let savedIntro: LinkAreasDocument = { schemaVersion: 1, enabled: false, areas: [] };
Object.assign(window, { testLayerFetch: async (_path: string, options?: RequestInit) => {
  if (options?.method !== 'PATCH') throw new Error('Configuration must come from version JSON');
  if (options?.method === 'PATCH') {
    const payload = JSON.parse(String(options.body));
    if (payload.componentId !== 'Intro' || payload.version !== 'v1') throw new Error('Wrong layer owner');
    savedIntro = payload.document;
  }
  return Response.json({ componentId: 'Intro', version: 'v1', revision: 'a'.repeat(64), exists: savedIntro.enabled, document: savedIntro });
} });
const host = document.createElement('div'); host.id = 'grid'; document.body.append(host);
const root = createRoot(host);
let documentValue: LinkAreasDocument = { schemaVersion: 1, enabled: true, areas: [{ id: 'one', name: 'Товар', href: '#target', label: { en: '', ru: '', he: '' }, desktop: [50, 50, 20, 20], mobile: [25, 25, 40, 30] }] };
let mobile = false, editing = true;
function render() {
  const controller = { owner: 'Example/v1', document: documentValue, saved: documentValue, editing, error: null, saving: false, viewport: mobile ? 'mobile' : 'desktop', change: (value: LinkAreasDocument) => { documentValue = value; render(); } } as LayerController;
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
  flushSync(() => root.render(<ComponentLinkAreas componentId="Intro" version="v1"><Intro />
    <div data-editor-tools><LinkAreasPanel /></div>
  </ComponentLinkAreas>));
  await delay();
  [...host.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === 'Настроить области')!.click(); await delay();
  const checkbox = document.querySelector<HTMLInputElement>('input[type="checkbox"]')!;
  assert(!checkbox.disabled, 'Intro link layer did not load'); checkbox.click(); await delay();
  const panel = document.querySelector<HTMLElement>('.link-areas-panel')!;
  const panelBox = panel.getBoundingClientRect();
  assert(getComputedStyle(panel).position === 'fixed' && panelBox.top >= 0 && panelBox.bottom <= innerHeight && panelBox.left >= 0 && panelBox.right <= innerWidth, 'Intro settings panel is outside the viewport');
  assert(Number(getComputedStyle(panel).zIndex) > 65, 'settings are behind the editing layer');
  const button = (text: string) => [...panel.querySelectorAll('button')].find(node => node.textContent === text)!;
  button('Добавить область').click(); await delay();
  const input = panel.querySelector<HTMLInputElement>('input[placeholder="/catalog"]')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '#collection');
  input.dispatchEvent(new Event('input', { bubbles: true })); await delay();
  const scrollBody = panel.querySelector<HTMLElement>('.link-areas-panel__body')!;
  scrollBody.scrollTop = scrollBody.scrollHeight;
  const save = button('Сохранить области'), saveBox = save.getBoundingClientRect();
  assert(!save.disabled && saveBox.top >= 0 && saveBox.bottom <= innerHeight, 'save is unreachable');
  assert(document.elementFromPoint(saveBox.left + saveBox.width / 2, saveBox.top + saveBox.height / 2) === save, 'save is covered by the scene');
  save.click(); await delay();
  assert(savedIntro.enabled && savedIntro.areas[0]?.href === '#collection', 'Intro area was not saved');
  assert(!!document.querySelector('[data-link-areas-owner="Intro/v1"] .link-area-handle'), 'Intro area not rendered');
  button('Добавить многоугольник').click(); await delay();
  const polygonSurface = document.querySelector<HTMLElement>('[data-link-areas-owner="Intro/v1"] [data-link-areas-layer][data-drawing]')!;
  const surfaceBox = polygonSurface.getBoundingClientRect();
  for (const [x, y] of [[.15, .2], [.75, .2], [.45, .65]]) {
    polygonSurface.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0, clientX: surfaceBox.left + surfaceBox.width * x, clientY: surfaceBox.top + surfaceBox.height * y }));
    await delay();
  }
  const polygonField = [...panel.querySelectorAll<HTMLElement>('.link-area-fields')].at(-1)!;
  const polygonInput = polygonField.querySelector<HTMLInputElement>('input[placeholder="/catalog"]')!;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(polygonInput, '#polygon');
  polygonInput.dispatchEvent(new Event('input', { bubbles: true })); await delay();
  assert(button('Сохранить области').disabled, 'unfinished polygon can be saved');
  button('Завершить фигуру').click(); await delay();
  assert(!button('Сохранить области').disabled, 'completed polygon cannot be saved');
  button('Сохранить области').click(); await delay();
  assert(savedIntro.areas[1]?.desktop.length === 3 && savedIntro.areas[1]?.mobile.length === 3, 'polygon points were not saved for both viewports');
  panel.querySelector<HTMLButtonElement>('[aria-label="Закрыть настройки областей"]')!.click(); await delay();
  assert(!document.querySelector('.link-areas-panel'), 'settings did not close');
  const polygonLink = document.querySelector<HTMLAnchorElement>('[data-link-areas-owner="Intro/v1"] [data-link-area-polygon] a')!;
  assert(getComputedStyle(polygonLink).clipPath !== 'none', 'polygon link has no clip path');
  const runtimeBox = polygonLink.getBoundingClientRect();
  const inside = document.elementFromPoint(runtimeBox.left + runtimeBox.width * .45, runtimeBox.top + runtimeBox.height * .35);
  assert(inside === polygonLink || polygonLink.contains(inside), 'inside of polygon is not clickable');
  const outside = document.elementFromPoint(runtimeBox.left + runtimeBox.width * .17, runtimeBox.top + runtimeBox.height * .6);
  assert(outside !== polygonLink && !polygonLink.contains(outside), 'polygon bounding box is clickable outside the shape');
  [...host.querySelectorAll('button')].find(node => node.getAttribute('aria-label') === 'Настроить области')!.click(); await delay();
  assert(!!document.querySelector('.link-areas-panel'), 'settings did not reopen');
  const result = document.createElement('pre'); result.id = 'result'; result.textContent = JSON.stringify({ ok: true, checks: 23 }); document.body.append(result);
}
void run().catch(error => { const result = document.createElement('pre'); result.id = 'result'; result.textContent = JSON.stringify({ error: String(error) }); document.body.append(result); });
