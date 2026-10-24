import { act, render } from "@testing-library/react";
import { beforeEach, expect, it, vi } from "vitest";
import { ParticleBackground } from "./ParticleBackground";

const scene = vi.hoisted(() => ({ dispose: vi.fn(), mount: vi.fn() }));
vi.mock("./particleScene", () => ({ mountParticleScene: scene.mount }));
beforeEach(() => {
  scene.mount.mockReset(); scene.dispose.mockClear();
  scene.mount.mockReturnValue(scene.dispose);
});

it("mounts the lazy scene in a hidden decoration and disposes it on unmount", async () => {
  const view = render(<ParticleBackground />);
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(scene.mount).toHaveBeenCalledOnce();
  expect(view.container.firstChild).toHaveAttribute("aria-hidden", "true");
  view.unmount();
  expect(scene.dispose).toHaveBeenCalledOnce();
});

it("does not create a scene when unmounted before loading completes", async () => {
  const view = render(<ParticleBackground />);
  view.unmount();
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(scene.mount).not.toHaveBeenCalled();
});

it("keeps the decorative host when scene creation fails", async () => {
  scene.mount.mockImplementation(() => { throw new Error("Graphics unavailable"); });
  const view = render(<ParticleBackground />);
  await act(async () => { await vi.dynamicImportSettled(); });
  expect(view.container.firstChild).toHaveAttribute("aria-hidden", "true");
});
