import {render,screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {it,expect,vi} from "vitest";
import {ImagesPanel} from "./ImagesPanel";
it("adds a URL image and passes its persisted function ID to the chat",async()=>{
 const source={id:"image_abc",name:"Reference",description:"Layout",url:"https://example.com/a.png"};const onSource=vi.fn();const request=vi.fn(async()=>({source}));const user=userEvent.setup();
 render(<ImagesPanel sources={[]} request={request} onSource={onSource} onDelete={vi.fn()} disabled={false}/>);
 await user.click(screen.getByRole("button",{name:"Изображения"}));expect(screen.queryByLabelText("Название изображения")).toBeNull();
 await user.click(screen.getByRole("button",{name:"Новое изображение"}));
 await user.type(screen.getByLabelText("Название изображения"),source.name);await user.type(screen.getByLabelText("Описание изображения"),source.description);await user.type(screen.getByLabelText("Ссылка на изображение"),source.url);
 await user.click(screen.getByRole("button",{name:"Сохранить и добавить"}));
 expect(request).toHaveBeenCalledWith("images",expect.objectContaining({name:source.name,url:source.url}));expect(onSource).toHaveBeenCalledWith(source);
});
it("uploads a local file and keeps the form if the server rejects it",async()=>{
 const request=vi.fn(async()=>{throw new Error("Неверная картинка")});const onSource=vi.fn();const user=userEvent.setup();
 render(<ImagesPanel sources={[]} request={request} onSource={onSource} onDelete={vi.fn()} disabled={false}/>);
 await user.click(screen.getByRole("button",{name:"Изображения"}));await user.click(screen.getByRole("button",{name:"Новое изображение"}));
 await user.type(screen.getByLabelText("Название изображения"),"Local");await user.upload(screen.getByLabelText("Файл изображения"),new File(["png"],"photo.png",{type:"image/png"}));await user.click(screen.getByRole("button",{name:"Сохранить и добавить"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Неверная картинка");expect(onSource).not.toHaveBeenCalled();expect(request).toHaveBeenCalledWith("images",expect.objectContaining({data:expect.any(String)}));
});
it("accepts files above the old limit and rejects files larger than 50 MiB",async()=>{
 const request=vi.fn(async()=>({source:{id:"image_large",name:"Large",description:""}}));const user=userEvent.setup();
 render(<ImagesPanel sources={[]} request={request} onSource={vi.fn()} onDelete={vi.fn()} disabled={false}/>);
 await user.click(screen.getByRole("button",{name:"Изображения"}));await user.click(screen.getByRole("button",{name:"Новое изображение"}));
 await user.type(screen.getByLabelText("Название изображения"),"Large");
 const tooBig=new File(["png"],"huge.png",{type:"image/png"});Object.defineProperty(tooBig,"size",{value:50*1024*1024+1});
 await user.upload(screen.getByLabelText("Файл изображения"),tooBig);await user.click(screen.getByRole("button",{name:"Сохранить и добавить"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("50 МБ");expect(request).not.toHaveBeenCalled();
 const allowed=new File(["png"],"large.png",{type:"image/png"});Object.defineProperty(allowed,"size",{value:50*1024*1024});
 await user.upload(screen.getByLabelText("Файл изображения"),allowed);await user.click(screen.getByRole("button",{name:"Сохранить и добавить"}));
 expect(request).toHaveBeenCalledWith("images",expect.objectContaining({name:"Large",data:expect.any(String)}));
});
it("keeps the saved chip selected if deletion fails and removes it only after confirmation",async()=>{
 const source={id:"image_saved",name:"Keep",description:"Reference"};const onDelete=vi.fn();let fail=true;
 const request=vi.fn(async()=>{if(fail)throw new Error("Не удалось удалить файл");return {ok:true};});const user=userEvent.setup();
 render(<ImagesPanel sources={[source]} request={request} onSource={vi.fn()} onDelete={onDelete} disabled={false}/>);
 await user.click(screen.getByRole("button",{name:"Изображения"}));await user.click(screen.getByRole("button",{name:"Изображение: Keep"}));
 await user.click(screen.getByRole("button",{name:"Удалить изображение"}));await user.click(screen.getByRole("button",{name:"Отмена"}));expect(request).not.toHaveBeenCalled();
 await user.click(screen.getByRole("button",{name:"Удалить изображение"}));await user.click(screen.getByRole("button",{name:"Подтвердить удаление изображения"}));
 expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось удалить файл");expect(onDelete).not.toHaveBeenCalled();expect(screen.getByRole("button",{name:"Изображение: Keep"})).toHaveAttribute("aria-pressed","true");
 fail=false;await user.click(screen.getByRole("button",{name:"Подтвердить удаление изображения"}));expect(onDelete).toHaveBeenCalledWith(source.id);expect(screen.queryByRole("button",{name:"Удалить изображение"})).toBeNull();
});
