import {render,screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {it,expect,vi} from "vitest";
import {FigmaPanel} from "./FigmaPanel";
import {MessageEditor} from "./MessageEditor";
const source={id:"figma_test",name:"Desktop",description:"Main",url:"https://figma.com/design/abc/Test?node-id=1-2",email:"me@example.com",connectionId:"figma_preview",options:{designContext:false,screenshot:false,metadata:true,variables:false}};
it("edits a saved source keeping its ID and deletes only after confirmation",async()=>{
 const request=vi.fn(async(path:string,body?:unknown)=>path.endsWith("/update")?{source:{...source,...body as object}}:path.endsWith("/delete")?{ok:true}:{status:"connected",email:"me@example.com"});
 const onUpdate=vi.fn(),onDelete=vi.fn(),onSource=vi.fn();const user=userEvent.setup();
 render(<FigmaPanel request={request} disabled={false} sources={[source]} onUpdate={onUpdate} onDelete={onDelete} onSource={onSource}/>);
 await user.click(screen.getByRole("button",{name:"Figma"}));
 await user.click(screen.getByRole("button",{name:"Макет: Desktop"}));
 const name=screen.getByLabelText("Название макета");await user.clear(name);await user.type(name,"Updated");
 await user.click(screen.getByRole("button",{name:"Сохранить макет"}));
 expect(request).toHaveBeenCalledWith("figma/sources/update",expect.objectContaining({id:source.id,name:"Updated"}));
 expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({id:source.id,name:"Updated"}));expect(onSource).not.toHaveBeenCalled();
 await user.click(screen.getByRole("button",{name:"Удалить макет"}));expect(onDelete).not.toHaveBeenCalled();
 await user.click(screen.getByRole("button",{name:"Подтвердить удаление"}));expect(request).toHaveBeenCalledWith("figma/sources/delete",{id:source.id});expect(onDelete).toHaveBeenCalledWith(source.id);
});
it("keeps missing Figma references as invalid chips instead of plain text",()=>{
 render(<MessageEditor value="Use [figma_deleted] twice [figma_deleted]" onChange={()=>{}} suggestions={[]} disabled={false}/>);
 const chips=screen.getByRole("textbox").querySelectorAll(".key-chip--invalid");expect(chips).toHaveLength(2);
 expect(chips[0]).toHaveAttribute("title","Источник Figma удалён или недоступен");
});

it("opens the form only after choosing plus and marks the chosen tile active",async()=>{
 const user=userEvent.setup();const request=vi.fn(async()=>({status:"connected",email:"me@example.com"}));
 render(<FigmaPanel request={request} disabled={false} sources={[source]}/>);
 await user.click(screen.getByRole("button",{name:"Figma"}));
 expect(screen.queryByLabelText("Название макета")).not.toBeInTheDocument();
 const add=screen.getByRole("button",{name:"Новый макет Figma"});expect(add).toHaveAttribute("aria-pressed","false");
 await user.click(add);expect(add).toHaveAttribute("aria-pressed","true");expect(screen.getByLabelText("Название макета")).toHaveValue("");
 const saved=screen.getByRole("button",{name:"Макет: Desktop"});await user.click(saved);
 expect(saved).toHaveAttribute("aria-pressed","true");expect(add).toHaveAttribute("aria-pressed","false");expect(screen.getByLabelText("Название макета")).toHaveValue("Desktop");
 await user.click(add);expect(screen.getByLabelText("Название макета")).toHaveValue("");expect(saved).toHaveAttribute("aria-pressed","false");
});
