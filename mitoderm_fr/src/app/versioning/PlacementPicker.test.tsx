import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {it,expect,vi} from "vitest";
import {PlacementPicker} from "./PlacementPicker";
vi.mock("@i18n/i18n",()=>({L:(en:string)=>({en}),useLang:()=>({tr:(value:{en:string})=>value.en})}));

vi.mock("@app/components/registry",()=>({useComponentCatalog:()=>components}));

const placement={sourceFile:"src/app/pages/Test/v1/components-list.json",blockKey:"slot",componentId:"Current",version:"v2"};
const components=[{id:"Current",versions:["v1","v2"],defaultVersion:"v1"},{id:"Replacement",versions:["v2","v4"],defaultVersion:"v4"}];

it("deletes the preview without assigning it and restores the saved component and version",async()=>{
 const preview=vi.fn(), saved=vi.fn();
 let resolve!: (response:Response)=>void;
 const fetch=vi.fn(()=>new Promise<Response>(done=>{resolve=done;}));vi.stubGlobal("fetch",fetch);
 render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={saved} onPreview={preview}/>);
 const component=screen.getByRole("combobox",{name:"Component"});
 fireEvent.change(component,{target:{value:"Replacement"}});
 fireEvent.click(screen.getByRole("button",{name:"Удалить компонент везде"}));
 expect(screen.getByText("Удалить Replacement, все его версии и все вхождения на страницах?")).toBeInTheDocument();
 expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Подтвердить удаление Replacement"}));
 expect(component).toBeDisabled();
 expect(screen.getByRole("combobox",{name:"Component version"})).toBeDisabled();
 expect(screen.getByRole("button",{name:"Confirm"})).toBeDisabled();
 fireEvent.click(screen.getByRole("button",{name:"Confirm"}));
 expect(fetch).toHaveBeenCalledTimes(1);
 expect(fetch).toHaveBeenCalledWith("/ui-builder/components/delete",expect.objectContaining({method:"DELETE",body:JSON.stringify({componentId:"Replacement"})}));
 resolve(Response.json({}));
 await waitFor(()=>expect(component).toHaveValue("Current"));
 expect(component).toBeEnabled();
 expect(screen.getByRole("combobox",{name:"Component version"})).toHaveValue("v2");
 expect(screen.queryByRole("option",{name:"Replacement"})).toBeNull();
 expect(screen.queryByRole("button",{name:"Confirm"})).toBeNull();
 expect(preview).toHaveBeenLastCalledWith(null);
 expect(saved).not.toHaveBeenCalled();
});

it("keeps the preview after a failed deletion and resets deletion confirmation when selection changes",async()=>{
 const preview=vi.fn();vi.stubGlobal("fetch",vi.fn(async()=>new Response("Component is referenced",{status:409})));
 render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={vi.fn()} onPreview={preview}/>);
 const component=screen.getByRole("combobox",{name:"Component"});
 fireEvent.change(component,{target:{value:"Replacement"}});
 fireEvent.click(screen.getByRole("button",{name:"Удалить компонент везде"}));
 fireEvent.click(screen.getByRole("button",{name:"Подтвердить удаление Replacement"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Component is referenced");
 expect(component).toHaveValue("Replacement");expect(component).toBeEnabled();
 expect(screen.getByRole("button",{name:"Confirm"})).toBeEnabled();
 expect(preview).toHaveBeenLastCalledWith({componentId:"Replacement",version:"v4"});
 fireEvent.change(component,{target:{value:"Current"}});
 expect(screen.queryByRole("group",{name:"Подтверждение удаления"})).toBeNull();
 expect(screen.queryByRole("alert")).toBeNull();
});

it("blocks deletion while placement confirmation is saving",async()=>{
 let resolve!: (response:Response)=>void;
 const saved=vi.fn(), fetch=vi.fn(()=>new Promise<Response>(done=>{resolve=done;}));vi.stubGlobal("fetch",fetch);
 render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={saved}/>);
 fireEvent.change(screen.getByRole("combobox",{name:"Component"}),{target:{value:"Replacement"}});
 fireEvent.click(screen.getByRole("button",{name:"Удалить компонент везде"}));
 fireEvent.click(screen.getByRole("button",{name:"Confirm"}));
 const remove=screen.getByRole("button",{name:"Подтвердить удаление Replacement"});
 expect(remove).toBeDisabled();fireEvent.click(remove);
 expect(fetch).toHaveBeenCalledTimes(1);
 resolve(Response.json({component:"Replacement",version:"v4"}));
 await waitFor(()=>expect(saved).toHaveBeenCalledWith("Replacement","v4"));
});

it("retains the existing callback when deleting the placed component",async()=>{
 const deleted=vi.fn(), preview=vi.fn();vi.stubGlobal("fetch",vi.fn(async()=>Response.json({})));
 render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={vi.fn()} onPreview={preview} onPlacedDeleted={deleted}/>);
 fireEvent.click(screen.getByRole("button",{name:"Удалить компонент везде"}));
 fireEvent.click(screen.getByRole("button",{name:"Подтвердить удаление Current"}));
 await waitFor(()=>expect(deleted).toHaveBeenCalledOnce());
 expect(preview).not.toHaveBeenCalled();
});

