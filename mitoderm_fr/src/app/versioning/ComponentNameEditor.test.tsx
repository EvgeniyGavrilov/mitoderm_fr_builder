import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi, afterEach } from "vitest";
import { ComponentNameEditor } from "./ComponentNameEditor";
afterEach(() => vi.unstubAllGlobals());

it("opens with a pencil, rejects duplicates and saves with an icon", async () => {
 const done=vi.fn();
 const fetch=vi.fn(async()=>new Response(JSON.stringify({componentId:"Benefits"})));
 vi.stubGlobal("fetch",fetch);
 const view=render(<div className="version-tools-row"><ComponentNameEditor componentId="component_old" versions={{component_old:"v1",Footer:"v4"}} onRenamed={done}/></div>);
 const trigger=screen.getByRole("button",{name:"Переименовать компонент"});
 fireEvent.click(trigger);
 expect(screen.getByRole("button",{name:"Переименовать компонент"})).toBe(trigger);
 expect(view.container.querySelector('.version-tools-row')?.children).toHaveLength(1);
 expect(view.container.querySelector('input')).toBeNull();
 const input=screen.getByRole("textbox",{name:"Новое имя компонента"});
 fireEvent.change(input,{target:{value:"Footer"}});
 expect(screen.getByRole("alert")).toHaveTextContent("уже используется");
 expect(screen.getByRole("dialog",{name:"Переименовать компонент"})).toContainElement(screen.getByRole("alert"));
 expect(input).toHaveAttribute("aria-describedby", screen.getByRole("alert").id);
 expect(screen.getByRole("button",{name:"Сохранить имя"})).toBeDisabled();
 fireEvent.change(input,{target:{value:"Benefits"}});
 fireEvent.click(screen.getByRole("button",{name:"Сохранить имя"}));
 await waitFor(()=>expect(done).toHaveBeenCalledWith("Benefits"));
 expect(fetch).toHaveBeenCalledWith("/ui-builder/components/rename",expect.objectContaining({method:"PATCH",body:JSON.stringify({componentId:"component_old",newName:"Benefits"})}));
});

it("cancels with Escape and reports a server conflict on Enter", async () => {
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("Имя занято",{status:409})));
 render(<ComponentNameEditor componentId="component_old" versions={{component_old:"v1"}} onRenamed={vi.fn()}/>);
 fireEvent.click(screen.getByRole("button",{name:"Переименовать компонент"}));
 fireEvent.keyDown(screen.getByRole("textbox"),{key:"Escape"});
 expect(screen.queryByRole("textbox")).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Переименовать компонент"}));
 fireEvent.change(screen.getByRole("textbox"),{target:{value:"Benefits"}});
 fireEvent.keyDown(screen.getByRole("textbox"),{key:"Enter"});
 expect(await screen.findByRole("alert")).toHaveTextContent("Имя занято");
 expect(screen.getByRole("dialog",{name:"Переименовать компонент"})).toContainElement(screen.getByRole("alert"));
 expect(screen.getByRole("textbox")).toHaveValue("Benefits");
});

it("blocks repeated saves while the request is pending", async () => {
 let finish!: (response: Response) => void;
 const fetch=vi.fn(()=>new Promise<Response>(resolve=>{finish=resolve;}));
 vi.stubGlobal("fetch",fetch);
 const done=vi.fn();
 render(<ComponentNameEditor componentId="component_old" versions={{component_old:"v1"}} onRenamed={done}/>);
 fireEvent.click(screen.getByRole("button",{name:"Переименовать компонент"}));
 fireEvent.change(screen.getByRole("textbox"),{target:{value:"Benefits"}});
 fireEvent.click(screen.getByRole("button",{name:"Сохранить имя"}));
 fireEvent.keyDown(screen.getByRole("textbox"),{key:"Enter"});
 expect(fetch).toHaveBeenCalledTimes(1);
 expect(screen.getByRole("button",{name:"Сохранить имя"})).toBeDisabled();
 finish(new Response(JSON.stringify({componentId:"Benefits"})));
 await waitFor(()=>expect(done).toHaveBeenCalledTimes(1));
});
