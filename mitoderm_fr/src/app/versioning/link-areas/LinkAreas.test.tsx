import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import { adjustBounds, LinkAreas, type LinkAreasDocument } from "./LinkAreas";

it("enables a layer, creates and edits an area and renders its link", () => {
  function Example() {
    const [value, setValue] = useState<LinkAreasDocument>({ schemaVersion: 1, enabled: false, areas: [] });
    return <LinkAreas value={value} onChange={setValue} editing viewport="desktop" />;
  }
  render(<Example />);
  fireEvent.click(screen.getByRole("checkbox", { name: "Области ссылок" }));
  fireEvent.click(screen.getByRole("button", { name: "Добавить область" }));
  fireEvent.change(screen.getByLabelText("Название области"), { target: { value: "Товар" } });
  fireEvent.change(screen.getByLabelText("Ссылка области"), { target: { value: "/product/test" } });
  expect(screen.getByRole("link", { name: "Товар" })).toHaveAttribute("href", "/product/test");
  fireEvent.keyDown(screen.getByRole("button", { name: "Переместить Товар" }), { key: "ArrowRight", shiftKey: true });
  expect(screen.getByRole("link", { name: "Товар" }).parentElement).toHaveStyle({ left: "51%" });
  fireEvent.click(screen.getByRole("checkbox", { name: "Области ссылок" }));
  expect(screen.queryByRole("link", { name: "Товар" })).not.toBeInTheDocument();
});

it("keeps the upper left corner fixed on resize and limits bounds to the component", () => {
  expect(adjustBounds([50, 50, 20, 20], 10, 10, true)).toEqual([55, 55, 30, 30]);
  expect(adjustBounds([50, 50, 20, 20], 100, -100, true)).toEqual([70, 40.5, 60, 1]);
  expect(adjustBounds([50, 50, 20, 20], 100, -100, false)).toEqual([90, 10, 20, 20]);
});

it("edits desktop and mobile positions independently", () => {
  const initial: LinkAreasDocument = { schemaVersion: 1, enabled: true, areas: [{ id: "one", name: "Товар", href: "/product/test", label: { en: "", ru: "", he: "" }, desktop: [50, 50, 20, 20], mobile: [20, 20, 10, 10] }] };
  function Example() {
    const [value, setValue] = useState(initial);
    return <><LinkAreas value={value} onChange={setValue} viewport="desktop" editing /><LinkAreas value={value} onChange={setValue} viewport="mobile" editing /></>;
  }
  render(<Example />);
  fireEvent.keyDown(screen.getAllByRole("button", { name: "Переместить Товар" })[0], { key: "ArrowRight", shiftKey: true });
  const links = screen.getAllByRole("link", { name: "Товар" });
  expect(links[0].parentElement).toHaveStyle({ left: "51%" });
  expect(links[1].parentElement).toHaveStyle({ left: "20%" });
});
