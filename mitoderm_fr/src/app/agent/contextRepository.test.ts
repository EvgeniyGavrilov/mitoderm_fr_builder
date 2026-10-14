import { afterEach, expect, it, vi } from "vitest";
import { contextRepository } from "./contextRepository";
import { TOKEN_KEY } from "../auth/api";
afterEach(()=>vi.unstubAllGlobals());
it("loads and saves only through the authenticated Go endpoint", async()=>{
 localStorage.setItem(TOKEN_KEY,"test-jwt");
 const result={context:{componentId:"Footer",version:"v4",prompts:["RTL"]},revision:"r2"};
 const fetch=vi.fn(async()=>new Response(JSON.stringify(result)));vi.stubGlobal("fetch",fetch);
 const controller=new AbortController();
 await contextRepository.load("Footer","v4",controller.signal);
 await contextRepository.save("Footer","v4","r1",["RTL"],controller.signal);
 expect(fetch.mock.calls[1][0]).toBe("/ui-builder/components/agent-context?componentId=Footer&version=v4");
 const init=(fetch.mock.calls[1] as unknown as [string,RequestInit])[1];
 expect(init.method).toBe("PUT");expect(new Headers(init.headers).get("Authorization")).toBe("Bearer test-jwt");
 expect(JSON.parse(String(init.body))).toEqual({expectedRevision:"r1",prompts:["RTL"]});expect(init.signal).toBe(controller.signal);
});
it("reports conflicts without treating them as successful saves",async()=>{
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("stale",{status:409})));
 await expect(contextRepository.save("Footer","v4","old",[])).rejects.toThrow("другим редактором");
});
