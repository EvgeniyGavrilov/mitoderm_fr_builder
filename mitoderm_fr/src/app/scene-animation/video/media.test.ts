import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { measureVideoFrameRate } from './media';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('enriches an existing MP4 with container FPS metadata', async () => {
  const bytes = readFileSync('src/app/components/component_b3d3be2854411ac40086d6eb9a6289e2/v1/media/a7c37d480e74d8ec722df7215821079ddc11534e2f822aca9a4125643dd88ee0.mp4');
  const fetchMock = vi.fn(() => Promise.resolve(new Response(bytes, { status: 200 })));
  vi.stubGlobal('fetch', fetchMock);
  await expect(measureVideoFrameRate('/video.mp4')).resolves.toEqual({ sourceFps: 24, sourceFrameRateType: 'constant' });
  expect(fetchMock).toHaveBeenCalledWith('/video.mp4', expect.objectContaining({ cache: 'force-cache', credentials: 'same-origin' }));
});
