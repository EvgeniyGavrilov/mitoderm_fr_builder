import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useState } from 'react';
import { SceneNavAddItem, SceneNavItemEditor } from '../src/app/versioning/scene-nav/SceneNavTrackingEditor';
import type { TrackingItem, TrackingUpdate } from '../src/app/versioning/scene-nav/api';
import { Component as Menu } from '../src/app/components/SceneNavMenu/v2/Component';

const placement = { sourceFile: 'src/app/pages/Test/v1/components-list.json', blockKey: 'menu', componentId: 'SceneNavMenu', version: 'v2' };
let saved: TrackingItem[] = [{ id: 'one', name: 'First', selector: '#old' }];
let writes = 0;
Object.assign(window, { testFetch: async (_path: string, options?: RequestInit) => {
  if (options?.method !== 'PATCH') throw new Error('Settings must come from page props');
  const payload = JSON.parse(String(options.body)); writes++;
  if (payload.operation === 'add') saved = [...saved, { id: payload.itemId, name: payload.name, selector: '' }];
  else if (payload.operation === 'rename') saved = saved.map(item => item.id === payload.itemId ? { ...item, name: payload.name } : item);
  else saved = saved.map(item => item.id === payload.itemId ? { ...item, selector: payload.selector } : item);
  return Response.json({ ...placement, operation: payload.operation, itemId: payload.itemId, selector: payload.operation === 'add' ? '' : payload.selector, name: payload.name });
} });
function Page() {
  const [items, setItems] = useState(saved);
  const onSaved = (update: TrackingUpdate) => setItems(current => { const next = update(current); saved = next; return next; });
  return <><Menu items={items} __editor={{
    itemActions: new Map(items.map(item => [item.id, <SceneNavItemEditor key={item.id} placement={placement} item={item} onSaved={onSaved} />] as const)),
    addAction: <SceneNavAddItem placement={placement} items={items} onSaved={onSaved} />,
  }} /><section id="old">Old block</section><section id="new">New block</section><section id="last">Last block</section><div aria-hidden="true" style={{ height: 300 }} /></>;
}
const delay = () => new Promise(resolve => setTimeout(resolve, 60));
const assert = (ok: boolean, message: string) => { if (!ok) throw new Error(message); };
const button = (label: string) => [...document.querySelectorAll<HTMLButtonElement>('button')].find(node => (node.getAttribute('aria-label') ?? node.textContent) === label)!;
const active = () => document.querySelector('nav [aria-current]');
async function run() {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host);
  flushSync(() => root.render(<Page />)); await delay();
  assert(host.querySelector('.scene-nav-settings-launcher') === null, 'old global launcher still exists');
  const badge = button('Menu item settings: First');
  const badgeBox = badge.getBoundingClientRect();
  const anchorBox = badge.closest('.scene-nav-menu-v2__item')!.querySelector('.scene-nav-menu-v2__anchor')!.getBoundingClientRect();
  assert(badge.closest('nav') && badgeBox.left >= 0 && badgeBox.right <= innerWidth, 'item badge is not reachable');
  assert(Math.abs(badgeBox.left + badgeBox.width / 2 - anchorBox.right) <= 1 && Math.abs(badgeBox.top + badgeBox.height / 2 - anchorBox.top) <= 1, 'pencil is not centered on the top-right corner');
  badge.click(); await delay();
  assert(!!document.querySelector('.scene-nav-item-editor-panel'), 'item settings panel did not open');
  button('Choose block: First').click(); await delay();
  assert(!!document.querySelector('.scene-anchor-picker'), 'picker did not open');
  const target = document.getElementById('new')!;
  target.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); await delay(); target.click(); await delay();
  assert(writes === 1 && saved[0].selector === '[id="new"]', 'assignment not saved');
  window.scrollTo(0, 0); window.dispatchEvent(new Event('scroll')); await delay();
  assert(!active(), 'old block still activates item');
  window.scrollTo(0, target.offsetTop); window.dispatchEvent(new Event('scroll')); await delay();
  assert(active()?.getAttribute('data-anchor-id') === 'one', `new block not active at ${scrollY}`);
  const before = scrollY, hash = location.hash;
  document.querySelector<HTMLButtonElement>('nav .scene-nav-menu-v2__anchor')!.click(); await delay();
  assert(scrollY === before && location.hash === hash, 'tracking changed click navigation');
  button('Menu item settings: First').click(); await delay();
  const name = document.querySelector<HTMLInputElement>('input[aria-label="Menu item text"]')!;
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!;
  setValue.call(name, 'Updated'); name.dispatchEvent(new Event('input', { bubbles: true })); await delay();
  button('Save text').click(); await delay();
  assert(writes === 2 && saved[0].name === 'Updated', 'new item text not saved');
  const add = button('Add menu item'); add.scrollIntoView({ block: 'nearest', inline: 'nearest' }); await delay();
  const addBox = add.getBoundingClientRect();
  assert(addBox.left >= 0 && addBox.right <= innerWidth, 'add button is not reachable');
  add.click(); await delay();
  const addedName = document.querySelector<HTMLInputElement>('input[aria-label="New item name"]')!;
  setValue.call(addedName, 'Second'); addedName.dispatchEvent(new Event('input', { bubbles: true })); await delay();
  button('Create item').click(); await delay();
  assert(writes === 3 && saved.length === 2 && saved[1].name === 'Second', 'new item not added');
  button('Menu item settings: Second').click(); await delay(); button('Choose block: Second').click(); await delay();
  const last = document.getElementById('last')!; last.dispatchEvent(new PointerEvent('pointermove', { bubbles: true })); await delay(); last.click(); await delay();
  assert(writes === 4 && saved[1].selector === '[id="last"]', 'new item block not assigned');
  window.scrollTo(0, last.offsetTop); window.dispatchEvent(new Event('scroll'));
  let activated = false;
  for (let attempt = 0; attempt < 40 && !activated; attempt++) {
    await delay(); activated = active()?.getAttribute('data-anchor-id') === saved[1].id;
  }
  assert(activated, `added item does not activate: scroll=${scrollY}, top=${last.getBoundingClientRect().top}, active=${active()?.getAttribute('data-anchor-id') ?? 'none'}`);
  root.unmount();
  return { ok: true, checks: 14 };
}
void run().then(result => {
  const out = document.createElement('pre'); out.id = 'result'; out.textContent = JSON.stringify(result); document.body.append(out);
}).catch(error => {
  const out = document.createElement('pre'); out.id = 'result'; out.textContent = JSON.stringify({ error: String(error) }); document.body.append(out);
});
