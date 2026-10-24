import { render, screen, fireEvent } from "@testing-library/react";
import { expect,it } from "vitest";
import { useState } from "react";
import { act } from "react";
import { ComponentModuleStore } from "./moduleStore";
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
