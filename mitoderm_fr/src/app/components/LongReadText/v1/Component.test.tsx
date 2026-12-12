import { render } from "@testing-library/react";
import { expect, it } from "vitest";
import { Component } from "./Component";
import { Component as PublicComponent } from "..";

for (const [name, Target] of [["implementation", Component], ["public component", PublicComponent]] as const) {
  it(`${name} renders substantial placeholder copy in paragraphs without a viewport height`, () => {
    const { container } = render(<Target />);
    const section = container.querySelector("section")!;
    expect(section.querySelectorAll("p").length).toBeGreaterThanOrEqual(12);
    expect(section.textContent!.length).toBeGreaterThan(4000);
    expect(section).not.toHaveClass("h-screen");
    expect(section.style.height).toBe("");
    expect(section.style.minHeight).toBe("");
  });
}
