import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { adjustArea, EditableArea, type AreaBounds } from "./EditableArea";

vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => true }));
vi.mock("@app/versioning/EditingContext", () => ({ useTextEditingEnabled: () => true, useVersionInspection: () => true }));

describe("editable areas", () => {
  it("clamps movement and resize to the image", () => {
    expect(adjustArea([50, 50, 20, 20], 100, -100, "move")).toEqual([90, 10, 20, 20]);
    expect(adjustArea([50, 50, 20, 20], 100, -100, "resize")).toEqual([70, 40.5, 60, 1]);
    expect(adjustArea([50, 50, 20, 20], 10, 10, "resize")).toEqual([55, 55, 30, 30]);
  });
  it("moves and resizes independently by keyboard", () => {
    function Example() {
      const [bounds, setBounds] = useState<AreaBounds>([50, 50, 20, 20]);
      return <EditableArea bounds={bounds} onChange={setBounds} label="Product"><a href="/product">Product</a></EditableArea>;
    }
    render(<Example />);
    const move = screen.getByRole("button", { name: "Move Product" });
    const area = move.parentElement!;
    fireEvent.keyDown(move, { key: "ArrowRight", shiftKey: true });
    expect(area.style.getPropertyValue("--area-x")).toBe("51%");
    fireEvent.keyDown(screen.getByRole("button", { name: "Resize Product" }), { key: "ArrowDown", shiftKey: true });
    expect(area.style.getPropertyValue("--area-y")).toBe("50.5%");
    expect(area).toHaveStyle({ height: "21%" });
    expect(screen.getByRole("link", { name: "Product" })).toHaveAttribute("href", "/product");
  });
  it("drags relative to the positioned image container through an unpositioned nav", () => {
    vi.stubGlobal("PointerEvent", MouseEvent);
    const onChange = vi.fn();
    const { container } = render(<div><nav><EditableArea bounds={[50, 50, 20, 20]} onChange={onChange} label="Product">Product</EditableArea></nav></div>);
    const button = screen.getByRole("button", { name: "Move Product" });
    const area = button.parentElement!;
    const imageContainer = container.firstElementChild!;
    Object.defineProperty(area, "offsetParent", { value: imageContainer });
    vi.spyOn(imageContainer, "getBoundingClientRect").mockReturnValue({ width: 200, height: 100 } as DOMRect);
    button.setPointerCapture = vi.fn();
    fireEvent.pointerDown(button, { pointerId: 1, button: 0, clientX: 20, clientY: 20 });
    fireEvent.pointerMove(button, { pointerId: 1, clientX: 40, clientY: 30 });
    expect(onChange).toHaveBeenCalledWith([60, 60, 20, 20]);
    vi.unstubAllGlobals();
  });
});
