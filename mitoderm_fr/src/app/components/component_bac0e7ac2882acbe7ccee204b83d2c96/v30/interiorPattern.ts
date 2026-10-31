import { DataTexture, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, SRGBColorSpace, type BufferGeometry } from "three";

export const INTERIOR_GRID_SPACING = 0.28;

/** Periodic diamond grid; this texture factory can later be replaced by an image. */
export function createInteriorGridTexture() {
  const size = 128, pixels = new Uint8Array(size * size * 4);
  const distance = (n: number) => { const t = ((n % size) + size) % size; return Math.min(t, size - t); };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const d = Math.min(distance(x - y), distance(x + y + 1));
    const line = Math.max(0, 1 - d / 2);
    const i = (y * size + x) * 4;
    pixels[i] = 9 + Math.round(86 * line);
    pixels[i + 1] = 9 + Math.round(69 * line);
    pixels[i + 2] = 11 + Math.round(34 * line);
    pixels[i + 3] = 255;
  }
  const texture = new DataTexture(pixels, size, size, RGBAFormat);
  texture.name = "interior-diamond-grid";
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.generateMipmaps = true;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.needsUpdate = true;
  return texture;
}

/** Same physical scale and phase on both sides of the fully opened fold. */
export function applyInteriorPatternUV(geometry: BufferGeometry, flap: boolean) {
  const positions = geometry.getAttribute("position"), uv = geometry.getAttribute("uv");
  for (let i = 0; i < positions.count; i++) {
    uv.setXY(i, positions.getX(i) / INTERIOR_GRID_SPACING,
      (flap ? -positions.getY(i) : positions.getY(i) - 1.4) / INTERIOR_GRID_SPACING);
  }
  uv.needsUpdate = true;
}
