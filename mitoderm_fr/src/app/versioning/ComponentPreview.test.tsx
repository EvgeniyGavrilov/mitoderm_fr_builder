import {act,render,screen,fireEvent} from "@testing-library/react";
import {it,expect,vi,afterEach} from "vitest";
import {createVersionedComponent} from "./VersionedComponent";
import {applyVersionConfig} from "./versions";

const candidate=vi.hoisted(()=>({broken:false}));
afterEach(()=>{candidate.broken=false;vi.unstubAllEnvs();});
vi.mock("./VersionControlOverlay",()=>({VersionControlOverlay:({children,control}:any)=><section>{children}{control(()=>{})}</section>}));
vi.mock("./VersionControl",()=>({VersionControl:({onPreview}:any)=><><button onClick={()=>onPreview({componentId:"Other",version:"v2"})}>Preview other</button><button onClick={()=>onPreview(null)}>Cancel</button></>}));
vi.mock("@app/components/registry",()=>({getComponentDictionary:()=>({}),getComponentVersion:()=>({Component:()=> {if(candidate.broken)throw new Error("Missing required product");return <p>Other v2</p>;},dictionary:{}})}));

it("renders a candidate immediately without changing the source assignment and can restore it",()=>{
 vi.stubEnv("MODE","versions");
 applyVersionConfig({Example:"v1"});
 const Original=createVersionedComponent<Record<string,never>>("Example",()=>({v1:{Component:()=> <p>Original</p>}}));
 render(<Original __placement={{sourceFile:"page.json",blockKey:"slot",componentId:"Example",version:"v1"}}/>);
 fireEvent.click(screen.getByText("Preview other"));
 expect(screen.getByText("Other v2")).toBeVisible();expect(screen.queryByText("Original")).toBeNull();
 fireEvent.click(screen.getByText("Cancel"));expect(screen.getByText("Original")).toBeVisible();
});


it("keeps the selector available when candidate props are incompatible",()=>{
 vi.stubEnv("MODE","versions");vi.spyOn(console,"error").mockImplementation(()=>{});
 applyVersionConfig({Example:"v1"});candidate.broken=true;
 const Original=createVersionedComponent<Record<string,never>>("Example",()=>({v1:{Component:()=> <p>Original</p>}}));
 render(<Original __placement={{sourceFile:"page.json",blockKey:"slot",componentId:"Example",version:"v1"}}/>);
 fireEvent.click(screen.getByText("Preview other"));
 expect(screen.getByRole("alert")).toBeVisible();
 fireEvent.click(screen.getByText("Cancel"));expect(screen.getByText("Original")).toBeVisible();
});
