import type { PerspectiveCamera } from "three";
type Viewport = { left: number; top: number; width: number; height: number };

/** Expand the canvas to the section edges without moving or resizing the artwork. */
export function frameStageCamera(camera: PerspectiveCamera, viewport: Viewport, stage: Viewport) {
  camera.setViewOffset(
    stage.width, stage.height,
    viewport.left - stage.left, viewport.top - stage.top,
    viewport.width, viewport.height,
  );
}

/** Preserve v50 artwork framing independently of the full-height form layout. */
export function restoreArtworkFrame(viewport: Viewport, stage: Viewport, headerHeight: number, hintHeight: number, mobile: boolean, zoom = 1): Viewport {
  const topPadding = (mobile ? 44 : 64) * zoom;
  const bottomPadding = (mobile ? 30 : 40) * zoom;
  return {
    left: stage.left, top: viewport.top + topPadding + headerHeight,
    width: stage.width,
    height: Math.max(1, viewport.height - topPadding - bottomPadding - headerHeight - hintHeight),
  };
}
