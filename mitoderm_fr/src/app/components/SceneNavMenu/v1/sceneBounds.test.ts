import { describe, expect, it } from 'vitest';
import { sceneMenuOffset } from './sceneBounds';

describe('scene menu bounds', () => {
  it('hides before the scene and slides out at its end', () => {
    expect(sceneMenuOffset(200, 1000, 80, 50)).toEqual({ visible: false, offset: 0 });
    expect(sceneMenuOffset(80, 1000, 80, 50)).toEqual({ visible: true, offset: 0 });
    expect(sceneMenuOffset(-500, 110, 80, 50)).toEqual({ visible: true, offset: -20 });
    expect(sceneMenuOffset(-500, 80, 80, 50)).toEqual({ visible: false, offset: -50 });
  });
});
