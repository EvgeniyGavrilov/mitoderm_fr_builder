import type { Mesh } from "three";

/** Diagnostic overlay: retain the stopped mesh beneath the half-transparent DOM form. */
export function updateCardHandoff(card: Mesh, opened: boolean, progress: number, formVisible: boolean) {
  card.visible = opened && progress >= 0;
  void formVisible;
}
