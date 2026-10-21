import {render,screen,fireEvent} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {useState} from "react";
import {expect,it,vi} from "vitest";
import {MessageEditor,expandMessageKeys} from "./MessageEditor";
it("inserts an atomic chip and preserves its key in the value",async()=>{
 function App(){const[value,setValue]=useState("Hello ");return <><MessageEditor value={value} onChange={setValue} suggestions={[{id:"rule",label:"Use Tailwind"}]} disabled={false}/><output data-testid="value">{value}</output></>}
 render(<App/>);const user=userEvent.setup();
 await user.click(screen.getByRole("button",{name:"Use Tailwind"}));
 expect(screen.getByTestId("value")).toHaveTextContent("Hello [rule]");
 const editor=screen.getByRole("textbox",{name:"Запрос Codex"});expect(editor.querySelector('[data-template-key="rule"]')).toHaveAttribute("contenteditable","false");
 fireEvent.keyDown(editor,{key:"Backspace"});expect(screen.getByTestId("value").textContent).toBe("Hello ");
});
it("keeps Enter as a newline and disables editing and insertion",()=>{
 function App(){const[value,setValue]=useState("Text");return <MessageEditor value={value} onChange={setValue} suggestions={[]} disabled={false}/>}
 const {rerender}=render(<App/>);const editor=screen.getByRole("textbox",{name:"Запрос Codex"});fireEvent.keyDown(editor,{key:"Enter"});expect(editor.textContent).toBe("Text\n");
 rerender(<MessageEditor value="Text" onChange={()=>{}} suggestions={[{id:"a",label:"Rule"}]} disabled/>);
 expect(screen.getByRole("textbox")).toHaveAttribute("contenteditable","false");expect(screen.getByRole("button",{name:"Rule"})).toBeDisabled();
});
it("expands known text keys without interpreting inserted text again",()=>{
 expect(expandMessageKeys("[a] [a] [unknown]",[{id:"a",label:"Use [unknown]"}])).toBe("Use [unknown] Use [unknown] [unknown]");
});
it("rejects insertion beyond the message limit without losing the draft",async()=>{
 const value="x".repeat(12000);
 function App(){const[text,setText]=useState(value);return <MessageEditor value={text} onChange={setText} suggestions={[{id:"a",label:"Rule"}]} disabled={false}/>}
 render(<App/>);await userEvent.setup().click(screen.getByRole("button",{name:"Rule"}));
 expect(screen.getByRole("textbox").textContent).toBe(value);
});
it("restores an atomic chip with Undo and accepts an external reset",async()=>{
 function App(){const[text,setText]=useState("");return <><MessageEditor value={text} onChange={setText} suggestions={[{id:"a",label:"Rule"}]} disabled={false}/><button onClick={()=>setText("")}>Reset</button></>}
 render(<App/>);const user=userEvent.setup();await user.click(screen.getByRole("button",{name:"Rule"}));
 const editor=screen.getByRole("textbox");fireEvent.keyDown(editor,{key:"Backspace"});expect(editor.textContent).toBe("");
 fireEvent.keyDown(editor,{key:"z",ctrlKey:true});expect(editor.querySelector('[data-template-key="a"]')).toHaveTextContent("Rule");
 await user.click(screen.getByRole("button",{name:"Reset"}));expect(editor.textContent).toBe("");
});

it("opens Figma chips from the draft and suggestions on right click without changing text",()=>{
 const open=vi.spyOn(window,"open").mockReturnValue(null);const onChange=vi.fn();
 const url="https://www.figma.com/design/abc/Test?node-id=1-2";
 render(<MessageEditor value="[figma_a] [rule] [figma_deleted]" onChange={onChange} suggestions={[{id:"figma_a",label:"Design",url},{id:"rule",label:"Rule"}]} disabled={false}/>);
 const editor=screen.getByRole("textbox");
 expect(fireEvent.contextMenu(editor.querySelector('[data-template-key="figma_a"]')!)).toBe(false);
 expect(open).toHaveBeenCalledWith(url,"_blank","noopener,noreferrer");
 fireEvent.contextMenu(screen.getByRole("button",{name:"Design"}));expect(open).toHaveBeenCalledTimes(2);
 expect(fireEvent.contextMenu(editor.querySelector('[data-template-key="rule"]')!)).toBe(true);
 expect(fireEvent.contextMenu(editor.querySelector('[data-template-key="figma_deleted"]')!)).toBe(true);
 expect(open).toHaveBeenCalledTimes(2);expect(onChange).not.toHaveBeenCalled();open.mockRestore();
});
it("does not open untrusted chip URLs",()=>{
 const open=vi.spyOn(window,"open").mockReturnValue(null);
 const {rerender}=render(<MessageEditor value="[figma_a]" onChange={()=>{}} suggestions={[{id:"figma_a",label:"Design",url:"javascript:alert(1)"}]} disabled={false}/>);
 for(const url of ["javascript:alert(1)","https://figma.com.evil.test/file","https://user:password@figma.com/file"]){
 rerender(<MessageEditor value="[figma_a]" onChange={()=>{}} suggestions={[{id:"figma_a",label:"Design",url}]} disabled={false}/>);
 fireEvent.contextMenu(screen.getByRole("button",{name:"Design"}));
 }
 expect(open).not.toHaveBeenCalled();open.mockRestore();
});

it("opens a saved image on right click and leaves deleted image chips inactive",()=>{
 const openImage=vi.fn();
 render(<MessageEditor value="[image_saved] [image_deleted]" onChange={()=>{}} suggestions={[{id:"image_saved",label:"Photo"}]} disabled={false} onOpenImage={openImage}/>);
 const editor=screen.getByRole("textbox");
 expect(fireEvent.contextMenu(editor.querySelector('[data-template-key="image_saved"]')!)).toBe(false);
 expect(openImage).toHaveBeenCalledWith("image_saved");
 fireEvent.contextMenu(screen.getByRole("button",{name:"Photo"}));expect(openImage).toHaveBeenCalledTimes(2);
 expect(fireEvent.contextMenu(editor.querySelector('[data-template-key="image_deleted"]')!)).toBe(true);
 expect(openImage).toHaveBeenCalledTimes(2);
});
