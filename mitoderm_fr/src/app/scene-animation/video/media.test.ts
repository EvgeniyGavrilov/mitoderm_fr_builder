import { readFileSync } from 'node:fs';
import { afterEach, expect, it, vi } from 'vitest';
import { measureVideoFrameRate, videoMetadata } from './media';

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });

it('enriches an existing MP4 with container FPS metadata', async () => {
  const bytes = readFileSync('src/app/components/component_b3d3be2854411ac40086d6eb9a6289e2/v1/media/a7c37d480e74d8ec722df7215821079ddc11534e2f822aca9a4125643dd88ee0.mp4');
  const fetchMock = vi.fn(() => Promise.resolve(new Response(bytes, { status: 200 })));
  vi.stubGlobal('fetch', fetchMock);
  await expect(measureVideoFrameRate('/video.mp4')).resolves.toEqual({ sourceFps: 24, sourceFrameRateType: 'constant' });
  expect(fetchMock).toHaveBeenCalledWith('/video.mp4', expect.objectContaining({ cache: 'force-cache', credentials: 'same-origin' }));
});

it('rejects a late response after cancellation even if fetch does not honor abort', async () => {
  const bytes = readFileSync('src/app/components/component_b3d3be2854411ac40086d6eb9a6289e2/v1/media/a7c37d480e74d8ec722df7215821079ddc11534e2f822aca9a4125643dd88ee0.mp4');
  let finish!: (response: Response) => void;
  vi.stubGlobal('fetch', vi.fn(() => new Promise(resolve => { finish = resolve; })));
  const controller = new AbortController(), result = measureVideoFrameRate('/video.mp4', controller.signal);
  controller.abort(); finish(new Response(bytes));
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
});

it('does not restart metadata playback from a queued handler after abort', async () => {
  vi.spyOn(HTMLMediaElement.prototype, 'load').mockImplementation(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
  const create = document.createElement.bind(document);
  let media!: HTMLVideoElement;
  vi.spyOn(document, 'createElement').mockImplementation((tag, options) => {
    const element = create(tag, options);
    if (tag === 'video') {
      media = element as HTMLVideoElement;
      media.requestVideoFrameCallback = vi.fn(() => 1);
      media.cancelVideoFrameCallback = vi.fn();
    }
    return element;
  });
  const controller = new AbortController(), result = videoMetadata('/video.webm', controller.signal);
  const stale = media.onloadedmetadata!;
  controller.abort(); stale.call(media, new Event('loadedmetadata'));
  await expect(result).rejects.toMatchObject({ name: 'AbortError' });
  expect(play).not.toHaveBeenCalled();
  expect(media.requestVideoFrameCallback).not.toHaveBeenCalled();
});
