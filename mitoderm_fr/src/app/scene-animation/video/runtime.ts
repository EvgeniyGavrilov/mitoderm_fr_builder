import * as THREE from 'three';
import { isSceneEditorScroll } from '../scrollAnchors';
import type { SceneSource } from '../objectSchema';
import { resolveVideoURL } from './media';
import { advanceFromScroll, parseVideo, timeAtDistance, DEFAULT_CONTENT_SMOOTHING_MS, DEFAULT_NAVIGATION_SPEED, type NavigationSpeed, type SceneVideo } from './model';
import { controlVideoLayout } from './layout';
import { controlVideoOverlayLayout } from './overlayLayout';
import { createVideoScrollLimit } from './scrollLimit';
import { smoothVideoTime } from './smoothing';
import { anchorHash, findHashAnchor, findNavigationAnchor, stepAnchorScroll } from './anchorNavigation';
import { createSlidePlayback } from '../slidePlayback';
import { createFrameScheduler } from './frameScheduler';
import { advanceCatchUpMotion, type CatchUpMotion } from './catchUpMotion';
import { createSceneWidthResizeObserver, sceneResizeDisabled } from '../observerPolicy';
import { createReversePresentation } from './reversePresentation';
import { createReverseVideoPlayer } from './reverseVideo';
import { createVideoPreload } from './preload';

