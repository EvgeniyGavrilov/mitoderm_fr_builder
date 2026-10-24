import {render,screen} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {componentRegistry,useComponentCatalog} from "./registry";

it("lists every registered React component immediately without requesting a server catalog",()=>{
 const fetch=vi.fn();vi.stubGlobal("fetch",fetch);
 let ids:string[]=[];
 function Catalog(){const entries=useComponentCatalog();ids=entries.map(item=>item.id);return <select aria-label="catalog">{entries.map(item=><option key={item.id}>{item.id}</option>)}</select>;}
 render(<Catalog/>);
 expect(ids.sort()).toEqual(Object.keys(componentRegistry).sort());
 expect(screen.getByRole("option",{name:"Footer"})).toBeInTheDocument();
 expect(fetch).not.toHaveBeenCalled();
});
