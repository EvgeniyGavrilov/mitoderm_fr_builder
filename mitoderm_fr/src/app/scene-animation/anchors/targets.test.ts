import { afterEach, expect, it } from 'vitest';
import { cssValue, describeTarget, discoverTargets, resolvePageTarget, targetAt, targetSelector } from './targets';
afterEach(() => { document.body.innerHTML = ''; });
it('prefers explicit DOM IDs over generated component tokens, including nested headings', () => {
  document.body.innerHTML = '<main data-scene-node="page"><section id="products" data-scene-node="hashed"><article id="products-0" data-scene-item="product:a"><h3>Product</h3></article></section></main>';
  expect(targetSelector(document.querySelector('section')!)).toBe('[id="products"]');
  expect(targetSelector(document.querySelector('article')!)).toBe('[id="products-0"]');
  expect(targetSelector(document.querySelector('h3')!)).toBe('[id="products-0"] h3');
});
it('keeps an initially unique item scoped when another section later adds the same product', () => {
  document.body.innerHTML = '<section data-scene-node="catalog"><a data-scene-item="a">A</a></section><section data-scene-node="related"></section>';
  const item = document.querySelector('a')!, selector = targetSelector(item)!;
  document.querySelectorAll('section')[1].append(item.cloneNode(true));
  expect(resolvePageTarget(selector)).toBe(item);
  item.remove(); expect(() => resolvePageTarget(selector)).toThrow(/Не найден/);
});
it('scopes repeated product IDs to components and keeps anchors after reordering and insertion', () => {
  document.body.innerHTML = '<section data-scene-node="catalog"><a data-scene-item="a">A</a><a data-scene-item="b">B</a></section><section data-scene-node="related"><a data-scene-item="b">Related B</a></section>';
  const list = document.querySelector('section')!, b = list.children[1];
  const selector = targetSelector(b)!;
  expect(selector).toContain('catalog'); expect(selector).not.toMatch(/nth-/);
  list.prepend(b); expect(resolvePageTarget(selector)).toBe(b);
  const inserted = document.createElement('a'); inserted.dataset.sceneItem = 'c'; list.prepend(inserted);
  expect(resolvePageTarget(selector)).toBe(b);
  b.remove(); expect(() => resolvePageTarget(selector)).toThrow(/Не найден/);
});
it('uses the visible responsive copy and refuses to silently choose between two visible copies', () => {
  document.body.innerHTML = '<section data-scene-node="catalog"><div id="desktop"><a data-scene-item="product:a">Desktop</a></div><div id="mobile" style="display:none"><a data-scene-item="product:a">Mobile</a></div></section>';
  const desktop = document.querySelector('#desktop') as HTMLElement, mobile = document.querySelector('#mobile') as HTMLElement;
  const selector = targetSelector(desktop.firstElementChild!)!;
  desktop.style.display = 'none'; mobile.style.display = 'block';
  expect(resolvePageTarget(selector)).toBe(mobile.firstElementChild);
  desktop.style.display = 'block'; expect(() => resolvePageTarget(selector)).toThrow(/неоднозначен/);
});
it('supports nested keyed lists and escaped identities without using language-dependent text', () => {
  const section = document.createElement('section'); section.dataset.sceneNode = 'catalog'; document.body.append(section);
  for (const groupId of ['one', 'two']) {
    const group = document.createElement('div'); group.dataset.sceneItem = groupId;
    const item = document.createElement('div'); item.dataset.sceneItem = 'quote"\\]\n';
    const heading = document.createElement('h3'); heading.textContent = 'English'; item.append(heading); group.append(item); section.append(group);
  }
  const heading = section.children[1].querySelector('h3')!, selector = targetSelector(heading)!;
  expect(selector).toContain('two'); heading.textContent = 'Русский';
  expect(resolvePageTarget(selector)).toBe(heading);
  expect(document.querySelector(`[data-scene-item=${cssValue('quote"\\]\n')}]`)).not.toBeNull();
});
it('excludes editor UI and refuses unkeyed ambiguous list headings', () => {
  document.body.innerHTML = '<section data-scene-node="list"><ul><li><h3>One</h3></li><li><h3>Two</h3></li></ul></section><div data-editor-tools><h2 id="editor-title">Editor</h2></div>';
  expect(targetSelector(document.querySelector('h3')!)).toBeUndefined();
  expect(discoverTargets().map(target => target.name).join(' ')).not.toContain('Editor');
  expect(() => resolvePageTarget('h3')).toThrow(/неоднозначен/);
  expect(() => resolvePageTarget('[')).toThrow(/CSS/);
});
it('offers the clicked heading, item or whole component according to picker mode', () => {
  document.body.innerHTML = '<section data-scene-node="list" data-scene-component="Products"><a data-scene-item="a"><h3><span>Product A</span></h3></a></section>';
  const text = document.querySelector('span')!;
  expect(targetAt(text, 'auto')?.kind).toBe('Заголовок');
  expect(targetAt(text, 'item')?.kind).toBe('Элемент списка');
  expect(targetAt(text, 'component')?.kind).toBe('Компонент');
  expect(describeTarget(document.querySelector('section')!)?.name).toContain('Products');
});

it('picks a button inside a component for navigation instead of the whole section', () => {
  document.body.innerHTML = '<section data-scene-node="hero"><button id="next"><span>Next</span></button></section>';
  const picked = targetAt(document.querySelector('span')!, 'action');
  expect(picked?.element).toBe(document.querySelector('button'));
  expect(resolvePageTarget(picked!.selector)).toBe(document.querySelector('button'));
});