export interface VideoStatus { ready: boolean; pageReady: boolean; time: number; target: number; rate: number; preview: boolean; playing: boolean; error: string; warning: string; native?: boolean; renderFps?: number; renderFpsLimit?: number }
/** Only the newest seek is retained. No React state or scene rebuilds on scroll. */
export function createVideoRuntime(scene: THREE.Scene, wake: () => void) {
  let config: SceneVideo | null = null, source: SceneSource | undefined, canvas: HTMLCanvasElement | undefined;
  let video: HTMLVideoElement | undefined, texture: THREE.VideoTexture | undefined;
  // Page readiness is initialization state, not the decoder's transient seek state.
  // Reset for a new media resource; ordinary seeks must not blink dependent UI.
  let mediaInitialized = false, pageInitialized = false;
  let mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | undefined;
  let layout: ReturnType<typeof controlVideoLayout> | undefined;
  let playerLayout: ReturnType<typeof controlVideoOverlayLayout> | undefined;
  let playbackScheduler: ReturnType<typeof createFrameScheduler> | undefined, lastNativeSeekAt = -Infinity;
  let layoutUsesPlayer = false;
  const slidePlayback = createSlidePlayback();
  let scrollLimit: ReturnType<typeof createVideoScrollLimit> | undefined;
  let frame = 0, frameGeneration = 0, disposed = false, enabled = true, layoutDirty = true, layoutError = '', mediaError = '', warning = '';
  let preview: number | null = null, playing = false, looping = false, playbackPreview = false, target = 0, rate = 0, previousDistance: number | null = null, previousNow = 0;
  let catchUpNow: number | undefined, catchUpAnchor = -1, catchUpMotion: CatchUpMotion | undefined, reverseFrameTime: number | undefined;
  let autoplayAttempted = false, playRequest = 0;
  let smoothingNow: number | null = null;
  let contentNow: number | null = null, viewportWidth = window.innerWidth, viewportHeight = window.innerHeight;
  let navigation: { id: string; speed: NavigationSpeed; freezeVideo: boolean; now: number; position: number } | undefined;
  let heldFrame: THREE.CanvasTexture | undefined, hashRequest: string | null = window.location.hash;
  let reversePresentation: ReturnType<typeof createReversePresentation>, reverseTexture: THREE.CanvasTexture | undefined;
  let reverseVideo: ReturnType<typeof createReverseVideoPlayer> | undefined, reverseVideoTexture: THREE.CanvasTexture | undefined;
  let preload: ReturnType<typeof createVideoPreload> | undefined, preloadedReverse: HTMLVideoElement | undefined, preloadFailed = false;
  const listeners = new Set<() => void>();
  const isReady = () => !disposed && active() && (!!config?.autoplay || preview !== null || !!layout) && !mediaError && !layoutError && !preload?.loading && !preloadFailed && mediaInitialized;
  const notify = () => listeners.forEach(fn => fn());
  const cancelFrame = () => { frameGeneration++; cancelAnimationFrame(frame); frame = 0; };
  const schedule = () => {
    if (disposed || frame || !active()) return;
    const request = ++frameGeneration;
    frame = requestAnimationFrame(now => {
      if (disposed || request !== frameGeneration) return;
      frame = 0; update(now);
    });
  };
  const resized = () => {
    const width = window.innerWidth, height = window.innerHeight;
    const heightOnly = width === viewportWidth && height !== viewportHeight;
    if (width !== viewportWidth) {
      viewportWidth = width; viewportHeight = height;
      clearLayout();
    }
    if (!heightOnly) layoutDirty = true;
    schedule();
  };
  const active = () => !!config?.enabled && enabled;
  const hashChanged = () => { hashRequest = window.location.hash; schedule(); };
  const scroll = (e: Event) => { if (active() && !isSceneEditorScroll(e) && !(e.target instanceof Element && e.target.hasAttribute('data-scene-video-window'))) schedule(); };
  const contentResponse = () => preview !== null || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 0 : config?.contentSmoothingMs ?? DEFAULT_CONTENT_SMOOTHING_MS;
  function releaseReverseVideo() {
    if (!reverseVideo) return;
    const time = reverseVideo.time;
    reverseVideo.dispose(); reverseVideo = undefined;
    if (video && Math.abs(video.currentTime - time) > .008) video.currentTime = time;
    if (mesh) { mesh.material.map = heldFrame ?? texture ?? null; mesh.material.needsUpdate = true; }
    reverseVideoTexture?.dispose(); reverseVideoTexture = undefined;
  }
  function updateReverseVideo(now: number, anchorTime: number) {
    if (!video || !config?.reverseVideo || !catchUpMotion) return;
    if (!reverseVideo) {
      if (video.readyState < 2 || !video.videoWidth || video.seeking) return;
      try {
        const reverse = preloadedReverse ?? document.createElement('video');
        preloadedReverse = undefined;
        reverse.crossOrigin = 'anonymous'; reverse.preload = 'auto'; reverse.muted = true; reverse.playsInline = true;
        reverseVideo = createReverseVideoPlayer(video, reverse, config.duration, 1 / (config.sourceFps ?? 30), () => {
          if (reverseVideoTexture) reverseVideoTexture.needsUpdate = true;
          wake(); notify(); schedule();
        });
        const reverseSrc = preload?.source(1) ?? resolveVideoURL(config.reverseVideo.src, source);
        if (reverse.getAttribute('src') !== reverseSrc) { reverse.src = reverseSrc; reverse.load(); }
        if (config.useWebGL === false) video.after(reverseVideo.image);
        else if (mesh) {
          reverseVideoTexture = new THREE.CanvasTexture(reverseVideo.image); reverseVideoTexture.colorSpace = THREE.SRGBColorSpace;
          mesh.material.map = reverseVideoTexture; mesh.material.needsUpdate = true;
        }
      } catch (reason) { mediaError = String(reason); return; }
    }
    let motion = catchUpMotion, anchor = 0;
    while (anchor + 1 < config.anchors.length && anchorTime >= config.anchors[anchor + 1].time) anchor++;
    let reset: number | undefined;
    if (anchor !== catchUpAnchor) {
      const backward = anchor < catchUpAnchor, forward = catchUpAnchor >= 0 && anchor > catchUpAnchor;
      if (config.resetOnAnchor) {
        if (backward) {
          reset = Math.min(reverseVideo.time, config.anchors[anchor + 1].time);
          catchUpMotion = motion = { ...motion, direction: -1, pendingDirection: 0, turnStartedAt: 0 };
        } else if (!forward || reverseVideo.time < config.anchors[anchor].time) reset = config.anchors[anchor].time;
      }
      catchUpAnchor = anchor;
    }
    const speed = (config.catchUpRate ?? 1) * (motion.pendingDirection ? Math.max(.1, 1 - Math.min(1, (now - motion.turnStartedAt) / 200)) : 1);
    if (motion.pendingDirection) reverseVideo.prepare(motion.pendingDirection);
    reverseVideo.drive(motion.direction, speed, config.start, config.end);
    if (reset !== undefined && Math.abs(reset - reverseVideo.time) > .008) reverseVideo.seek(reset);
    if (reverseVideo.error) mediaError = reverseVideo.error;
  }
  function releaseFrame() {
    if (!heldFrame) return;
    if (mesh) { mesh.material.map = reverseTexture ?? texture ?? null; mesh.material.needsUpdate = true; }
    heldFrame.dispose(); heldFrame = undefined; wake();
  }
  function releaseReversePresentation() {
    reversePresentation?.dispose(); reversePresentation = undefined;
    if (mesh && reverseTexture) { mesh.material.map = heldFrame ?? texture ?? null; mesh.material.needsUpdate = true; }
    reverseTexture?.dispose(); reverseTexture = undefined;
  }
  function requestReverseTime(time: number) {
    if (!video || !config) return;
    if (!reversePresentation) {
      reversePresentation = createReversePresentation(video, () => 1 / (config?.sourceFps ?? 30), time => {
        reverseFrameTime = time;
        if (reverseTexture) reverseTexture.needsUpdate = true;
        wake(); notify(); schedule();
      });
      if (reversePresentation) {
        if (config.useWebGL === false) video.after(reversePresentation.image);
        else if (mesh && texture) {
          reverseTexture = new THREE.CanvasTexture(reversePresentation.image); reverseTexture.colorSpace = texture.colorSpace;
          mesh.material.map = reverseTexture; mesh.material.needsUpdate = true;
        }
        updateFit(); wake();
      }
    }
    reversePresentation?.request(time);
    video.currentTime = time;
  }
  function holdFrame() {
    if (heldFrame || !video || !texture || !mesh || video.readyState < 2 || !video.videoWidth) return;
    // A pending seek can complete during travel. Snapshot the displayed image so
    // its decoder callback cannot reveal intermediate frames in freeze mode.
    const image = document.createElement('canvas'); image.width = video.videoWidth; image.height = video.videoHeight;
    try {
      const context = image.getContext('2d'); if (!context) return;
      context.drawImage(reverseVideo?.image ?? reversePresentation?.image ?? video, 0, 0);
      heldFrame = new THREE.CanvasTexture(image); heldFrame.colorSpace = texture.colorSpace;
      heldFrame.repeat.copy(texture.repeat); heldFrame.offset.copy(texture.offset);
      mesh.material.map = heldFrame; mesh.material.needsUpdate = true; wake();
    } catch { /* No decoded frame yet; still defer seeking until arrival. */ }
  }
  function cancelNavigation() { if (!navigation) return; navigation = undefined; previousDistance = null; schedule(); }
  function beginNavigation(anchor: SceneVideo['anchors'][number]) {
    if (!isReady() || !config || !layout || layout.anchorPosition(anchor.id) === null) return false;
    stop(); preview = null; scrollLimit?.dispose(); scrollLimit = undefined;
    if (anchor.navigation?.freezeVideo) holdFrame(); else releaseFrame();
    navigation = { id: anchor.id, ...anchor.navigation, freezeVideo: anchor.navigation?.freezeVideo ?? false, speed: anchor.navigation?.speed ?? config.navigationSpeed ?? DEFAULT_NAVIGATION_SPEED, now: performance.now(), position: layout.scrollDriver.read() };
    previousDistance = null; smoothingNow = null; contentNow = null;
    return true;
  }
  function navigate(event: MouseEvent) {
    if (!active() || !config) return;
    const anchor = findNavigationAnchor(event, config.anchors);
    if (!anchor?.navigation || !beginNavigation(anchor)) return;
    event.preventDefault();
    const hash = `#${encodeURIComponent(anchorHash(anchor))}`;
    try { if (window.location.hash !== hash) window.history.pushState(null, '', hash); } catch { /* Navigation remains available without URL history. */ }
    schedule();
  }
  function interruptNavigation(event: Event) {
    if (!navigation || isSceneEditorScroll(event)) return;
    if (event instanceof KeyboardEvent) {
      if (!['Escape', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' '].includes(event.key)) return;
      if (event.target instanceof Element && event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    }
    cancelNavigation();
  }
  function clearLayout() { preload?.setRoot(null); releaseReverseVideo(); navigation = undefined; catchUpMotion = undefined; reverseFrameTime = undefined; releaseReversePresentation(); releaseFrame(); contentNow = null; slidePlayback.reset(); scrollLimit?.dispose(); scrollLimit = undefined; layout?.dispose(); layout = undefined; playerLayout?.dispose(); playerLayout = undefined; }
  function seek(now = performance.now()) {
    if (!video || video.readyState < 1 || video.seeking || playing || navigation?.freezeVideo || (config?.catchUp && !config.autoplay && preview === null && !navigation)) return;
    const clamped = Math.max(0, Math.min(Number.isFinite(video.duration) ? video.duration : target, target)), nativeForward = config?.useWebGL === false && clamped > video.currentTime;
    if (nativeForward && now - lastNativeSeekAt < 1000 / (playbackScheduler?.currentLimit() ?? config?.sourceFps ?? 24) && Math.abs(video.currentTime - clamped) > .008) return;
    if (Math.abs(video.currentTime - clamped) > .008) {
      if (nativeForward) lastNativeSeekAt = now;
      video.currentTime = clamped;
    }
    if (!video.seeking) releaseFrame();
  }
  function stop() { reverseVideo?.pause(); playRequest++; cancelFrame(); playing = false; looping = false; catchUpNow = undefined; playbackScheduler?.stop(); if (video) { video.loop = false; video.playbackRate = 1; } video?.pause(); }
  async function play(loop = config?.loop ?? false, preserveLayout = false) {
    if (!video || !config || !active() || disposed || preload?.loading || preloadFailed) return;
    releaseReverseVideo();
    const media = video, request = ++playRequest;
    cancelNavigation(); releaseReversePresentation(); releaseFrame(); playbackScheduler?.reset();
    if (media.currentTime >= config.end || media.currentTime < config.start) media.currentTime = config.start;
    scrollLimit?.dispose(); scrollLimit = undefined; preview = preserveLayout ? null : media.currentTime;
    playing = true; looping = loop; playbackPreview = !preserveLayout; media.loop = loop; mediaError = '';
    try { await media.play(); if (request === playRequest && video === media && !disposed && active()) schedule(); }
    catch {
      if (request !== playRequest || video !== media || disposed) return;
      playing = false; looping = false; media.loop = false;
      mediaError = 'Браузер не разрешил воспроизведение. Нажмите Play ещё раз.'; notify();
    }
  }
  function seekReverse(now: number, destination: number, speed: number) {
    if (!video || !config) return;
    catchUpNow ??= now;
    // Native playback presents sourceFps * playbackRate frames per second.
    // Use the same cadence in reverse, respecting an explicit render limit.
    const sourceRate = (config.sourceFps ?? 30) * speed;
    const fps = (config.renderFpsMode ?? 'video') === 'video' ? sourceRate
      : Math.min(sourceRate, playbackScheduler?.currentLimit() ?? sourceRate);
    const interval = 1000 / fps;
    const steps = Math.floor((now - catchUpNow) / interval + 1e-6);
    if (steps > 0) {
      // Keep the fractional interval across RAFs and include decoding time.
      // At 24 FPS on a 60 Hz screen, resetting to now would cap us at 20 FPS.
      const elapsed = steps * interval;
      const next = Math.max(destination, video.currentTime - elapsed / 1000 * speed);
      if (next < video.currentTime - .008) {
        catchUpNow += elapsed; requestReverseTime(next);
      }
    }
    if (!video.seeking) schedule();
  }
  function updateCatchUp(now: number, destination: number, anchorTime = destination, motion?: CatchUpMotion) {
    if (!video || !config) return;
    // Invalidate a pending play before waiting for decoding, so its late
    // rejection cannot become the error of the new reverse playback intent.
    if (playing && destination <= video.currentTime + .02) stop();
    // A new currentTime assignment aborts an unfinished seek. Let the decoder
    // finish and wake us through seeked; the scroll target can still change.
    if (video.readyState < 1 || video.seeking || reversePresentation?.ready === false) return;
    const speed = config.catchUpRate ?? 1, turning = !!motion?.pendingDirection;
    const brakingRate = (remaining: number) => speed * (turning ? Math.max(.1, Math.min(1, remaining / Math.max(.001, speed * .2))) : 1);
    let anchor = 0;
    while (anchor + 1 < config.anchors.length && anchorTime >= config.anchors[anchor + 1].time) anchor++;
    if (anchor !== catchUpAnchor) {
      const backward = anchor < catchUpAnchor;
      const reverse = config.reverseCatchUp && (backward || motion?.direction === -1);
      const forward = catchUpAnchor >= 0 && anchor > catchUpAnchor;
      const reverseBoundary = backward && config.reverseCatchUp ? config.anchors[anchor + 1]?.time : undefined;
      catchUpAnchor = anchor;
      if (config.resetOnAnchor && !turning && reverseBoundary !== undefined) {
        const resetTime = Math.min(video.currentTime, reverseBoundary);
        if (video.currentTime - resetTime > .008) {
          stop(); requestReverseTime(resetTime); reverseFrameTime = resetTime;
          destination = Math.min(destination, resetTime);
          if (video.seeking) return;
        }
      } else if (config.resetOnAnchor && !reverse && !turning && (!forward || video.currentTime < config.anchors[anchor].time)) {
        stop(); video.currentTime = config.anchors[anchor].time;
        if (video.seeking) return;
      }
    }
    const current = video.currentTime, tolerance = .02;
    if (destination > current + tolerance) {
      const playbackRate = brakingRate(destination - current);
      if (!playing) { video.playbackRate = playbackRate; void play(false, true); }
      else if (video.playbackRate !== playbackRate) video.playbackRate = playbackRate;
      catchUpNow = undefined;
    } else {
      if (playing) stop();
      if (destination < current - tolerance) {
        seekReverse(now, destination, brakingRate(current - destination));
      } else catchUpNow = undefined;
    }
  }
  function updateDirectionalCatchUp(now: number, anchorTime: number) {
    if (!video || !config || !catchUpMotion) return;
    if (config.reverseVideo?.enabled) { updateReverseVideo(now, anchorTime); return; }
    if (!catchUpMotion.direction) catchUpNow = undefined;
    if (playing && catchUpMotion.direction <= 0) stop();
    if (video.readyState < 1 || video.seeking || reversePresentation?.ready === false) return;
    let motion = catchUpMotion;
    const speed = config.catchUpRate ?? 1, turning = !!motion.pendingDirection;
    const playbackRate = speed * (turning ? Math.max(.1, 1 - Math.min(1, (now - motion.turnStartedAt) / 200)) : 1);
    let anchor = 0;
    while (anchor + 1 < config.anchors.length && anchorTime >= config.anchors[anchor + 1].time) anchor++;
    if (anchor !== catchUpAnchor) {
      const backward = anchor < catchUpAnchor, forward = catchUpAnchor >= 0 && anchor > catchUpAnchor;
      const reverseBoundary = backward ? config.anchors[anchor + 1]?.time : undefined;
      catchUpAnchor = anchor;
      if (config.resetOnAnchor && reverseBoundary !== undefined) {
        const resetTime = Math.min(video.currentTime, reverseBoundary);
        if (video.currentTime - resetTime > .008) {
          stop(); requestReverseTime(resetTime); reverseFrameTime = resetTime;
          if (video.seeking) return;
        }
        motion = { ...motion, direction: -1, pendingDirection: 0, turnStartedAt: 0 }; catchUpMotion = motion;
      } else if (config.resetOnAnchor && !backward && (!forward || video.currentTime < config.anchors[anchor].time)) {
        stop(); video.currentTime = config.anchors[anchor].time;
        if (video.seeking) return;
      }
    }
    if (!motion.direction) { if (playing) stop(); catchUpNow = undefined; return; }
    if (motion.direction > 0) {
      if (video.currentTime >= config.end - .008) {
        if (playing) stop();
        if (video.currentTime !== config.end) video.currentTime = config.end;
        return;
      }
      if (!playing) { video.playbackRate = playbackRate; void play(false, true); }
      else if (video.playbackRate !== playbackRate) video.playbackRate = playbackRate;
      catchUpNow = undefined;
      return;
    }
    if (playing) stop();
    const current = video.currentTime;
    if (current <= config.start + .008) {
      if (current !== config.start) requestReverseTime(config.start);
      catchUpNow = undefined; reverseFrameTime = config.start;
      return;
    }
    seekReverse(now, config.start, playbackRate);
  }
  function rejectFutureReverseFrame() {
    if (!video || catchUpMotion?.direction !== -1 || reverseFrameTime === undefined || video.currentTime <= reverseFrameTime + .02) return false;
    if (playing) stop();
    catchUpNow = undefined;
    requestReverseTime(reverseFrameTime);
    return true;
  }
  function update(now: number) {
    if (disposed || !active() || !config || !video) return;
    if (rejectFutureReverseFrame()) return;
    if (video.readyState >= 2) mediaInitialized = true;
    const snapToScroll = layoutDirty || previousDistance === null;
    let catchingUp = false, loopRestarted = false;
    const playerPresentation = !!config.autoplay || (!!canvas && preview !== null);
    if (layoutUsesPlayer !== playerPresentation) layoutDirty = true;
    if (layoutDirty) {
      layoutDirty = false;
      layoutUsesPlayer = playerPresentation;
      try {
        if ((layoutUsesPlayer && layout) || (!layoutUsesPlayer && playerLayout)) clearLayout();
        if (layout && (!layout.valid || layout.blocks.some(block => !block.isConnected))) { clearLayout(); }
        if (playerLayout && !playerLayout.valid) clearLayout();
        if (layoutUsesPlayer) {
          if (!playerLayout && canvas) playerLayout = controlVideoOverlayLayout(config, resized, canvas);
        } else if (!layout && (preview === null || config.anchors.some(anchor => anchor.selector))) layout = controlVideoLayout(config, resized, canvas, config.useWebGL === false ? video : undefined, viewportHeight);
        warning = (playerLayout ?? layout)?.refresh() ?? ''; layoutError = ''; scrollLimit?.reset();
      } catch (error) { clearLayout(); layoutError = error instanceof Error ? error.message : String(error); }
    }
    preload?.setRoot(layout?.scrollport ?? null);
    if (preload?.loading || preloadFailed) return;
    if (isReady()) pageInitialized = true;
    if (config.autoplay && preview === null && !playing && !autoplayAttempted && video.readyState >= 1 && !mediaError) {
      autoplayAttempted = true;
      void play(config.loop ?? false, true);
    }
    if (hashRequest !== null && isReady()) {
      const hash = hashRequest; hashRequest = null;
      const anchor = findHashAnchor(hash, config.anchors);
      if (anchor) beginNavigation(anchor);
    }
    const navigating = !!navigation;
    if (navigation && layout) {
      const destination = layout.anchorPosition(navigation.id), driver = layout.scrollDriver;
      if (destination === null || (!snapToScroll && Math.abs(driver.read() - navigation.position) > 2)) cancelNavigation();
      else {
        const speed = navigation.speed;
        const next = speed === 'instant' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? destination : stepAnchorScroll(driver.read(), destination, speed, now - navigation.now);
        driver.write(next); navigation.position = driver.read(); navigation.now = now;
        if (Math.abs(navigation.position - destination) < 1) { driver.write(destination); navigation = undefined; }
      }
    }
    if (!config.autoplay && !navigating && !playing && config.limitScrollToVideo && layout && preview === null && !mediaError && !layoutError && video.readyState >= 1) {
      scrollLimit ??= createVideoScrollLimit(layout.scrollDriver, schedule, config.maxScrollVideoRate ?? 1, config.accumulateScroll ?? true, config.scrollTailFactor ?? 0);
    } else if (scrollLimit) { scrollLimit.dispose(); scrollLimit = undefined; }
    const limiting = scrollLimit?.tick(now) ?? false;
    const catchUpActive = !!config.catchUp && !config.autoplay && preview === null && !navigating;
    if (!catchUpActive) { releaseReverseVideo(); releaseReversePresentation(); }
    let anchorTime = target;
    if (!catchUpActive || !config.reverseCatchUp) { catchUpMotion = undefined; reverseFrameTime = undefined; }
    if (preview !== null) { target = preview; rate = 0; }
    else if (layout && !config.autoplay) {
      const distance = layout.distance();
      const sample = config.useScrollSpeed && previousDistance !== null ? advanceFromScroll(config, previousDistance, distance, now - previousNow) : { time: timeAtDistance(config, distance), rate: 0 };
      anchorTime = sample.time;
      if (catchUpActive && config.reverseCatchUp) {
        const driver = layout.scrollDriver, position = driver.read(), wasReverse = catchUpMotion?.direction === -1;
        const canTurn = reverseVideo ? reverseVideo.moving : catchUpMotion?.direction === 1 ? playing : wasReverse && !playing && (video.seeking || catchUpNow !== undefined);
        const max = driver.max(), route = driver.route();
        // Timing endpoints belong to this video, which can occupy only part of
        // the page or a nested scrollport. Physical edges may be reached sooner.
        const start = Math.max(0, route[0].scroll);
        const end = max > 0 ? Math.min(max, route.at(-1)!.scroll) : route.at(-1)!.scroll;
        const scrollBoundary = position <= start + .5 ? -1 : position >= end - .5 ? 1 : 0;
        catchUpMotion = advanceCatchUpMotion(catchUpMotion, position, now, canTurn, scrollBoundary);
        if (catchUpMotion.direction === -1 && !config.reverseVideo?.enabled) {
          if (!wasReverse || reverseFrameTime === undefined) reverseFrameTime = video.currentTime;
          else if (!video.seeking) reverseFrameTime = Math.min(reverseFrameTime, video.currentTime);
        } else reverseFrameTime = undefined;
      }
      target = navigating || snapToScroll || config.limitScrollToVideo ? sample.time : smoothVideoTime(target, sample.time, smoothingNow === null ? 0 : now - smoothingNow, config.smoothingMs ?? 0);
      catchingUp = target !== sample.time;
      rate = sample.rate; previousDistance = distance; previousNow = now;
    }
    if (catchUpActive) {
      if (config.reverseCatchUp) { if (catchUpMotion) updateDirectionalCatchUp(now, anchorTime); }
      else updateCatchUp(now, target);
    }
    else if (playing) {
      // Native looping can wrap before a RAF observes the source's last frame.
      loopRestarted = looping && video.currentTime < target;
      if (video.currentTime >= config.end) {
        if (looping) { video.currentTime = config.start; loopRestarted = true; }
        else { stop(); preview = playbackPreview || config.autoplay ? config.end : null; target = config.end; }
      } else if (looping && video.currentTime < config.start) video.currentTime = config.start;
      if (playing) { target = video.currentTime; preview = playbackPreview ? target : null; }
    }
    const timedPresentation = !!config.autoplay || preview !== null;
    layout?.updateBackdrop(timedPresentation);
    // Content follows the scroll presentation (or an explicit manual preview).
    // Decoder callbacks must never write stale positions back into it. Independent
    // text can keep moving while the video target holds at an interval boundary.
    const elapsed = contentNow === null ? 0 : now - contentNow;
    const response = navigating || snapToScroll || loopRestarted ? 0 : contentResponse();
    const contentMoving = playerLayout ? playerLayout.syncContent(target, elapsed, response)
      : layout?.syncContent(target, elapsed, response, timedPresentation) ?? false;
    slidePlayback.prepare(playerLayout?.autoplayBlocks ?? []);
    slidePlayback.sync(playerLayout ? playerLayout.autoplaySlide() : layout?.autoplaySlide(), !!playerLayout);
    contentNow = contentMoving ? now : null;
    seek(now); updateFit();
    if (playing) { playbackScheduler?.schedule(); if (config.useWebGL !== false) wake(); }
    notify();
    // Clear speed after a quiet frame; never keep a permanent render loop for a still video.
    smoothingNow = catchingUp ? now : null;
    // Reaching a media endpoint may stop the playback scheduler while a turn
    // is still braking. Keep updating until the new direction can take over.
    if (navigating || catchingUp || contentMoving || limiting || rate !== 0 || (catchUpActive && catchUpMotion?.pendingDirection)) schedule();
  }
  function updateFit() {
    if (reverseVideo) {
      reverseVideo.image.style.objectFit = config?.fit ?? 'cover';
      if (config?.useWebGL === false && video && reverseVideo.image.parentNode !== video.parentNode) video.after(reverseVideo.image);
    }
    if (config?.useWebGL === false && video) {
      video.style.objectFit = config.fit;
      if (reversePresentation) {
        reversePresentation.image.style.objectFit = config.fit;
        if (reversePresentation.image.parentNode !== video.parentNode) video.after(reversePresentation.image);
      }
      return;
    }
    if (!texture || !video || !canvas || !config) return;
    const displayAspect = (canvas.clientWidth || canvas.width || 1) / (canvas.clientHeight || canvas.height || 1);
    const videoAspect = (video.videoWidth || 1) / (video.videoHeight || 1), ratio = displayAspect / videoAspect;
    if (config.fit === 'cover') { mesh!.scale.set(1, 1, 1); texture.repeat.set(Math.min(1, ratio), Math.min(1, 1 / ratio)); }
    else { mesh!.scale.set(Math.min(1, 1 / ratio), Math.min(1, ratio), 1); texture.repeat.set(1, 1); }
    texture.offset.set((1 - texture.repeat.x) / 2, (1 - texture.repeat.y) / 2);
    if (heldFrame) { heldFrame.repeat.copy(texture.repeat); heldFrame.offset.copy(texture.offset); }
    if (reverseTexture) { reverseTexture.repeat.copy(texture.repeat); reverseTexture.offset.copy(texture.offset); }
    if (reverseVideoTexture) { reverseVideoTexture.repeat.copy(texture.repeat); reverseVideoTexture.offset.copy(texture.offset); }
  }
  const ready = (event: Event) => {
    if (disposed || !active() || event.currentTarget !== video) return;
    mediaError = ''; if (video && config && Math.abs(video.duration - config.duration) > .1) mediaError = 'Длительность файла изменилась. Загрузите видео заново, чтобы обновить диапазон.'; schedule();
  };
  const decoded = (event: Event) => {
    if (disposed || !active() || event.currentTarget !== video) return;
    if (rejectFutureReverseFrame()) return;
    if (video && video.readyState >= 2) mediaInitialized = true;
    if (reversePresentation) {
      reversePresentation.decoded();
      if (!reversePresentation.ready) return;
    }
    if (catchUpMotion?.direction === -1) {
      reverseFrameTime = Math.min(reverseFrameTime ?? video.currentTime, video.currentTime);
    }
    if (isReady()) pageInitialized = true;
    if (texture) texture.needsUpdate = true; seek(); wake(); notify();
    // Render the decoded frame before requesting the next frame in the current direction.
    if (hashRequest !== null || (config?.catchUp && !config.autoplay && preview === null)) schedule();
  };
  const failed = (event: Event) => {
    if (disposed || !active() || event.currentTarget !== video) return;
    mediaError = 'Не удалось загрузить видео. Проверьте файл, формат и CORS для внешней ссылки.'; notify();
  };
  function disposeMedia() {
    preload?.dispose(); preload = undefined; preloadFailed = false;
    if (preloadedReverse) { preloadedReverse.removeAttribute('src'); preloadedReverse.load(); preloadedReverse = undefined; }
    releaseReverseVideo();
    autoplayAttempted = false;
    mediaInitialized = false; pageInitialized = false;
    navigation = undefined; releaseReversePresentation(); releaseFrame();
    playbackScheduler?.dispose(); playbackScheduler = undefined;
    if (video) { stop(); video.removeEventListener('loadeddata', decoded); video.removeEventListener('loadedmetadata', ready); video.removeEventListener('seeked', decoded); video.removeEventListener('error', failed); video.removeAttribute('src'); video.load(); video.remove(); }
    texture?.dispose(); mesh?.geometry.dispose(); mesh?.material.dispose(); mesh?.removeFromParent(); mesh = undefined; texture = undefined; video = undefined;
  }
  function load() {
    disposeMedia(); mediaError = ''; if (!config) return;
    try {
      const src = resolveVideoURL(config.src, source);
      video = document.createElement('video'); video.crossOrigin = 'anonymous'; video.preload = 'auto'; video.muted = true; video.playsInline = true;
      lastNativeSeekAt = -Infinity;
      playbackScheduler = createFrameScheduler(video, () => ({ mode: config?.renderFpsMode ?? 'video', sourceFps: config?.sourceFps, customFps: config?.customFps }), update);
      video.addEventListener('loadedmetadata', ready); video.addEventListener('loadeddata', decoded); video.addEventListener('seeked', decoded); video.addEventListener('error', failed);
      if (config.useWebGL === false && canvas?.parentElement) {
        video.setAttribute('aria-hidden', 'true'); video.dataset.sceneNativeVideo = 'true';
        Object.assign(video.style, { position: 'absolute', top: '0px', left: '0px', display: 'block', width: '100%', height: '100%', pointerEvents: 'none', objectFit: config.fit });
        canvas.parentElement.appendChild(video);
      } else {
        texture = new THREE.VideoTexture(video); texture.colorSpace = THREE.SRGBColorSpace;
        const material = new THREE.MeshBasicMaterial({ map: texture, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
        // Screen-aligned plane: the scene's camera position and animations cannot move the video.
        material.onBeforeCompile = shader => { shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', 'gl_Position = vec4(position.xy * vec2(modelMatrix[0][0], modelMatrix[1][1]), 0.0, 1.0);'); };
        material.customProgramCacheKey = () => 'scene-video-screen-plane-v1';
        mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material); mesh.frustumCulled = false; mesh.renderOrder = 100000; mesh.visible = false; scene.add(mesh);
      }
      if (config.waitForVideoLoad && active()) {
        const gate = createVideoPreload(); preload = gate;
        const media = [video], sources = [src];
        if (config.reverseVideo?.enabled) {
          preloadedReverse = document.createElement('video');
          preloadedReverse.muted = true; preloadedReverse.playsInline = true; preloadedReverse.preload = 'auto';
          media.push(preloadedReverse); sources.push(resolveVideoURL(config.reverseVideo.src, source));
        }
        void gate.load(media, sources).then(() => {
          if (disposed || preload !== gate) return;
          previousDistance = null; catchUpMotion = undefined; catchUpNow = undefined;
          schedule(); wake(); notify();
        }).catch(error => {
          if (disposed || preload !== gate) return;
          preloadFailed = true; mediaError = error instanceof Error ? error.message : String(error); notify(); wake();
        });
      } else { video.src = src; video.load(); }
    } catch (error) { preload?.dispose(); preload = undefined; preloadFailed = !!config?.waitForVideoLoad; mediaError = String(error); }
  }
  let canvasObserver: ResizeObserver | undefined, mutation: MutationObserver | undefined, connected = false;
  function disconnect() {
    navigation = undefined; releaseFrame(); playbackScheduler?.stop();
    connected = false; canvasObserver?.disconnect(); mutation?.disconnect();
    window.removeEventListener('scroll', scroll, true); window.removeEventListener('resize', resized);
    window.removeEventListener('click', navigate); window.removeEventListener('hashchange', hashChanged); window.removeEventListener('popstate', hashChanged);
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.removeEventListener(event, interruptNavigation);
    cancelFrame(); smoothingNow = null; contentNow = null;
  }
  function connect() {
    disconnect(); if (!active()) return; connected = true;
    window.addEventListener('scroll', scroll, true); if (!sceneResizeDisabled()) window.addEventListener('resize', resized);
    window.addEventListener('click', navigate); window.addEventListener('hashchange', hashChanged); window.addEventListener('popstate', hashChanged);
    for (const event of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(event, interruptNavigation, { passive: true });
    if (canvas) { canvasObserver = createSceneWidthResizeObserver(resized); canvasObserver?.observe(canvas); }
    if (typeof MutationObserver !== 'undefined') {
      mutation = new MutationObserver(records => {
        if (records.some(r => !(r.target instanceof Element && r.target.closest('.scene-editor,[data-editor-tools],[data-scene-video-backdrop]')) && [...r.addedNodes, ...r.removedNodes].some(n => n instanceof Element && !n.matches('.scene-editor,[data-editor-tools],[data-scene-video-backdrop]')))) resized();
      });
      mutation.observe(document.body, { childList: true, subtree: true });
    }
  }
  return {
    active,
    get: () => config ? structuredClone(config) : null,
    status: (): VideoStatus => ({ ready: !disposed && (!config || isReady()), pageReady: !disposed && (!config || (active() && pageInitialized && !mediaError)), time: reverseVideo?.time ?? video?.currentTime ?? 0, target, rate, preview: preview !== null, playing: reverseVideo?.moving ?? playing, error: mediaError || layoutError, warning, native: config?.useWebGL === false, renderFps: playbackScheduler?.actualFps(performance.now()), renderFpsLimit: playbackScheduler?.currentLimit() }),
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; },
    bind(next: HTMLCanvasElement) { if (canvas !== next) { clearLayout(); } canvas = next; if (active()) { connect(); resized(); } },
    source(next: SceneSource) { if (source?.componentId === next.componentId && source.version === next.version) return; source = next; if (config?.src.startsWith('./media/') || config?.reverseVideo?.src.startsWith('./media/')) load(); },
    set(next: SceneVideo | null) {
      const checked = next ? parseVideo(next) : null;
      const withoutPlaybackMetadata = (value: SceneVideo) => JSON.stringify(value, (key, item) => ['name', 'navigationSpeed', 'renderFpsMode', 'customFps', 'sourceFps', 'sourceFrameRateType'].includes(key) ? undefined : item);
      if (config && checked && withoutPlaybackMetadata(config) === withoutPlaybackMetadata(checked)) { config = checked; return; }
      const reload = checked?.src !== config?.src || checked?.duration !== config?.duration || checked?.useWebGL !== config?.useWebGL || checked?.waitForVideoLoad !== config?.waitForVideoLoad
        || !!checked?.waitForVideoLoad && (checked.enabled !== config?.enabled || JSON.stringify(checked.reverseVideo) !== JSON.stringify(config?.reverseVideo));
      stop(); autoplayAttempted = false; smoothingNow = null; config = checked; preview = null; previousDistance = null; rate = 0; target = checked?.start ?? 0; catchUpAnchor = -1;
      clearLayout(); layoutDirty = true; layoutError = ''; warning = '';
      if (reload) load();
      if (!checked) disposeMedia();
      if (active() !== connected) connect();
      schedule(); wake(); notify();
    },
    enable(value: boolean) {
      if (enabled === value) return; enabled = value;
      if (!enabled) { stop(); clearLayout(); disconnect(); if (preload) disposeMedia(); } else { autoplayAttempted = false; if (!video) load(); connect(); resized(); }
      notify();
    },
    preview(time: number | null) { cancelNavigation(); scrollLimit?.dispose(); scrollLimit = undefined; stop(); autoplayAttempted = false; smoothingNow = null; catchUpAnchor = -1; preview = time === null || !config ? null : Math.max(config.start, Math.min(config.end, time)); previousDistance = null; schedule(); },
    play,
    apply(): (() => void) | undefined {
      if (!active() || !mesh) return;
      updateFit(); const saved = scene.children.map(child => [child, child.visible] as const), background = scene.background;
      scene.children.forEach(child => { child.visible = child === mesh; }); scene.background = new THREE.Color(0x000000);
      return () => { saved.forEach(([child, visible]) => { child.visible = visible; }); scene.background = background; };
    },
    dispose() { disposed = true; disconnect(); clearLayout(); disposeMedia(); listeners.clear(); },
  };
}
