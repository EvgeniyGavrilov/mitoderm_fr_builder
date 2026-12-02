import { render, screen, fireEvent } from "@testing-library/react";
import { expect,it } from "vitest";
import { useState } from "react";
import { act } from "react";
import { ComponentModuleStore } from "./moduleStore";
import { componentRegistry } from "./registry";
import { BeforeAfter } from "./ui/BeforeAfter";
it("replaces a registered implementation without remounting a sibling chat",()=>{
 const store=new ComponentModuleStore();
 store.update({Example:"example"},{example:{Component:()=> <p>old</p>}});
 const Block=store.registry.Example!;
 function Chat(){const [text,setText]=useState("");return <input aria-label="chat" value={text} onChange={e=>setText(e.target.value)}/>;}
 render(<><Chat/><Block/></>);
 fireEvent.change(screen.getByLabelText("chat"),{target:{value:"keep draft"}});
 act(()=>store.update({Example:"example"},{example:{Component:()=> <p>new</p>}}));
 expect(store.registry.Example).toBe(Block);
 expect(screen.getByText("new")).toBeVisible();
 expect(screen.getByLabelText("chat")).toHaveValue("keep draft");
});

it("derives the catalog lazily from registered components, including legacy version exports",()=>{
 const store=new ComponentModuleStore();
 let initialized=false;
 const Component=Object.assign(()=>null,{getVersions:()=>{if(!initialized)throw new Error("early read");return ["v2","v4"]}});
 store.update({Modern:"modern",Legacy:"legacy"},{modern:{Component},legacy:{Component:()=>null,getLegacyVersions:()=>["v1"]}});
 initialized=true;
 expect(store.catalog({Modern:"v3",Legacy:"v1"})).toEqual([
  {id:"Legacy",versions:["v1"],defaultVersion:"v1"},
  {id:"Modern",versions:["v2","v4"],defaultVersion:"v2"},
 ]);
});

it("keeps BeforeAfter available as a UI component outside the section registry", () => {
 expect(BeforeAfter).toBeTypeOf("function");
 expect(componentRegistry.BeforeAfter).toBeUndefined();
});
