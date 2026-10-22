import {render,screen} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {Home} from "./Home";

const hiddenComponent=vi.hoisted(()=>vi.fn(()=>null));
vi.mock("./Home/components-list.json",()=>({default:[
 {key:"hidden-start",componentId:"Hidden",label:"Hidden start",props:{},hidden:true},
 {key:"visible",componentId:"Visible",label:"Visible",props:{text:"First"}},
 {key:"hidden-middle",componentId:"Hidden",label:"Hidden middle",props:{},hidden:true},
 {key:"explicit-visible",componentId:"Visible",label:"Explicit visible",props:{text:"Last"},hidden:false},
]}));
vi.mock("@app/components/registry",()=>({componentRegistry:{Hidden:hiddenComponent,Visible:({text}:{text:string})=><section>{text}</section>}}));
vi.mock("@i18n/i18n",()=>({useLang:()=>({t:(key:string)=>key})}));
vi.mock("@hooks/useDocumentMeta",()=>({useDocumentMeta:vi.fn()}));
vi.mock("@app/versioning/ComponentBuilder",()=>({COMPONENT_BUILDER_RULES:"rules",ComponentBuilder:({after,before}:{after:string;before?:string})=><div data-testid="insertion" data-after={after} data-before={before}/>}));
it("skips hidden blocks without mounting them and preserves visible order and physical insertion anchors",()=>{
 render(<Home/>);
 expect(hiddenComponent).not.toHaveBeenCalled();expect(screen.getByText("First")).toBeInTheDocument();expect(screen.getByText("Last")).toBeInTheDocument();
 expect(screen.getByText("First").compareDocumentPosition(screen.getByText("Last"))&Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
 const insertions=screen.getAllByTestId("insertion");expect(insertions).toHaveLength(2);
 expect(insertions[0]).toHaveAttribute("data-after","visible");expect(insertions[0]).toHaveAttribute("data-before","hidden-middle");
 expect(insertions[1]).toHaveAttribute("data-after","explicit-visible");
});
