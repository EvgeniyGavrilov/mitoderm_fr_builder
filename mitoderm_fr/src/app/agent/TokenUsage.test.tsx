import {render,screen} from "@testing-library/react";
import {expect,it} from "vitest";
import {ChatTokenUsage,contextPercent,type TokenUsage} from "./TokenUsage";

const usage:TokenUsage={
 total:{inputTokens:1000,cachedInputTokens:800,outputTokens:50,reasoningOutputTokens:10,totalTokens:1050},
 last:{inputTokens:400,cachedInputTokens:300,outputTokens:25,reasoningOutputTokens:5,totalTokens:425},modelContextWindow:500,
};

it("shows actual context pressure and reasoning without a request estimate",()=>{
 expect(contextPercent(usage)).toBe(85);
 render(<ChatTokenUsage usage={usage}/>);
 expect(screen.getByText(/Потрачено в чате/)).toHaveTextContent(/1\s050/);
 expect(screen.getByText(/Текущий контекст/)).toHaveTextContent(/425.*500.*85%/);
 expect(screen.getByText(/Последний вход/)).toHaveTextContent(/reasoning 5/);
 expect(screen.getByText(/Контекст заполнен/)).toHaveTextContent("85%");
 expect(screen.queryByText(/Следующий запрос/)).toBeNull();
});

it("handles a chat before the first usage notification",()=>{
 render(<ChatTokenUsage/>);
 expect(screen.getAllByText("нет данных")).toHaveLength(2);
});
