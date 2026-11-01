import { expect, it, vi } from "vitest";
import { Texture } from "three";
import { createGoldLogoMaterial, paintGoldLogo } from "./goldLogo";

it("paints the wordmark with Rubik and a gold highlight without an opaque background", () => {
  const fillText = vi.fn(), clearRect = vi.fn();
  const gradient = { addColorStop: vi.fn() };
  const ctx = { clearRect, fillText, createLinearGradient: () => gradient, font: "", fillStyle: "", textAlign: "", textBaseline: "" };
  paintGoldLogo(ctx as unknown as CanvasRenderingContext2D);
  expect(ctx.font).toContain('"SpecialistsInvitation-v49-Rubik"');
  expect(clearRect).toHaveBeenCalledWith(0, 0, 1024, 160);
  expect(fillText).toHaveBeenCalledWith("MITODERM", 512, 130, 1000);
  expect(ctx.fillStyle).toBe(gradient);
});

it("keeps a warm gold tint and uses scene lights without a bright reflection environment", () => {
  const texture = new Texture(), material = createGoldLogoMaterial(texture);
  expect(material.envMap).toBeNull();
  expect(material.color.r).toBeGreaterThan(material.color.g);
  expect(material.color.g).toBeGreaterThan(material.color.b);
  expect(material.clearcoat).toBeLessThan(0.4);
  material.dispose(); texture.dispose();
});

it("uses a glossy metallic finish that stays luminous outside the specular highlight", () => {
  const texture = new Texture(), material = createGoldLogoMaterial(texture);
  expect(material.isMeshPhysicalMaterial).toBe(true);
  expect(material.metalness).toBeGreaterThan(0.7);
  expect(material.roughness).toBeLessThan(0.25);
  expect(material.clearcoat).toBeGreaterThan(0);
  expect(material.emissiveIntensity).toBeGreaterThan(0);
  expect(material.emissiveMap).toBe(texture);
  expect(material.transparent).toBe(true);
  expect(material.depthWrite).toBe(false);
  material.dispose(); texture.dispose();
});
