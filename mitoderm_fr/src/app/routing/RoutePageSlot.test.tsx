import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router";
import { RoutePageSlot } from "./RoutePageSlot";
import { pageRegistry } from "./pageRegistry";

const node = {id:"events",label:"Events",path:"events",url:"/events",pageId:"Events",children:[]};
it("offers the registered pages and selects the current route's Page", () => {
  render(<MemoryRouter><RoutePageSlot node={node} version="v1" onNavigate={vi.fn()} /></MemoryRouter>);
  const select=screen.getByRole("combobox",{name:"Page для path events"});
  expect(select).toHaveValue("Events");
  expect(screen.getAllByRole("option").map(option => (option as HTMLOptionElement).value)).toEqual(Object.keys(pageRegistry).sort());
  expect(screen.queryByRole("option",{name:"Footer"})).not.toBeInTheDocument();
});

it("keeps a choice as a draft without changing the route or contacting Go", async () => {
  const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
  try {
    const user=userEvent.setup();
    render(<MemoryRouter><RoutePageSlot node={node} version="v1" onNavigate={vi.fn()} /></MemoryRouter>);
    await user.selectOptions(screen.getByRole("combobox"),"Journal");
    expect(screen.getByRole("combobox")).toHaveValue("Journal");
    expect(screen.getByRole("status")).toHaveTextContent("Не сохранено");
    expect(node.pageId).toBe("Events");
    expect(screen.getByRole("link",{name:"Events"})).toHaveAttribute("href","/events");
    expect(fetch).not.toHaveBeenCalled();
    await user.selectOptions(screen.getByRole("combobox"),"Events");
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  } finally { vi.unstubAllGlobals(); }
});
