import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { EditorExtensionsContext, EditorLauncher } from '../src/app/scene-animation/EditorExtensions';
import { createVideoBackdrop } from '../src/app/scene-animation/video/backdrop';
import '../src/app/scene-animation/SceneEditor.css';
const assert = (value: boolean, message: string) => { if (!value) throw new Error(message); };
const delay = () => new Promise(resolve => setTimeout(resolve, 60));
async function run() {
  document.body.innerHTML = '<main><section id="scene-a"><div><canvas></canvas></div><div class="launcher"></div></section><section id="track-a" style="height:1200px;background:#dde"></section><section id="scene-b"><div><canvas></canvas></div><div class="launcher"></div></section><section id="track-b" style="height:1200px;background:#edd"></section></main><div style="height:1000px"></div>';
  const sourceA = document.getElementById('scene-a')!, sourceB = document.getElementById('scene-b')!;
  const first = createVideoBackdrop(sourceA.querySelector('canvas')!, [document.getElementById('track-a')!], null, '');
  const second = createVideoBackdrop(sourceB.querySelector('canvas')!, [document.getElementById('track-b')!], null, '');
  first.update(); second.update();
  const mount = document.createElement('div'); document.body.append(mount); const root = createRoot(mount);
  let chosen = '';
  flushSync(() => root.render(<>
    <EditorExtensionsContext.Provider value={{ launcherHost: sourceA.querySelector('.launcher'), sceneId: 'a' }}><EditorLauncher><button id="edit-a" onClick={() => { chosen = 'a'; }}>Редактор первой сцены</button></EditorLauncher></EditorExtensionsContext.Provider>
    <EditorExtensionsContext.Provider value={{ launcherHost: sourceB.querySelector('.launcher'), sceneId: 'b' }}><EditorLauncher><button id="edit-b" onClick={() => { chosen = 'b'; }}>Редактор второй сцены</button></EditorLauncher></EditorExtensionsContext.Provider>
  </>));
  const a = document.querySelector<HTMLElement>('[data-scene-launcher="a"]')!, b = document.querySelector<HTMLElement>('[data-scene-launcher="b"]')!;
  const visible = (element: HTMLElement) => getComputedStyle(element).visibility !== 'hidden';
  const hit = (id: string) => { const element = document.getElementById(id)!, rect = element.getBoundingClientRect(); return element.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)); };
  const scroll = async (y: number) => { window.scrollTo(0, y); window.dispatchEvent(new Event('scroll')); first.update(); second.update(); await delay(); };
  await scroll(0); assert(visible(a) && !visible(b), 'inactive second scene overlaps first launcher');
  await scroll(800); assert(visible(a) && visible(b), `both scene launchers must be visible at their shared boundary: ${JSON.stringify({ y: scrollY, viewport: innerHeight, a: a.style.cssText, b: b.style.cssText, trackA: document.getElementById('track-a')!.getBoundingClientRect(), trackB: document.getElementById('track-b')!.getBoundingClientRect() })}`);
  assert(a.getBoundingClientRect().bottom <= document.getElementById('track-a')!.getBoundingClientRect().bottom, 'first launcher escapes its scene');
  assert(b.getBoundingClientRect().top >= document.getElementById('track-b')!.getBoundingClientRect().top, 'second launcher escapes its scene');
  assert(hit('edit-a') && hit('edit-b'), 'one launcher covers the other');
  document.getElementById('edit-a')!.click(); assert(chosen === 'a', 'wrong first editor');
  document.getElementById('edit-b')!.click(); assert(chosen === 'b', 'wrong second editor');
  await scroll(1400); assert(!visible(a) && visible(b), 'first launcher remains over the second scene');
  await scroll(2500); assert(!visible(a) && !visible(b), 'launchers escape the video scroll range');
  await scroll(0); assert(visible(a) && !visible(b), 'reverse scrolling loses first launcher');
  root.unmount(); first.dispose(); second.dispose(); assert(!document.querySelector('[data-scene-launcher]'), 'launcher survives unmount');
  return { ok: true, checks: 11 };
}
void run().then(result => {
  const out = document.createElement('pre'); out.id = 'result'; out.textContent = JSON.stringify(result); document.body.append(out);
}).catch(error => {
  const out = document.createElement('pre'); out.id = 'result'; out.textContent = JSON.stringify({ error: String(error) }); document.body.append(out);
});
