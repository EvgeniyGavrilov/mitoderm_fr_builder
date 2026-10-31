import { renderHook, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import * as catalog from "@app/config/identityCatalog";
import { useNextVersion } from "./useNextVersion";

afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); });
function passport() {
 vi.spyOn(catalog,"getVersionIdentity").mockReturnValue({id:"Example",kind:"component",recommendedVersion:"v1",versions:["v1","v21"],nextVersionNumber:22});
}
it("keeps the passport version chip when the API fails or a request is pending",async()=>{
 passport();vi.stubGlobal("fetch",vi.fn(async()=>new Response("unavailable",{status:503})));
 const {result,rerender}=renderHook(({pending})=>useNextVersion({componentId:"Example",version:"v21"},true,pending),{initialProps:{pending:false}});
 expect(result.current.version).toBe("v22");
 await waitFor(()=>expect(result.current.error).toContain("unavailable"));
 expect(result.current.version).toBe("v22");
 rerender({pending:true});expect(result.current.version).toBe("v22");
});
it("refreshes on source version changes and never shows a number below the passport counter",async()=>{
 passport();const fetch=vi.fn(async()=>Response.json({nextVersion:"v3"}));vi.stubGlobal("fetch",fetch);
 const {result,rerender}=renderHook(({version})=>useNextVersion({componentId:"Example",version},true,false),{initialProps:{version:"v20"}});
 await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(1));expect(result.current.version).toBe("v22");
 rerender({version:"v21"});await waitFor(()=>expect(fetch).toHaveBeenCalledTimes(2));
});
it("does not carry a previous component's chip into a different context",async()=>{
 vi.spyOn(catalog,"getVersionIdentity").mockReturnValue(undefined);
 vi.stubGlobal("fetch",vi.fn(async(url:string)=>url.includes("Example")?Response.json({nextVersion:"v5"}):new Response("unavailable",{status:503})));
 const {result,rerender}=renderHook(({id})=>useNextVersion({componentId:id,version:"v1"},true,false),{initialProps:{id:"Example"}});
 await waitFor(()=>expect(result.current.version).toBe("v5"));
 rerender({id:"Other"});expect(result.current.version).toBeNull();
 await waitFor(()=>expect(result.current.error).toContain("unavailable"));
});