it("stages component and version locally until Confirm, then sends the precise source slot",async()=>{
 const preview=vi.fn();const saved=vi.fn();const mock=vi.fn(async()=>Response.json({component:"Replacement",version:"v2"}));vi.stubGlobal("fetch",mock);
 render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={saved} onPreview={preview}/>);
 const component=await screen.findByRole("combobox",{name:"Component"});
 await screen.findByRole("option",{name:"Replacement"});
 expect(component).toHaveValue("Current");expect(screen.getByRole("combobox",{name:"Component version"})).toHaveValue("v2");
 fireEvent.change(component,{target:{value:"Replacement"}});
 expect(screen.getByRole("combobox",{name:"Component version"})).toHaveValue("v4");
 expect(mock).not.toHaveBeenCalled();expect(saved).not.toHaveBeenCalled();
 expect(preview).toHaveBeenLastCalledWith({componentId:"Replacement",version:"v4"});
 fireEvent.change(screen.getByRole("combobox",{name:"Component version"}),{target:{value:"v2"}});
 expect(preview).toHaveBeenLastCalledWith({componentId:"Replacement",version:"v2"});
 fireEvent.click(screen.getByRole("button",{name:"Confirm"}));
 await waitFor(()=>expect(saved).toHaveBeenCalledWith("Replacement","v2"));
 const body=JSON.parse(String((mock.mock.calls[0] as unknown as [string,RequestInit])[1].body));
 expect(body).toMatchObject({sourceComponentId:"Current",componentId:"Replacement",version:"v2",placement:{sourceFile:placement.sourceFile,blockKey:"slot",expectedVersion:"v2"}});
});

it("keeps failed changes retryable and returning to the original restores its saved version",async()=>{
 const preview=vi.fn();const saved=vi.fn();const mock=vi.fn(async()=>new Response("conflict",{status:409}));vi.stubGlobal("fetch",mock);
 render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={saved} onPreview={preview}/>);
 await screen.findByRole("option",{name:"Replacement"});
 const component=screen.getByRole("combobox",{name:"Component"});
 fireEvent.change(component,{target:{value:"Replacement"}});
 fireEvent.click(screen.getByRole("button",{name:"Confirm"}));
 const alert=await screen.findByRole("alert");expect(alert.parentElement).toBe(document.body);expect(alert).toHaveStyle({position:"absolute"});expect(saved).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Confirm"})).toBeEnabled();
 fireEvent.change(component,{target:{value:"Current"}});
 expect(screen.getByRole("combobox",{name:"Component version"})).toHaveValue("v2");expect(screen.queryByRole("button",{name:"Confirm"})).toBeNull();
});


it("clears an unconfirmed preview when the menu closes",()=>{
 const preview=vi.fn();
 const view=render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={vi.fn()} onPreview={preview}/>);
 fireEvent.change(screen.getByRole("combobox",{name:"Component"}),{target:{value:"Replacement"}});
 expect(preview).toHaveBeenLastCalledWith({componentId:"Replacement",version:"v4"});
 view.unmount();expect(preview).toHaveBeenLastCalledWith(null);
});

it("accepts an externally published placement and uses it for the next confirmation",async()=>{
 const preview=vi.fn();const saved=vi.fn();
 const mock=vi.fn(async()=>Response.json({component:"Replacement",version:"v4"}));vi.stubGlobal("fetch",mock);
 const view=render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={saved} onPreview={preview}/>);
 components[0].versions.push("v3");
 try {
  view.rerender(<PlacementPicker componentId="Current" versions={["v1","v2","v3"]} placement={{...placement,version:"v3"}} onSaved={saved} onPreview={preview}/>);
  expect(screen.getByRole("combobox",{name:"Component version"})).toHaveValue("v3");
  expect(screen.queryByRole("button",{name:"Confirm"})).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("combobox",{name:"Component"}),{target:{value:"Replacement"}});
  fireEvent.click(screen.getByRole("button",{name:"Confirm"}));
  await waitFor(()=>expect(saved).toHaveBeenCalledWith("Replacement","v4"));
  const body=JSON.parse(String((mock.mock.calls[0] as unknown as [string,RequestInit])[1].body));
  expect(body.sourceVersion).toBe("v3");expect(body.placement.expectedVersion).toBe("v3");
 } finally {components[0].versions.pop();view.unmount();}
});

it('offers to ask the agent about a deletion error without retrying deletion', async () => {
 const fetch=vi.fn(async()=>new Response('сначала уберите ссылку из src/app/components/MitocardComponen/v1/Component.css',{status:409}));
 vi.stubGlobal('fetch',fetch);
 const listener=vi.fn(); window.addEventListener('mitoderm-agent-open',listener);
 try {
  render(<PlacementPicker componentId="Current" versions={["v1","v2"]} placement={placement} onSaved={vi.fn()}/>);
  fireEvent.click(screen.getByRole('button',{name:'Удалить компонент везде'}));
  fireEvent.click(screen.getByRole('button',{name:'Подтвердить удаление Current'}));
  await screen.findByRole('alert');
  fireEvent.click(screen.getByRole('button',{name:'Спросить агента об ошибке удаления'}));
  expect(listener).toHaveBeenCalledOnce();
  expect((listener.mock.calls[0][0] as CustomEvent).detail.warningDraft).toContain('сначала уберите ссылку из src/app/components/MitocardComponen/v1/Component.css');
  expect((listener.mock.calls[0][0] as CustomEvent).detail.warningDraft).toContain('Current');
  expect(fetch).toHaveBeenCalledTimes(1);
 } finally { window.removeEventListener('mitoderm-agent-open',listener); vi.unstubAllGlobals(); }
});
