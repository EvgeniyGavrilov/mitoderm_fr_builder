import {render,screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {it,expect,vi} from "vitest";
import {FigmaPanel} from "./FigmaPanel";
it("adds a named mockup with selected options without executing data tools",async()=>{
 const onSource=vi.fn();
 const request=vi.fn(async(path:string)=>path==="figma/sources"?{source:{id:"figma_a",name:"Desktop",description:"Main layout",url:"https://www.figma.com/design/abc/Test",email:"me@example.com",connectionId:"figma_preview",options:{designContext:true,screenshot:true,metadata:false,variables:false}}}:{status:"connected",email:"me@example.com"});
 render(<FigmaPanel request={request} disabled={false} onSource={onSource}/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Figma"}));await screen.findByText("me@example.com");
 await user.click(screen.getByRole("button",{name:"Новый макет Figma"}));
 await user.type(screen.getByLabelText("Название макета"),"Desktop");await user.type(screen.getByLabelText("Описание макета"),"Main layout");await user.type(screen.getByLabelText("Ссылка на макет Figma"),"https://www.figma.com/design/abc/Test");
 await user.click(screen.getByRole("button",{name:"Добавить в контекст"}));
 expect(request).toHaveBeenCalledWith("figma/sources",{name:"Desktop",description:"Main layout",url:"https://www.figma.com/design/abc/Test",options:{designContext:true,screenshot:true,metadata:false,variables:false}});
 expect(onSource).toHaveBeenCalledWith(expect.objectContaining({id:"figma_a",name:"Desktop"}));
});
it("retains OAuth login and offers the returned link when popup is blocked",async()=>{
 vi.spyOn(window,"open").mockReturnValue(null);
 const request=vi.fn(async(path:string)=>path.endsWith("/login")?{status:"connecting",authUrl:"https://www.figma.com/oauth?state=test"}:{status:"notConnected"});
 render(<FigmaPanel request={request} disabled={false}/>);await userEvent.setup().click(screen.getByRole("button",{name:"Figma"}));await userEvent.setup().click(screen.getByRole("button",{name:"Войти в Figma"}));
 expect(await screen.findByRole("link",{name:"Открыть вход в Figma"})).toHaveAttribute("href","https://www.figma.com/oauth?state=test");
});
it("retains source fields and does not add a chip if access fails",async()=>{
 const onSource=vi.fn();const request=vi.fn(async(path:string)=>{if(path==="figma/sources")throw new Error("Доступ не подтвержден");return {status:"connected",email:"me@example.com"};});
 render(<FigmaPanel request={request} disabled={false} onSource={onSource}/>);await userEvent.setup().click(screen.getByRole("button",{name:"Figma"}));await screen.findByText("me@example.com");const user=userEvent.setup();
 await user.click(screen.getByRole("button",{name:"Новый макет Figma"}));
 await user.type(screen.getByLabelText("Название макета"),"Desktop");await user.type(screen.getByLabelText("Описание макета"),"Main layout");await user.type(screen.getByLabelText("Ссылка на макет Figma"),"https://www.figma.com/design/abc/Test?node-id=1-2");await user.click(screen.getByRole("button",{name:"Добавить в контекст"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Доступ не подтвержден");expect(onSource).not.toHaveBeenCalled();expect(screen.getByLabelText("Описание макета")).toHaveValue("Main layout");
});
