import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { Component } from "./Component";
import { products } from "@data/products";

const props = { imgTopSrc: "/base.png", imgBottomSrc: "/glow.png", radius: 230, followDelay: 0, className: "custom-frame" };

describe("SpotlightImageMask v3", () => {
  it("provides separately positioned desktop and mobile links to existing products", () => {
    const { container } = render(<MemoryRouter><Component {...props} /></MemoryRouter>);
    expect(container.querySelector(".custom-frame")).toBeInTheDocument();
    const desktop = container.querySelector<HTMLElement>(".SpotlightImageMask-v3__art--desktop")!;
    const mobile = container.querySelector<HTMLElement>(".SpotlightImageMask-v3__art--mobile")!;
    expect(desktop.querySelector("img")?.getAttribute("src")).not.toBe(mobile.querySelector("img")?.getAttribute("src"));
    for (const art of [desktop, mobile]) {
      const links = within(art).getAllByRole("link", { hidden: true });
      expect(links).toHaveLength(12);
      for (const link of links) {
        const id = link.getAttribute("href")?.replace("/product/", "");
        expect(products.some((product) => product.id === id)).toBe(true);
        expect(link).toHaveAccessibleName();
      }
    }
    expect(within(desktop).getByRole("link", { name: "V-Tech System", hidden: true }).parentElement?.getAttribute("style"))
      .not.toBe(within(mobile).getByRole("link", { name: "V-Tech System", hidden: true }).parentElement?.getAttribute("style"));
    expect(screen.queryByRole("link", { name: /mitotech/i, hidden: true })).not.toBeInTheDocument();
  });
});
