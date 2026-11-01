import type { Mesh } from "three";

/** Remove the mesh from both render and shadow passes when the DOM form takes over. */
export function updateCardHandoff(card: Mesh, opened: boolean, progress: number, formVisible: boolean) {
  card.visible = opened && !(progress >= 1 && formVisible);
}
