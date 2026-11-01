import { MeshPhysicalMaterial, type Texture } from "three";

export const LOGO_FONT = '600 140px "Rubik"';

export function paintGoldLogo(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, 1024, 160);
  const gold = ctx.createLinearGradient(0, 10, 180, 150);
  gold.addColorStop(0, "#d8bd80");
  gold.addColorStop(0.30, "#c49b42");
  gold.addColorStop(0.47, "#ead298");
  gold.addColorStop(0.60, "#b8892f");
  gold.addColorStop(1, "#d3b574");
  ctx.fillStyle = gold;
  ctx.font = LOGO_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("MITODERM", 512, 130, 1000);
}

export function createGoldLogoMaterial(texture: Texture) {
  return new MeshPhysicalMaterial({
    map: texture, transparent: true, depthWrite: false,
    metalness: 0.78, roughness: 0.19,
    clearcoat: 1, clearcoatRoughness: 0.12,
    emissive: 0xc9a24b, emissiveMap: texture, emissiveIntensity: 0.18,
  });
}
