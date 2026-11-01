import { MeshPhysicalMaterial, type Texture } from "three";

export const LOGO_FONT = '600 140px "SpecialistsInvitation-v50-Rubik"';

export function paintGoldLogo(ctx: CanvasRenderingContext2D) {
  ctx.clearRect(0, 0, 1024, 160);
  const gold = ctx.createLinearGradient(0, 10, 180, 150);
  gold.addColorStop(0, "#e0cda4");
  gold.addColorStop(0.30, "#d5bb83");
  gold.addColorStop(0.47, "#efdfba");
  gold.addColorStop(0.60, "#c7aa72");
  gold.addColorStop(1, "#dfc99a");
  ctx.fillStyle = gold;
  ctx.font = LOGO_FONT;
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("MITODERM", 512, 130, 1000);
}

export function createGoldLogoMaterial(texture: Texture) {
  return new MeshPhysicalMaterial({
    map: texture, transparent: true, depthWrite: false,
    color: 0xfff3db, metalness: 0.85, roughness: 0.22,
    clearcoat: 0.25, clearcoatRoughness: 0.2,
    emissive: 0xd6bf90, emissiveMap: texture, emissiveIntensity: 0.12,
  });
}
