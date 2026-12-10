import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {it,expect,vi} from "vitest";
import {PlacementPicker} from "./PlacementPicker";
vi.mock("@i18n/i18n",()=>({L:(en:string)=>({en}),useLang:()=>({tr:(value:{en:string})=>value.en})}));

vi.mock("@app/components/registry",()=>({useComponentCatalog:()=>components}));

const placement={sourceFile:"src/app/pages/Test/v1/components-list.json",blockKey:"slot",componentId:"Current",version:"v2"};
const components=[{id:"Current",versions:["v1","v2"],defaultVersion:"v1"},{id:"Replacement",versions:["v2","v4"],defaultVersion:"v4"}];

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
