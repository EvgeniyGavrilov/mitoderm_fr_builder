import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { ChatSection } from "./ChatSection";

it("optionally mounts content on first open and preserves it after closing", () => {
  render(<ChatSection title="Workspace" lazy><input aria-label="Workspace state" /></ChatSection>);
  const toggle = screen.getByRole("button", { name: "Workspace" });
  expect(screen.queryByLabelText("Workspace state")).not.toBeInTheDocument();
  fireEvent.click(toggle);
  const input = screen.getByLabelText("Workspace state");
  fireEvent.change(input, { target: { value: "preserved" } });
  fireEvent.click(toggle);
  expect(screen.getByLabelText("Workspace state")).not.toBeVisible();
  fireEvent.click(toggle);
  expect(screen.getByLabelText("Workspace state")).toHaveValue("preserved");
});
