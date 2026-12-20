/** Two native decoders, one presentation surface and a shared forward-time clock.
 * Direction-specific anchor routes can later consume that clock independently. */
export function createReverseVideoPlayer(forward: HTMLVideoElement, reverse: HTMLVideoElement, duration: number, frameDuration: number, changed: () => void) {
  const image = document.createElement('canvas'), context = image.getContext('2d');
  if (!context) throw new Error('Не удалось создать поверхность реверс-видео.');
  image.dataset.sceneVideoBackdrop = 'reverse-video'; image.setAttribute('aria-hidden', 'true');
  Object.assign(image.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '1', pointerEvents: 'none', background: '#000' });
  let active = forward, direction: -1 | 1 = 1, time = forward.currentTime;
  let desired = 0, rate = 1, start = 0, end = duration, moving = false, disposed = false, generation = 0, error = '';
  let pending: { media: HTMLVideoElement; time: number; assigned: boolean } | undefined;
  let fallback = 0, prepared = 0;
  const callbacks = new Map<HTMLVideoElement, number>();
  const presentedFrames = new Map<HTMLVideoElement, number>();
  const logical = (media: HTMLVideoElement, value: number) => media === forward ? value : duration - value;
  const physical = (media: HTMLVideoElement, value: number) => media === forward ? value : duration - value;
  function copy(media: HTMLVideoElement, mediaTime: number) {
    if (!media.videoWidth || !media.videoHeight) return false;
    if (image.width !== media.videoWidth || image.height !== media.videoHeight) { image.width = media.videoWidth; image.height = media.videoHeight; }
    try { context!.drawImage(media, 0, 0); } catch { return false; }
    time = Math.max(start, Math.min(end, logical(media, mediaTime))); changed(); return true;
  }
  copy(forward, forward.currentTime);
  function pause() {
    generation++; forward.pause(); reverse.pause(); moving = false;
  }
  function fail(message: string) { if (disposed) return; error = message; pending = undefined; pause(); changed(); }
  function play() {
    if (disposed || error || pending || !desired || moving) return;
    if (desired > 0 ? time >= end - .008 : time <= start + .008) return;
    const media = active, request = ++generation;
    moving = true; media.playbackRate = rate;
    void media.play().catch(() => {
      if (!disposed && generation === request) fail('Не удалось запустить реверс-дорожку. Проверьте файл или выключите реверс-видео.');
    });
  }
  function assign() {
    if (!pending || pending.assigned || pending.media.readyState < 1) return;
    pending.assigned = true;
    pending.media.currentTime = pending.time;
  }
  function present(media: HTMLVideoElement, mediaTime: number) {
    if (disposed || error || media.seeking || media.readyState < 2) return;
    if (pending) {
      if (media !== pending.media || !pending.assigned || Math.abs(media.currentTime - pending.time) > .008
        || mediaTime > pending.time + .001 || mediaTime < pending.time - frameDuration - .001) return;
      if (!copy(media, mediaTime)) return;
      active = media; direction = media === forward ? 1 : -1; pending = undefined;
      play(); changed();
    } else if (media === active) {
      copy(media, mediaTime);
      if (moving && (direction > 0 ? time >= end - .008 : time <= start + .008)) { time = direction > 0 ? end : start; pause(); changed(); }
    }
  }
  function watch(media: HTMLVideoElement) {
    if (disposed || typeof media.requestVideoFrameCallback !== 'function') return;
    callbacks.set(media, media.requestVideoFrameCallback((_now, metadata) => {
      // A compositor frame can arrive before seeked, or while a scroll pause
      // cancels a handoff. Seeking to that same frame may not emit it again.
      presentedFrames.set(media, metadata.mediaTime);
      present(media, metadata.mediaTime); watch(media);
    }));
  }
  function fallbackFrame() {
    fallback = 0;
    if (disposed) return;
    const media = pending?.media ?? active;
    if (typeof media.requestVideoFrameCallback !== 'function') present(media, media.currentTime);
    if (moving || pending) fallback = requestAnimationFrame(fallbackFrame);
  }
  const decoded = (event: Event) => {
    assign();
    const media = event.currentTarget as HTMLVideoElement;
    const mediaTime = presentedFrames.get(media);
    if (pending?.media === media && mediaTime !== undefined) present(media, mediaTime);
    if (!fallback && typeof (pending?.media ?? active).requestVideoFrameCallback !== 'function') {
      fallback = requestAnimationFrame(() => { fallback = requestAnimationFrame(fallbackFrame); });
    }
    changed();
  };
  const metadata = (event: Event) => {
    if (Number.isFinite(reverse.duration) && Math.abs(reverse.duration - duration) > .05) fail('Длительность реверс-видео отличается от основной дорожки.');
    else decoded(event);
  };
  const ended = (event: Event) => {
    if (!disposed && !pending && event.currentTarget === active) { time = direction > 0 ? end : start; pause(); changed(); }
  };
  const failed = () => fail('Реверс-видео недоступно или не поддерживается браузером.');
  for (const media of [forward, reverse]) { media.addEventListener('ended', ended); media.addEventListener('seeked', decoded); media.addEventListener('loadeddata', decoded); watch(media); }
  reverse.addEventListener('loadedmetadata', metadata); reverse.addEventListener('error', failed);
  return {
    image,
    get time() { return time; }, get direction() { return direction; }, get moving() { return moving; }, get error() { return error; },
    prepare(next: number) {
      // Start buffering and pre-position the other decoder during braking.
      const media = next < 0 ? reverse : forward;
      if (prepared !== next && media !== active && !pending && media.readyState >= 1 && !media.seeking) {
        prepared = next; media.currentTime = physical(media, time);
      }
    },
    drive(next: number, speed: number, from: number, to: number) {
      if (disposed || error) return;
      if (next !== direction) prepared = 0;
      desired = next; rate = speed; start = from; end = to;
      // An input pause stops playback, not the decoder handoff or anchor seek.
      // Let its confirmed frame settle, then resume from that track on new input.
      if (!next) { pause(); return; }
      const media = next < 0 ? reverse : forward;
      if (pending?.media !== media) {
        if (media !== active) { pause(); pending = { media, time: physical(media, time), assigned: false }; assign(); }
        else { pending = undefined; active.playbackRate = rate; play(); }
      }
      assign();
      if (!fallback && (moving || pending) && typeof media.requestVideoFrameCallback !== 'function') fallback = requestAnimationFrame(fallbackFrame);
    },
    seek(value: number) {
      pause(); time = Math.max(start, Math.min(end, value));
      pending = { media: desired < 0 ? reverse : forward, time: physical(desired < 0 ? reverse : forward, time), assigned: false }; assign();
    },
    pause() { desired = 0; pending = undefined; pause(); },
    dispose() {
      disposed = true; pause(); cancelAnimationFrame(fallback);
      for (const media of [forward, reverse]) {
        media.cancelVideoFrameCallback?.(callbacks.get(media) ?? 0);
        media.removeEventListener('ended', ended); media.removeEventListener('seeked', decoded); media.removeEventListener('loadeddata', decoded);
      }
      reverse.removeEventListener('loadedmetadata', metadata); reverse.removeEventListener('error', failed);
      reverse.removeAttribute('src'); reverse.load(); reverse.remove(); image.remove();
    },
  };
}
