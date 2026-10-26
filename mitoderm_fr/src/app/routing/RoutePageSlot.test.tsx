import {render,screen,fireEvent,waitFor} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import {MemoryRouter} from "react-router";
import {RoutePageSlot} from "./RoutePageSlot";

afterEach(()=>vi.unstubAllGlobals());
it("opens the existing chat with page and route identity",()=>{
 const listener=vi.fn();window.addEventListener("mitoderm-agent-open",listener);
 const close=vi.fn();
 render(<MemoryRouter><RoutePageSlot node={{id:"home",path:"/",url:"/",label:"Home",pageId:"Home",children:[]}} version="v1" onNavigate={close}/></MemoryRouter>);
 fireEvent.click(screen.getByRole("button",{name:"Открыть чат агента для Home"}));
 expect(listener.mock.calls[0][0].detail).toEqual({kind:"page",entityId:"Home",version:"v1",routeOwner:{routeId:"home"}});
 expect(close).toHaveBeenCalled();window.removeEventListener("mitoderm-agent-open",listener);
});
it("saves a page assignment only on confirm through Go",async()=>{
 localStorage.setItem("mitoderm-editor-token","test");
 const fetch=vi.fn(async(_url:string,init?:RequestInit)=>Response.json(init?.method==="PATCH"?{routes:[],revision:"saved"}:{routes:[{id:"home",pageId:"Home",version:"v1"}],revision:"before"}));
 vi.stubGlobal("fetch",fetch);
 render(<MemoryRouter><RoutePageSlot node={{id:"home",path:"/",url:"/",label:"Home",pageId:"Home",version:"v1",children:[]}} version="v1" onNavigate={()=>{}}/></MemoryRouter>);
 fireEvent.change(screen.getByRole("combobox",{name:"Page для path home"}),{target:{value:"ProductExocellMask"}});
 expect(fetch).not.toHaveBeenCalled();
 fireEvent.click(screen.getByRole("button",{name:"Сохранить назначение Page"}));
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
 expect(JSON.parse(fetch.mock.calls[1][1]!.body as string)).toEqual({routeId:"home",pageId:"ProductExocellMask",version:"v1",expectedRevision:"before"});
});
