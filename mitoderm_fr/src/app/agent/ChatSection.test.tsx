import {render,screen,fireEvent} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {expect,it} from "vitest";
import {ChatSection,ChatSections,ChatSectionNavigation} from "./ChatSection";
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
 render(<ChatSections><ChatSectionNavigation /><ChatSection title="Figma"><input aria-label="Макет" defaultValue="Draft"/></ChatSection><ChatSection title="Аккаунт OpenAI" defaultOpen>Account</ChatSection><ChatSection title="Контекст запроса">Context</ChatSection></ChatSections>);
 const user=userEvent.setup();const figma=screen.getByRole("button",{name:"Figma"});const account=screen.getByRole("button",{name:"Аккаунт OpenAI"});const context=screen.getByRole("button",{name:"Контекст запроса"});
 expect(account).toHaveAttribute("aria-expanded","true");await user.click(figma);expect(account).toHaveAttribute("aria-expanded","false");
 await user.type(screen.getByLabelText("Макет")," saved");await user.click(context);
 expect(figma).toHaveAttribute("aria-expanded","false");expect(context).toHaveAttribute("aria-expanded","true");
 await user.click(context);expect(context).toHaveAttribute("aria-expanded","false");
 await user.click(figma);expect(screen.getByLabelText("Макет")).toHaveValue("Draft saved");
});

it('keeps pinned panels beside the active panel in navigation order and preserves their drafts', async () => {
 render(<ChatSections initialSection="Чат"><ChatSectionNavigation /><div className="agent-chat-sections">
  <ChatSection title="Figma" order={0}><input aria-label="Pinned draft" defaultValue="Keep" /></ChatSection>
  <ChatSection title="Чат" order={1}>Messages</ChatSection>
  <ChatSection title="Images" order={2}>Images content</ChatSection>
 </div></ChatSections>);
 const user = userEvent.setup();
 await user.click(screen.getByRole('button', {name: 'Чат: закрепить'}));
 await user.click(screen.getByRole('button', {name: 'Figma'}));
 expect(screen.getByRole('region', {name: 'Чат'})).toBeVisible();
 expect(screen.getByRole('region', {name: 'Figma'})).toBeVisible();
 await user.type(screen.getByLabelText('Pinned draft'), ' changed');
 await user.click(screen.getByRole('button', {name: 'Figma: закрепить'}));
 await user.click(screen.getByRole('button', {name: 'Images'}));
 expect([...document.querySelectorAll('.agent-section[data-expanded="true"]')].map(node => node.getAttribute('aria-label'))).toEqual(['Figma','Чат','Images']);
 await user.click(screen.getByRole('button', {name: 'Images: закрыть'}));
 expect(screen.queryByRole('region', {name: 'Images'})).not.toBeInTheDocument();
 expect(screen.getByLabelText('Pinned draft')).toHaveValue('Keep changed');
 await user.click(screen.getByRole('button', {name: 'Figma: открепить'}));
 await user.click(screen.getByRole('button', {name: 'Images'}));
 expect(screen.queryByRole('region', {name: 'Figma'})).not.toBeInTheDocument();
 expect(screen.getByRole('region', {name: 'Чат'})).toBeVisible();
});
