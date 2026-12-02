import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { VersionInspectionProvider } from "./EditingContext";
import { HoverReveal } from "./HoverReveal";

describe("HoverReveal", () => {
  it("exposes hover content while its owner is inspected and restores normal behavior afterwards", () => {
    const view = render(<VersionInspectionProvider value={false}><HoverReveal className="tooltip">Подсказка</HoverReveal></VersionInspectionProvider>);
    expect(screen.getByText("Подсказка")).not.toHaveAttribute("data-hover-inspection");
    view.rerender(<VersionInspectionProvider value><HoverReveal className="tooltip">Подсказка</HoverReveal></VersionInspectionProvider>);
    expect(screen.getByText("Подсказка")).toHaveAttribute("data-hover-inspection", "true");
    view.rerender(<VersionInspectionProvider value={false}><HoverReveal className="tooltip">Подсказка</HoverReveal></VersionInspectionProvider>);
    expect(screen.getByText("Подсказка")).not.toHaveAttribute("data-hover-inspection");
  });
});
