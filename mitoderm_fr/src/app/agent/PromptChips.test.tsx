import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { RequestContext, createRequestContext } from "./RequestContext";
const context = createRequestContext({ componentId: "Footer", version: "v4" });
function repository() {
 return { load: vi.fn(async () => ({ context: { ...context, prompts: ["Сохрани RTL"] }, revision: "r1" })), save: vi.fn(async (_id: string,_version: string,_revision: string,prompts: string[]) => ({ context: { ...context, prompts }, revision: "r2" })) };
}
it("loads chips, adds with Enter, removes and saves through the repository", async () => {
 const store = repository(), user = userEvent.setup();
 render(<RequestContext context={context} repository={store} />);
 await user.click(screen.getByText("Контекст запроса"));
 expect(await screen.findByRole("button", { name: "Удалить промпт: Сохрани RTL" })).toBeInTheDocument();
 const input = screen.getByRole("textbox", { name: "Новый промпт" });
 await user.type(input,"Используй EditableText{Enter}");
 await user.click(screen.getByRole("button", { name: "Удалить промпт: Сохрани RTL" }));
 await user.click(screen.getByRole("button", { name: "Сохранить промпты" }));
 await waitFor(() => expect(store.save).toHaveBeenCalledWith("Footer","v4","r1",["Используй EditableText"],expect.any(AbortSignal)));
 expect(JSON.parse(screen.getByLabelText("JSON контекста запроса").textContent!).prompts).toEqual(["Используй EditableText"]);
});
it("rejects empty and duplicate chips without sending a save request", async () => {
 const store = repository(), user = userEvent.setup();render(<RequestContext context={context} repository={store} />);
 await user.click(screen.getByText("Контекст запроса"));
 const input = await screen.findByRole("textbox", { name: "Новый промпт" });
 await waitFor(() => expect(input).toBeEnabled());
 await user.type(input,"Сохрани RTL{Enter}");
 expect(screen.getByRole("alert")).toHaveTextContent("повторяться");
 expect(screen.getByRole("button", { name: "Сохранить промпты" })).toBeDisabled();
 expect(store.save).not.toHaveBeenCalled();
});
it("preserves edits after a failed save and allows retry", async () => {
 const store = repository();store.save.mockRejectedValueOnce(new Error("Конфликт ревизии"));
 const user=userEvent.setup();render(<RequestContext context={context} repository={store} />);
 await user.click(screen.getByText("Контекст запроса"));
 const input=await screen.findByRole("textbox", { name: "Новый промпт" });await waitFor(()=>expect(input).toBeEnabled());
 await user.type(input,"Новый промпт{Enter}");await user.click(screen.getByRole("button",{name:"Сохранить промпты"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Конфликт ревизии");
 expect(screen.getByRole("button",{name:"Удалить промпт: Новый промпт"})).toBeInTheDocument();
 await user.click(screen.getByRole("button",{name:"Сохранить промпты"}));await waitFor(()=>expect(store.save).toHaveBeenCalledTimes(2));
});
it("ignores a late load for the previous version", async () => {
 const store=repository();let resolve!: (value: any)=>void;
 store.load.mockImplementationOnce(()=>new Promise(done=>{resolve=done;}));
 const view=render(<RequestContext context={context} repository={store} />);
 const next=createRequestContext({componentId:"Footer",version:"v3"});
 store.load.mockResolvedValueOnce({ context: {...next,prompts:["v3 prompt"]},revision:"v3" });
 view.rerender(<RequestContext context={next} repository={store} />);
 await act(async()=>{});
 await act(async()=>resolve({context:{...context,prompts:["old prompt"]},revision:"old"}));
 expect(screen.getByLabelText("JSON контекста запроса")).toHaveTextContent("v3 prompt");
 expect(screen.getByLabelText("JSON контекста запроса")).not.toHaveTextContent("old prompt");
});

it("does not show a manual reload button", async () => {
 const store=repository();render(<RequestContext context={context} repository={store} />);
 await userEvent.setup().click(screen.getByText("Контекст запроса"));
 expect(screen.queryByRole("button",{name:"Загрузить заново"})).toBeNull();
});
