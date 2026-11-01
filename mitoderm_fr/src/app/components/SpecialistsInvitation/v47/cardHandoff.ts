import type { Mesh } from "three";

/** Remove the mesh from both render and shadow passes when the DOM form takes over. */
export function updateCardHandoff(card: Mesh, opened: boolean, progress: number) {
  // Diagnostic: retain the 3D paper after movement while the DOM form is hidden.
  card.visible = opened && progress >= 0; // Normal handoff: opened && progress < 1
}
