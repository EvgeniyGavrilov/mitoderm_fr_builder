import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { FigmaMakeTransferHost } from "./FigmaMakeTransferHost";
import { ChatSections, ChatSectionNavigation } from "./ChatSection";
it("mounts the importer only when its editor tab is opened", () => {
 render(<ChatSections initialSection="Чат"><ChatSectionNavigation /><FigmaMakeTransferHost /></ChatSections>);
 expect(screen.queryByLabelText("Выбрать ZIP")).toBeNull();
 fireEvent.click(screen.getByRole("button", { name: "Figma Make" }));
 expect(screen.getByLabelText("Выбрать ZIP")).toBeInTheDocument();
 expect(screen.getByLabelText("Выбрать папку")).toHaveAttribute("webkitdirectory");
});
