import type { Object3D } from "three";

/** Small, damped rotation of the closed envelope; leaves camera and particles alone. */
export function createPointerTilt(element: HTMLElement, envelope: Object3D, preference: { readonly matches: boolean }) {
  let targetX = 0, targetY = 0, disposed = false;
  const reset = () => { targetX = 0; targetY = 0; };
  const move = (event: PointerEvent) => {
    if (preference.matches || event.pointerType !== "mouse" ||
        (event.target instanceof Element && event.target.closest(".mito-light-controls, .scene-editor, [data-scene-manipulation]"))) {
      reset(); return;
    }
    const bounds = element.getBoundingClientRect();
    if (!bounds.width || !bounds.height) { reset(); return; }
    const clamp = (n: number) => Math.max(-1, Math.min(1, n));
    targetX = clamp((event.clientY - bounds.top) / bounds.height * 2 - 1) * 0.09;
    targetY = clamp((event.clientX - bounds.left) / bounds.width * 2 - 1) * 0.14;
  };
  element.addEventListener("pointermove", move);
  element.addEventListener("pointerleave", reset);
  element.addEventListener("pointercancel", reset);
  window.addEventListener("blur", reset);
  return {
    update(deltaSeconds: number, enabled: boolean) {
      if (disposed) return;
      if (!enabled) reset();
      if (preference.matches) {
        reset(); envelope.rotation.x = 0; envelope.rotation.y = 0; return;
      }
      const blend = 1 - Math.exp(-9 * Math.max(0, deltaSeconds));
      envelope.rotation.x += (targetX - envelope.rotation.x) * blend;
      envelope.rotation.y += (targetY - envelope.rotation.y) * blend;
    },
    dispose() {
      disposed = true; reset();
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerleave", reset);
      element.removeEventListener("pointercancel", reset);
      window.removeEventListener("blur", reset);
      envelope.rotation.x = 0; envelope.rotation.y = 0;
    },
  };
}
