import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { adjustArea, EditableArea, type AreaBounds } from "./EditableArea";

vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => true }));
vi.mock("@app/versioning/EditingContext", () => ({ useTextEditingEnabled: () => true, useVersionInspection: () => true }));

describe("editable areas", () => {
  it("clamps movement and resize to the image", () => {
    expect(adjustArea([50, 50, 20, 20], 100, -100, "move")).toEqual([90, 10, 20, 20]);
    expect(adjustArea([50, 50, 20, 20], 100, -100, "resize")).toEqual([50, 50, 100, 1]);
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
    expect(area).toHaveStyle({ left: "51%" });
    fireEvent.keyDown(screen.getByRole("button", { name: "Resize Product" }), { key: "ArrowDown", shiftKey: true });
    expect(area).toHaveStyle({ height: "22%" });
    expect(screen.getByRole("link", { name: "Product" })).toHaveAttribute("href", "/product");
  });
});
