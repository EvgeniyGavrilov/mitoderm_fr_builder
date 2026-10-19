import {render,screen,fireEvent} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {expect,it} from "vitest";
import {ChatSection,ChatSections} from "./ChatSection";
it("keeps the toggle outside the scrollable content and preserves entered values",async()=>{
 render(<ChatSection title="Figma"><input aria-label="Название" defaultValue="Draft"/></ChatSection>);
 const toggle=screen.getByRole("button",{name:"Figma"});expect(toggle).toHaveAttribute("aria-expanded","false");
 const user=userEvent.setup();await user.click(toggle);
 const body=document.getElementById(toggle.getAttribute("aria-controls")!)!;
 expect(body).not.toContainElement(toggle);expect(toggle.parentElement).toContainElement(body);
 await user.type(screen.getByLabelText("Название")," changed");fireEvent.scroll(body,{target:{scrollTop:200}});
 await user.click(toggle);expect(toggle).toHaveAttribute("aria-expanded","false");await user.click(toggle);
 expect(screen.getByLabelText("Название")).toHaveValue("Draft changed");
 toggle.focus();await user.keyboard("{Enter}");expect(toggle).toHaveAttribute("aria-expanded","false");
});

it("allows only one open section and preserves drafts when switching",async()=>{
 render(<ChatSections><ChatSection title="Figma"><input aria-label="Макет" defaultValue="Draft"/></ChatSection><ChatSection title="Аккаунт OpenAI" defaultOpen>Account</ChatSection><ChatSection title="Контекст запроса">Context</ChatSection></ChatSections>);
 const user=userEvent.setup();const figma=screen.getByRole("button",{name:"Figma"});const account=screen.getByRole("button",{name:"Аккаунт OpenAI"});const context=screen.getByRole("button",{name:"Контекст запроса"});
 expect(account).toHaveAttribute("aria-expanded","true");await user.click(figma);expect(account).toHaveAttribute("aria-expanded","false");
 await user.type(screen.getByLabelText("Макет")," saved");await user.click(context);
 expect(figma).toHaveAttribute("aria-expanded","false");expect(context).toHaveAttribute("aria-expanded","true");
 await user.click(context);expect(context).toHaveAttribute("aria-expanded","false");
 await user.click(figma);expect(screen.getByLabelText("Макет")).toHaveValue("Draft saved");
});
