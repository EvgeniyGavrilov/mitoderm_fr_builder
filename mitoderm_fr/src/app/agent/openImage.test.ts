import {it,expect,vi} from "vitest";
import {openImage} from "./openImage";
import {TOKEN_KEY} from "../auth/api";

it("fetches the saved image with JWT and opens its local blob instead of the original URL",async()=>{
 vi.useFakeTimers();localStorage.setItem(TOKEN_KEY,"test-token");
 const popup={opener:{},closed:false,location:{replace:vi.fn()},document:{title:"",body:{textContent:""}}};
 vi.spyOn(window,"open").mockReturnValue(popup as unknown as Window);
 const fetch=vi.fn(async(_url:string,_init?:RequestInit)=>new Response(new Blob(["png"],{type:"image/png"}),{headers:{"Content-Type":"image/png"}}));vi.stubGlobal("fetch",fetch);
 const create=Object.getOwnPropertyDescriptor(URL,"createObjectURL"),revoke=Object.getOwnPropertyDescriptor(URL,"revokeObjectURL");
 const revokeMock=vi.fn();Object.defineProperty(URL,"createObjectURL",{configurable:true,value:vi.fn(()=>"blob:local-image")});Object.defineProperty(URL,"revokeObjectURL",{configurable:true,value:revokeMock});
 try{
 await openImage("image_saved");
 expect(popup.opener).toBeNull();expect(fetch).toHaveBeenCalledWith("/ui-builder/agent/images/content?id=image_saved",expect.anything());
 expect(new Headers(fetch.mock.calls[0][1].headers).get("Authorization")).toBe("Bearer test-token");
 expect(popup.location.replace).toHaveBeenCalledWith("blob:local-image");
 vi.runAllTimers();expect(revokeMock).toHaveBeenCalledWith("blob:local-image");
 }finally{
 if(create)Object.defineProperty(URL,"createObjectURL",create);else Reflect.deleteProperty(URL,"createObjectURL");
 if(revoke)Object.defineProperty(URL,"revokeObjectURL",revoke);else Reflect.deleteProperty(URL,"revokeObjectURL");
 vi.useRealTimers();
 }
});
it("shows an error in the new window if the saved image no longer exists",async()=>{
 const popup={opener:null,closed:false,location:{replace:vi.fn()},document:{title:"",body:{textContent:""}}};vi.spyOn(window,"open").mockReturnValue(popup as unknown as Window);
 vi.stubGlobal("fetch",vi.fn(async()=>new Response("not found",{status:404})));
 await openImage("image_missing");expect(popup.location.replace).not.toHaveBeenCalled();expect(popup.document.body.textContent).toContain("недоступно");
});
