import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { parseMp4FrameRate } from './frameRate';

it('reads the real MP4 frame table instead of estimating playback FPS', () => {
  const first = readFileSync('src/app/components/component_b6d79b303bd637757baa2071a36d8d28/v1/media/93f15eaa010e1f06ba0e358f9b5261f249c9fb25a652d82ff0d127255f57d608.mp4');
  const second = readFileSync('src/app/components/component_b3d3be2854411ac40086d6eb9a6289e2/v1/media/a7c37d480e74d8ec722df7215821079ddc11534e2f822aca9a4125643dd88ee0.mp4');
  for (const buffer of [first, second]) expect(parseMp4FrameRate(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength))).toEqual({ fps: 24, type: 'constant' });
});

it('returns undefined for an unsupported or malformed container', () => {
  expect(parseMp4FrameRate(new ArrayBuffer(32))).toBeUndefined();
});
