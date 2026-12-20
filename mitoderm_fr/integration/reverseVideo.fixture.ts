import { createReverseVideoPlayer } from '../src/app/scene-animation/video/reverseVideo';
declare const VIDEO_SOURCE: string;
declare const REVERSE_SOURCE: string;
async function run() {
  const forward = document.createElement('video'), reverse = document.createElement('video');
  for (const media of [forward, reverse]) { media.muted = true; media.playsInline = true; media.preload = 'auto'; document.body.append(media); }
  await Promise.all([forward, reverse].map(media => new Promise<void>((resolve, reject) => {
    media.addEventListener('loadeddata', () => resolve(), { once: true }); media.addEventListener('error', () => reject(new Error('Media load failed')), { once: true }); media.src = media === reverse ? REVERSE_SOURCE : VIDEO_SOURCE;
  })));
  let frames = 0;
  const player = createReverseVideoPlayer(forward, reverse, forward.duration, 1 / 24, () => frames++);
  document.body.append(player.image);
  const wait = async (condition: () => boolean) => {
    const deadline = performance.now() + 4000;
    while (!condition()) { if (player.error) throw new Error(player.error); if (performance.now() > deadline) throw new Error(`Switch stalled: time=${player.time}, direction=${player.direction}, frames=${frames}`); await new Promise(requestAnimationFrame); }
  };
  try {
    // Initial page top must keep the original first frame. Starting the reverse
    // file at its native end must not rewind/restart the entire story.
    for (let frame = 0; frame < 15; frame++) {
      player.drive(-1, 1, 0, forward.duration);
      await new Promise(requestAnimationFrame);
    }
    if (player.time !== 0 || player.moving || reverse.currentTime !== 0) throw new Error('Page-top startup played the reverse track');
    player.drive(1, 1, 0, forward.duration); player.seek(8); await wait(() => player.time > 8.1);
    player.prepare(-1); player.drive(-1, 1, 0, forward.duration);
    await wait(() => player.direction === -1 && player.time < 8);
    const time = player.time;
    player.prepare(1); player.drive(1, 1, 0, forward.duration);
    await wait(() => player.direction === 1 && player.time > time + .1);
    for (let cycle = 0; cycle < 2; cycle++) {
      player.drive(-1, 1, 0, forward.duration); player.seek(.08);
      await wait(() => player.time === 0 && !player.moving);
      player.drive(1, 1, 0, forward.duration);
      await wait(() => player.direction === 1 && player.time > .2);
    }
    player.drive(-1, 1, 0, forward.duration); player.seek(5);
    player.drive(0, 1, 0, forward.duration);
    await wait(() => player.direction === -1 && !player.moving);
    player.drive(-1, 1, 0, forward.duration);
    await wait(() => player.time < 4.8);
    return { ok: true, accepted: 2, runtime: { frames } };
  } finally { player.dispose(); forward.pause(); forward.remove(); reverse.remove(); }
}
(window as unknown as { result: Promise<unknown> }).result = run().catch(error => ({ error: String(error) }));
