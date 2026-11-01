import { afterEach, expect, it, vi } from "vitest";
import { createCardFace } from "./cardFace";

afterEach(() => { vi.restoreAllMocks(); document.body.innerHTML = ""; });
it("paints the actual localized form before it is interactive and refreshes when its text changes", async () => {
  const ctx = {
    setTransform: vi.fn(), fillRect: vi.fn(), strokeRect: vi.fn(), fillText: vi.fn(),
    createLinearGradient: () => ({ addColorStop: vi.fn() }),
    measureText: (text: string) => ({ width: text.length * 5 }),
    beginPath: vi.fn(), moveTo: vi.fn(), lineTo: vi.fn(), stroke: vi.fn(),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ left: 0, top: 0, right: 380, bottom: 500, width: 380, height: 500 } as DOMRect);
  const form = document.createElement("div");
  form.style.cssText = "background-color: white; color: black; visibility: hidden";
  form.innerHTML = '<span class="mito-invitation-v49__brand">MITODERM</span><h2>Давайте познакомимся</h2><label><span>Ваше имя</span><input disabled></label><p class="mito-invitation-v49__note">Данные пока не отправляются.</p>';
  document.body.append(form);
  const face = createCardFace(form)!;
  expect(ctx.fillText.mock.calls.map((call) => call[0])).toEqual(expect.arrayContaining(["MITODERM", "Давайте познакомимся", "Ваше имя", "Данные пока не отправляются."]));
  expect(ctx.stroke).toHaveBeenCalledOnce();
  expect(form.querySelector("input")).toBeDisabled();
  expect(face.texture.image.width).toBe(760);
  const version = face.texture.version;
  form.querySelector("h2")!.textContent = "בואו נכיר";
  await Promise.resolve();
  expect(ctx.fillText.mock.calls.map((call) => call[0])).toContain("בואו נכיר");
  expect(face.texture.version).toBeGreaterThan(version);
  const dispose = vi.spyOn(face.texture, "dispose");
  face.dispose(); expect(dispose).toHaveBeenCalledOnce();
  const calls = ctx.fillText.mock.calls.length;
  form.querySelector("h2")!.textContent = "Changed after disposal";
  await Promise.resolve(); face.refresh();
  expect(ctx.fillText).toHaveBeenCalledTimes(calls);
});
