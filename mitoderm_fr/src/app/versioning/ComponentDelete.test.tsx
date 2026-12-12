import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { it, expect, vi, afterEach } from "vitest";
import { ComponentDelete } from "./ComponentDelete";
afterEach(()=>vi.unstubAllGlobals());
it("requires confirmation and sends the component ID",async()=>{
 const done=vi.fn();const fetch=vi.fn(async()=>new Response("{}"));vi.stubGlobal("fetch",fetch);
 const view=render(<div className="version-tools-row"><ComponentDelete componentId="Example" onDeleted={done}/></div>);
 const trigger=screen.getByRole("button",{name:"Удалить компонент везде"});fireEvent.click(trigger);
 expect(screen.getByRole("button",{name:"Удалить компонент везде"})).toBe(trigger);
 expect(view.container.querySelector('.version-tools-row')?.children).toHaveLength(1);
 expect(view.container.querySelector('[role="group"]')).toBeNull();
 expect(screen.getByRole("button",{name:"Отмена"})).toHaveFocus();
 expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Подтвердить удаление Example"}));
 await waitFor(()=>expect(done).toHaveBeenCalledTimes(1));
 expect(fetch).toHaveBeenCalledWith("/ui-builder/components/delete",expect.objectContaining({method:"DELETE",body:JSON.stringify({componentId:"Example"})}));
});
it("cancels and shows server errors without reporting success",async()=>{
 const done=vi.fn();vi.stubGlobal("fetch",vi.fn(async()=>new Response("Есть внешний импорт",{status:409})));
 render(<ComponentDelete componentId="Example" onDeleted={done}/>);
 fireEvent.click(screen.getByRole("button",{name:"Удалить компонент везде"}));
 fireEvent.click(screen.getByRole("button",{name:"Отмена"}));
 expect(screen.queryByRole("button",{name:"Подтвердить удаление Example"})).toBeNull();
 fireEvent.click(screen.getByRole("button",{name:"Удалить компонент везде"}));
 fireEvent.click(screen.getByRole("button",{name:"Подтвердить удаление Example"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Есть внешний импорт");
 expect(done).not.toHaveBeenCalled();
});
