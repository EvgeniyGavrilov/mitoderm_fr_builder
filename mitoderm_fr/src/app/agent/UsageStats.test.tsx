import {fireEvent,render,screen,within} from "@testing-library/react";
import {expect,it,vi} from "vitest";
import {UsageStats} from "./UsageStats";
import type {TraceAction,UsageStep} from "./TokenUsage";

const breakdown=(input:number,cached:number,output:number,reasoning:number)=>({inputTokens:input,cachedInputTokens:cached,outputTokens:output,reasoningOutputTokens:reasoning,totalTokens:input+output});
const steps:UsageStep[]=[
 {responseId:"r1",turnId:"turn-one-long",timestamp:"2026-12-23T10:00:00Z",usage:breakdown(100,80,20,10),modelContextWindow:1000},
 {responseId:"r2",turnId:"turn-one-long",timestamp:"2026-12-23T10:02:00Z",usage:breakdown(400,100,40,20),modelContextWindow:1000},
];
const actions:TraceAction[]=[{itemId:"cmd1",turnId:"turn-one-long",timestamp:"2026-12-23T10:01:00Z",type:"commandExecution",title:"cat large.json",status:"completed",outputBytes:6000,durationMs:12}];

it("selects expensive points and shows tool output before the model call",()=>{
 const onCompact=vi.fn(),onNewChat=vi.fn();
 const usage={total:breakdown(500,180,60,30),last:breakdown(400,100,40,20),modelContextWindow:1000};
 render(<UsageStats usage={usage} steps={steps} actions={actions} disabled={false} onCompact={onCompact} onNewChat={onNewChat}/>);
 const trace=screen.getByLabelText("Трассировка вызова 2");
 expect(within(trace).getAllByText("cat large.json")).toHaveLength(2);
 expect(within(trace).getAllByText(/5,9 КБ/).length).toBeGreaterThan(0);
 expect(within(trace).getByText("+300")).toBeInTheDocument();
 expect(screen.getByRole("button",{name:/Самый дорогой/})).toHaveTextContent("шаг 2");
 fireEvent.click(screen.getByRole("button",{name:/Шаг 1 · turn-one/}));
 expect(screen.getByLabelText("Трассировка вызова 1")).toHaveTextContent("действий не записано");
 fireEvent.click(screen.getByRole("button",{name:/Самый дорогой/}));
 expect(screen.getByRole("button",{name:/Шаг 2 · turn-one/})).toHaveAttribute("aria-pressed","true");
 fireEvent.click(screen.getByRole("button",{name:"Сжать контекст"}));
 fireEvent.click(screen.getByRole("button",{name:"Новый чат"}));
 expect(onCompact).toHaveBeenCalledOnce();
 expect(onNewChat).toHaveBeenCalledOnce();
});

it("keeps context controls available before the first measured call",()=>{
 render(<UsageStats steps={[]} actions={[]} disabled={false} onCompact={vi.fn()} onNewChat={vi.fn()}/>);
 expect(screen.getByText(/Точки появятся/)).toBeInTheDocument();
 expect(screen.getByRole("button",{name:"Сжать контекст"})).toBeDisabled();
});
