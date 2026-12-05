import { afterEach, expect, it } from 'vitest';
import { readSceneMetadata } from './sceneMetadata';

afterEach(() => { document.body.innerHTML = ''; });
it('reads only unique scene providers and treats missing configuration as no wait', () => {
  expect(readSceneMetadata()).toMatchObject({ status: 'not-required', ready: true });
  expect(readSceneMetadata('#missing')).toMatchObject({ status: 'missing', ready: false });
  expect(readSceneMetadata('[')).toMatchObject({ status: 'invalid', ready: false });
  document.body.innerHTML = '<section id="plain"></section><div class="duplicate" data-readiness-provider="scene"></div><div class="duplicate" data-readiness-provider="scene"></div>';
  expect(readSceneMetadata('#plain')).toMatchObject({ status: 'not-scene', ready: false });
  expect(readSceneMetadata('.duplicate')).toMatchObject({ status: 'ambiguous', ready: false });
});
it('distinguishes pending and ready metadata', () => {
  document.body.innerHTML = '<section id="scene" data-readiness-provider="scene" data-ready="false"></section>';
  expect(readSceneMetadata('#scene')).toMatchObject({ status: 'pending', ready: false });
  document.querySelector('#scene')!.setAttribute('data-ready', 'true');
  expect(readSceneMetadata('#scene')).toMatchObject({ status: 'ready', ready: true });
});
