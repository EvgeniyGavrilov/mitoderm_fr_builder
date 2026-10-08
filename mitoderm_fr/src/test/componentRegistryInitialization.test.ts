import { expect, it, vi } from "vitest";

// Имитируем живой экспорт ES-модуля, пока циклический импорт ещё не завершился.
const state = vi.hoisted(() => ({ ready: false }));
vi.mock("../app/components/Hero/index.ts", () => ({
  get Component() {
    if (!state.ready) throw new ReferenceError("Cannot access 'Component' before initialization");
    return function Hero() { return null; };
  },
}));

it("does not read component exports while the registry module initializes", async () => {
  const registry = await import("../app/components/registry");
  state.ready = true;
  expect(registry.componentRegistry.Hero).toBeTypeOf("function");
});
