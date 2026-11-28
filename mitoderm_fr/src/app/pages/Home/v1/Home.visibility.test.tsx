import {act,fireEvent,render,screen} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {setHiddenPageBlocksVisible} from "@app/versioning/pageVisibility";
import {Home} from "./Home";

const hiddenComponent=vi.hoisted(()=>vi.fn(()=>null));
vi.mock("./components-list.json",()=>({default:[
 {key:"hidden-start",componentId:"Hidden",label:"Hidden start",props:{},hidden:true},
 {key:"visible",componentId:"Visible",label:"Visible",props:{text:"First"}},
 {key:"hidden-middle",componentId:"Hidden",label:"Hidden middle",props:{},hidden:true},
 {key:"explicit-visible",componentId:"Visible",label:"Explicit visible",props:{text:"Last"},hidden:false},
]}));
vi.mock("@app/components/registry",()=>({componentRegistry:{Hidden:hiddenComponent,Visible:({text,__placement}:{text:string;__placement:{sourceFile:string;blockKey:string}})=><section data-source={__placement.sourceFile} data-block={__placement.blockKey}>{text}</section>}}));
vi.mock("@i18n/i18n",()=>({useLang:()=>({t:(key:string)=>key})}));
vi.mock("@hooks/useDocumentMeta",()=>({useDocumentMeta:vi.fn()}));
vi.mock("@app/versioning/ComponentBuilder",()=>({COMPONENT_BUILDER_RULES:"rules",ComponentBuilder:({sourceFile,after,before}:{sourceFile:string;after:string;before?:string})=><div data-testid="insertion" data-source={sourceFile} data-after={after} data-before={before}/>}));
it("skips hidden blocks without mounting them and preserves visible order and physical insertion anchors",()=>{
 render(<Home/>);
 expect(hiddenComponent).not.toHaveBeenCalled();expect(screen.getByText("First")).toBeInTheDocument();expect(screen.getByText("Last")).toBeInTheDocument();
 expect(screen.getByText("First").compareDocumentPosition(screen.getByText("Last"))&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 const insertions=screen.getAllByTestId("insertion");expect(insertions).toHaveLength(2);
 expect(insertions[0]).toHaveAttribute("data-after","visible");expect(insertions[0]).toHaveAttribute("data-before","hidden-middle");
 expect(insertions[1]).toHaveAttribute("data-after","explicit-visible");
 for(const marker of insertions)expect(marker).toHaveAttribute("data-source","src/app/pages/Home/v1/components-list.json");
 expect(screen.getByText("First")).toHaveAttribute("data-source","src/app/pages/Home/v1/components-list.json");
 expect(screen.getByText("First")).toHaveAttribute("data-block","visible");
});

it("reveals configured hidden blocks from the routing control in the editor, not from Ctrl",()=>{
 vi.stubEnv("MODE","versions");
 try {
  render(<Home/>);
  expect(hiddenComponent).not.toHaveBeenCalled();
  fireEvent.keyDown(window,{key:"Control",ctrlKey:true});
  expect(hiddenComponent).not.toHaveBeenCalled();
  act(()=>setHiddenPageBlocksVisible(true));
  expect(hiddenComponent).toHaveBeenCalledTimes(2);
  expect(screen.getAllByTestId("insertion")).toHaveLength(4);
  act(()=>setHiddenPageBlocksVisible(false));
  expect(screen.getAllByTestId("insertion")).toHaveLength(2);
  fireEvent.keyUp(window,{key:"Control"});
 } finally { act(()=>setHiddenPageBlocksVisible(false));vi.unstubAllEnvs(); }
});
