export const SCENE_PLAYBACK_EVENT = 'mitoderm:scene-playback';
const activeAttribute = 'data-scene-autoplay-active', ownedAttribute = 'data-scene-player-owned';

export interface ScenePlaybackEventDetail { target: Element; playing: boolean; loop?: boolean; preserveLayout?: boolean }

export function isSceneSlide(element: Element | null): boolean {
  return !!element?.matches('[data-readiness-provider="scene"],[data-scene-canvas]') || !!element?.querySelector('[data-readiness-provider="scene"],[data-scene-canvas]');
}

export function sceneAutoplayActive(host: Element): boolean {
  return !!host.closest(`[${activeAttribute}="true"]`);
}

export function scenePlayerOwned(host: Element): boolean {
  return !!host.closest(`[${ownedAttribute}="true"]`);
}

export function setSceneSlidePlayback(target: Element, playing: boolean, preserveLayout = false) {
  if (playing) target.setAttribute(activeAttribute, 'true'); else target.removeAttribute(activeAttribute);
  window.dispatchEvent(new CustomEvent<ScenePlaybackEventDetail>(SCENE_PLAYBACK_EVENT, { detail: { target, playing, preserveLayout } }));
}

function setSceneSlidePrepared(target: Element, owned: boolean) {
  if (owned) target.setAttribute(ownedAttribute, 'true'); else target.removeAttribute(ownedAttribute);
  window.dispatchEvent(new CustomEvent<ScenePlaybackEventDetail>(SCENE_PLAYBACK_EVENT, { detail: { target, playing: false, preserveLayout: owned } }));
}

/** Parent runtimes own only transitions; nested scenes own their media elements. */
export function createSlidePlayback() {
  let active: Element | undefined, preserve = false;
  const prepared = new Set<Element>();
  function prepare(next: Element[]) {
    const targets = new Set(next);
    for (const target of prepared) if (!targets.has(target)) setSceneSlidePrepared(target, false);
    for (const target of targets) if (!prepared.has(target)) setSceneSlidePrepared(target, true);
    prepared.clear(); for (const target of targets) prepared.add(target);
  }
  function sync(next?: Element, preserveLayout = false) {
    if (active === next) { preserve = preserveLayout; return; }
    if (active) setSceneSlidePlayback(active, false, preserve);
    active = next; preserve = preserveLayout;
    if (active) setSceneSlidePlayback(active, true);
  }
  function reset() {
    if (active) setSceneSlidePlayback(active, false);
    active = undefined; preserve = false;
    for (const target of prepared) setSceneSlidePrepared(target, false);
    prepared.clear();
  }
  return { prepare, sync, reset };
}
