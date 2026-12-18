/** A visible copy of accepted reverse frames; the decoder itself can present stale frames. */
export function createReversePresentation(video: HTMLVideoElement, frameDuration: () => number, presented: (time: number) => void) {
  if (video.readyState < 2 || !video.videoWidth || !video.videoHeight) return;
  const image = document.createElement('canvas');
  image.width = video.videoWidth; image.height = video.videoHeight;
  const context = image.getContext('2d');
  if (!context) return;
  try { context.drawImage(video, 0, 0); } catch { return; }
  // Exclude this runtime-owned surface from the scene's layout mutation observer.
  image.dataset.sceneVideoBackdrop = 'reverse'; image.setAttribute('aria-hidden', 'true');
  Object.assign(image.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '1', pointerEvents: 'none', background: '#000' });
  let disposed = false, callback = 0, fallback = 0, generation = 0;
  let lastTime = video.currentTime;
  let pending: { time: number; decoded: boolean; copied: boolean } | undefined;
  const nativeFrames = typeof video.requestVideoFrameCallback === 'function';
  const matches = () => pending && !video.seeking && Math.abs(video.currentTime - pending.time) < .008;
  function finish() {
    if (!pending?.decoded || !pending.copied) return;
    const time = pending.time;
    pending = undefined; presented(time);
  }
  function copy(mediaTime: number) {
    if (!pending || !Number.isFinite(mediaTime)) return;
    // currentTime reports the requested seek, not the PTS of the visible frame.
    // Accept only the frame containing that time, never a frame ahead of it or
    // ahead of the last image already shown during this reverse sequence.
    if (mediaTime > lastTime + .001 || mediaTime > pending.time + .001
      || mediaTime < pending.time - frameDuration() - .001) return;
    try { context!.drawImage(video, 0, 0); } catch { return; }
    lastTime = mediaTime; pending.copied = true;
    finish();
  }
  function watch() {
    if (disposed || !nativeFrames) return;
    callback = video.requestVideoFrameCallback((_now, metadata) => {
      if (disposed) return;
      copy(metadata.mediaTime); watch();
    });
  }
  watch();
  return {
    image,
    get ready() { return !pending; },
    request(time: number) {
      generation++; cancelAnimationFrame(fallback);
      // Seeking within the already displayed frame need not emit a new callback.
      pending = { time, decoded: false, copied: time >= lastTime && time < lastTime + frameDuration() };
    },
    decoded() {
      if (!matches()) return;
      pending!.decoded = true;
      if (nativeFrames) { finish(); return; }
      // Older browsers have no frame metadata. Retain a paint boundary after
      // seeked instead of immediately requesting another seek in the same RAF.
      const request = ++generation;
      fallback = requestAnimationFrame(() => {
        if (disposed || request !== generation) return;
        fallback = requestAnimationFrame(() => {
          if (disposed || request !== generation || !matches()) return;
          copy(video.currentTime);
        });
      });
    },
    dispose() {
      disposed = true; generation++;
      if (nativeFrames) video.cancelVideoFrameCallback?.(callback);
      cancelAnimationFrame(fallback); image.remove();
    },
  };
}
