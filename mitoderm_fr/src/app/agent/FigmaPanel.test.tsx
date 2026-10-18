import {render,screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {it,expect,vi} from "vitest";
import {FigmaPanel} from "./FigmaPanel";
it("logs in, displays verified email and checks the entered link",async()=>{
 vi.spyOn(window,"open").mockReturnValue(null);
 const user=userEvent.setup();
 const request=vi.fn(async(path:string)=>path.endsWith("/login")?{status:"connecting",authUrl:"https://www.figma.com/oauth?state=test"}:path.endsWith("/check")?{status:"connected",email:"me@example.com",access:{url:"https://www.figma.com/design/abc/Test",accessible:true}}:{status:"connected",email:"me@example.com"});
 render(<FigmaPanel request={request} disabled={false}/>);
 expect(await screen.findByText("me@example.com")).toBeInTheDocument();
 await user.click(screen.getByRole("button",{name:"Войти в Figma"}));
 expect(await screen.findByRole("link",{name:"Открыть вход в Figma"})).toHaveAttribute("href","https://www.figma.com/oauth?state=test");
 await screen.findByText("me@example.com", {}, {timeout:4000});
 await user.type(screen.getByLabelText("Ссылка на макет Figma"),"https://www.figma.com/design/abc/Test");
 await user.click(screen.getByRole("button",{name:"Проверить доступ"}));
 expect(request).toHaveBeenCalledWith("figma/session/check",{url:"https://www.figma.com/design/abc/Test"});
 expect(await screen.findByText(/Доступ подтвержден/)).toBeInTheDocument();
});
it("keeps a failed check distinct from confirmed access",async()=>{
 const request=vi.fn(async(path:string)=>{if(path.endsWith("/check"))throw new Error("Не удалось проверить доступ");return {status:"connected",email:"me@example.com"};});
 render(<FigmaPanel request={request} disabled={false}/>);await screen.findByText("me@example.com");const user=userEvent.setup();
 await user.type(screen.getByLabelText("Ссылка на макет Figma"),"https://www.figma.com/design/abc/Test");await user.click(screen.getByRole("button",{name:"Проверить доступ"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось проверить доступ");expect(screen.queryByText(/Доступ подтвержден/)).not.toBeInTheDocument();
});
