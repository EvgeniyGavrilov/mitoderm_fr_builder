import { expect, it } from "vitest";
import { copyVersionAction } from "./versionAction";

it("creates an explicit function action only when its chip is included", () => {
 const context={componentId:"Example",version:"v2"};
 expect(copyVersionAction("task",context,"operation")).toBeUndefined();
 expect(copyVersionAction("[copy_version] task [copy_version]",context,"operation")).toEqual({operationId:"operation",componentId:"Example",sourceVersion:"v2"});
 expect(copyVersionAction("[copy_version] task",context,"operation")).toEqual(copyVersionAction("[copy_version] retry",context,"operation"));
 expect(()=>copyVersionAction("[copy_version]",null,"operation")).toThrow();
});

it("builds a typed page copy action without a component id",()=>{
 expect(copyVersionAction("[copy_version] task",{kind:"page",entityId:"Home",version:"v1"},"operation")).toEqual({operationId:"operation",kind:"page",entityId:"Home",sourceVersion:"v1"});
});
