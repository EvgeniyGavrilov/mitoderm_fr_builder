import { fireEvent, render, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { Component } from "./Component";
import { products } from "@data/products";
import data from "./areas.json";
import { VersionInspectionProvider } from "@app/versioning/EditingContext";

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
      expect(links).toHaveLength(data.areas.length);
      for (const link of links) {
        const id = link.getAttribute("href")?.replace("/product/", "");
        expect(products.some((product) => product.id === id)).toBe(true);
        expect(link).toHaveAccessibleName();
      }
    }
    expect(within(desktop).getByRole("link", { name: "V-Tech System", hidden: true }).getAttribute("style"))
      .not.toBe(within(mobile).getByRole("link", { name: "V-Tech System", hidden: true }).getAttribute("style"));
  });
  it("exposes tooltip text during inspection independently of the area editor", () => {
    const { container } = render(<VersionInspectionProvider value><MemoryRouter><Component {...props} /></MemoryRouter></VersionInspectionProvider>);
    const tooltip = container.querySelector(".SpotlightImageMask-v3__tooltip")!;
    expect(tooltip).toHaveAttribute("data-hover-inspection", "true");
    expect(tooltip.querySelector("[data-version-inspection]")).toHaveTextContent("V-Tech System");
    expect(tooltip.closest(".editable-area")).toBeNull();
  });
});

it('reveals the supplied lower image under the pointer and hides it on leave', () => {
  const { container } = render(<MemoryRouter><Component {...props} mobileSources={{ imgTopSrc: '/mobile.png', imgBottomSrc: '/mobile-glow.png' }} /></MemoryRouter>);
  const art = container.querySelector<HTMLElement>('.SpotlightImageMask-v3__art--desktop')!;
  const glow = art.querySelector<HTMLElement>('.SpotlightImageMask-v6__glow')!;
  expect(glow).toHaveAttribute('src', '/glow.png');
  expect(glow).toHaveAttribute('data-visible', 'false');
  fireEvent(art, new MouseEvent('pointermove', { bubbles: true, clientX: 80, clientY: 120 }));
  expect(glow).toHaveAttribute('data-visible', 'true');
  expect(glow.style.getPropertyValue('--spotlight-x')).toBe('80px');
  expect(glow.style.getPropertyValue('--spotlight-radius')).toBe('230px');
  fireEvent.pointerLeave(art);
  expect(glow).toHaveAttribute('data-visible', 'false');
  expect(container.querySelector('.SpotlightImageMask-v3__art--mobile .SpotlightImageMask-v6__glow')).toHaveAttribute('src', '/mobile-glow.png');
});
