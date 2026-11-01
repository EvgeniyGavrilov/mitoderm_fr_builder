import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { VersionControl } from "./VersionControl";
import { ComponentPlacementProvider } from "./ComponentPlacement";
import { applyVersionConfig } from "./versions";
vi.mock("@i18n/i18n",()=>({L:(en:string)=>({en}),useLang:()=>({tr:(value:{en:string})=>value.en})}));
vi.mock("@app/components/registry",()=>({getComponentDictionary:()=>({}),useComponentCatalog:()=>[
 {id:"Current",versions:["v1","v2"],defaultVersion:"v2"},
 {id:"Replacement",versions:["v1"],defaultVersion:"v1"},
]}));
afterEach(()=>vi.restoreAllMocks());
function tools(){
 applyVersionConfig({Current:"v2",Replacement:"v1"});
 render(<ComponentPlacementProvider value={{componentId:"Current",sourceFile:"page.json",blockKey:"slot",version:"v2"}}>
  <VersionControl componentId="Current" versions={["v1","v2"]} onPreview={vi.fn()}/>
 </ComponentPlacementProvider>);
}
it("opens chat for the previewed version while preserving the saved owner expectation",()=>{
 tools();const listener=vi.fn();window.addEventListener("mitoderm-agent-open",listener);
 try {
  fireEvent.change(screen.getByRole("combobox",{name:"Component version"}),{target:{value:"v1"}});
  fireEvent.click(screen.getByRole("button",{name:"Ask Codex: Current"}));
  expect(listener.mock.calls[0][0].detail).toEqual({componentId:"Current",version:"v1",owner:{sourceFile:"page.json",blockKey:"slot",expectedVersion:"v2"}});
  fireEvent.change(screen.getByRole("combobox",{name:"Component version"}),{target:{value:"v2"}});
  fireEvent.click(screen.getByRole("button",{name:"Ask Codex: Current"}));
  expect(listener.mock.calls[1][0].detail.version).toBe("v2");
 } finally {window.removeEventListener("mitoderm-agent-open",listener);}
});
it("requires confirming a different component before opening its generation task",()=>{
 tools();
 fireEvent.change(screen.getByRole("combobox",{name:"Component"}),{target:{value:"Replacement"}});
 expect(screen.getByRole("button",{name:"Ask Codex: Current"})).toBeDisabled();
 fireEvent.change(screen.getByRole("combobox",{name:"Component"}),{target:{value:"Current"}});
 expect(screen.getByRole("button",{name:"Ask Codex: Current"})).toBeEnabled();
});
