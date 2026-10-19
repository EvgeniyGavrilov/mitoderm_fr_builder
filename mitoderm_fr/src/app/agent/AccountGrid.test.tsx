import {render,screen,within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {expect,it,vi} from "vitest";
import {AccountControls} from "./AccountControls";
const accounts=[{id:"default",account:{type:"chatgpt",email:"one@example.com",planType:"plus"}},{id:"account_two",account:{type:"chatgpt",email:"two@example.com",planType:"pro"}}];
it("shows account details and activates only through its checkbox",async()=>{
 const run=vi.fn(async()=>true);render(<AccountControls account={accounts[0].account} accounts={accounts} activeAccountId="default" disabled={false} run={run}/>);
 const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Аккаунт: two@example.com"}));
 expect(run).not.toHaveBeenCalled();expect(screen.getByText("pro")).toBeInTheDocument();
 const checkbox=screen.getByRole("checkbox",{name:"Активный аккаунт"});expect(checkbox).not.toBeChecked();await user.click(checkbox);
 expect(run).toHaveBeenCalledWith("accounts/activate",{accountId:"account_two"});
});
it("keeps the title followed by the active avatar when collapsed",async()=>{
 render(<AccountControls account={accounts[0].account} accounts={accounts} activeAccountId="default" disabled={false} run={vi.fn()}/>);
 const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Аккаунт OpenAI"}));
 const toggle=screen.getByRole("button",{name:"Аккаунт OpenAI"});expect(toggle).toHaveAttribute("aria-expanded","false");
 expect(toggle).toHaveTextContent("Аккаунт OpenAI:");
 expect(within(toggle).getByLabelText("Активный аккаунт: one@example.com")).toBeVisible();
 expect(screen.queryByRole("button",{name:"Аккаунт: two@example.com"})).not.toBeInTheDocument();
});
it("adds an account without logging out the active one and blocks changes while busy",async()=>{
 vi.spyOn(window,"open").mockReturnValue(null);const run=vi.fn(async()=>true);
 const view=render(<AccountControls account={accounts[0].account} accounts={accounts} activeAccountId="default" disabled={false} run={run}/>);
 await userEvent.setup().click(screen.getByRole("button",{name:"Добавить аккаунт OpenAI"}));expect(run).toHaveBeenCalledWith("accounts/add");
 view.rerender(<AccountControls account={accounts[0].account} accounts={accounts} activeAccountId="default" disabled run={run}/>);
 expect(screen.getByRole("button",{name:"Добавить аккаунт OpenAI"})).toBeDisabled();expect(screen.getByRole("checkbox",{name:"Активный аккаунт"})).toBeDisabled();
});
