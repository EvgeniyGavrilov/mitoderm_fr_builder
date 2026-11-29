import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { FigmaMakeTransfer } from "./FigmaMakeTransfer";
import type { FigmaTransferTransport, ImportTree } from "./types";

const tree: ImportTree = { importId: "i_test", revision: "hash", hash: "hash", format: "zip", warnings: ["Зависимость отсутствует в приложении: next"], nodes: [
 { id: "root", path: "src", name: "src", kind: "directory", size: 0, text: false, componentCandidate: false },
 { id: "card", parentId: "root", path: "src/Card.tsx", name: "Card.tsx", kind: "file", size: 20, text: true, componentCandidate: true },
] };
function transport(): FigmaTransferTransport { return {
 createPreview: vi.fn(async () => ({previewId:'p_test',html:'<p>Preview</p>',dependencies:[],diagnostics:[]})),
 registerProject: vi.fn(async input => ({projectId:'p_source',revision:'project-revision',name:input.name,url:input.url,origin:'http://localhost:3000',importId:input.importId,sourceRevision:'source-revision',runtimeMode:'external',createdAt:'2026-11-29T12:00:00Z'})),
 listProjects: vi.fn(async () => []),
 captureElement: vi.fn(async input => ({schemaVersion:1,snapshotId:'s_test',revision:'snapshot-revision',projectId:input.projectId,sourceRevision:'source-revision',page:{url:'http://localhost:3000/en',selector:input.selector,capturedAt:'2026-11-29T12:00:00Z'},viewport:{width:1200,height:900,deviceScaleFactor:1},bounds:{x:0,y:0,width:320,height:200},html:'<!doctype html><main>Snapshot</main>',referencePng:'data:image/png;base64,iVBORw0KGgo=',diagnostics:[],stats:{nodes:1,resources:0,resourceBytes:0}})),
 uploadArchive: vi.fn(async () => tree), uploadFolder: vi.fn(async () => ({ ...tree, format: "folder" })),
 loadTree: vi.fn(async () => tree), loadSource: vi.fn(async () => ({ nodeId: "card", path: "src/Card.tsx", content: "<script>untrusted()</script>", mediaType: "text/plain; charset=utf-8" })),
}; }
it("uploads a ZIP, shows warnings and safely reads a selected source", async () => {
 const api = transport(); render(<FigmaMakeTransfer transport={api} />);
 const zip = new File(["zip"], "design.zip", { type: "application/zip" });
 fireEvent.change(screen.getByLabelText("Выбрать ZIP"), { target: { files: [zip] } });
 expect(await screen.findByText("Зависимость отсутствует в приложении: next")).toBeInTheDocument();
 fireEvent.click(screen.getByRole("button", { name: "Card.tsx" }));
 expect(await screen.findByText("<script>untrusted()</script>")).toBeInTheDocument();
 expect(document.querySelector(".figma-transfer script")).toBeNull();
 expect(api.uploadArchive).toHaveBeenCalledWith(zip, expect.any(AbortSignal));
 expect(api.loadSource).toHaveBeenCalledWith("i_test", "card", expect.any(AbortSignal));
});
it("uploads a folder without requiring a filesystem path", async () => {
 const api=transport();render(<FigmaMakeTransfer transport={api} />);
 const file=new File(["source"],"Card.tsx");Object.defineProperty(file,"webkitRelativePath",{value:"design/src/Card.tsx"});
 fireEvent.change(screen.getByLabelText("Выбрать папку"),{target:{files:[file]}});
 await waitFor(()=>expect(api.uploadFolder).toHaveBeenCalledWith([file],expect.any(AbortSignal)));
 expect(await screen.findByRole("button",{name:"Card.tsx"})).toBeInTheDocument();
});
it("keeps failures visible and supports retry", async () => {
 const api=transport();vi.mocked(api.uploadArchive).mockRejectedValueOnce(new Error("Сервис недоступен"));
 render(<FigmaMakeTransfer transport={api} />);fireEvent.change(screen.getByLabelText("Выбрать ZIP"),{target:{files:[new File(["zip"],"design.zip")]}});
 expect(await screen.findByRole("alert")).toHaveTextContent("Сервис недоступен");fireEvent.click(screen.getByRole("button",{name:"Повторить"}));
 expect(await screen.findByRole("button",{name:"Card.tsx"})).toBeInTheDocument();
});
it("aborts a pending upload and ignores its late response", async () => {
 const api=transport();let finish!: (value:ImportTree)=>void;vi.mocked(api.uploadArchive).mockImplementation(()=>new Promise(resolve=>{finish=resolve}));
 render(<FigmaMakeTransfer transport={api} />);fireEvent.change(screen.getByLabelText("Выбрать ZIP"),{target:{files:[new File(["zip"],"design.zip")]}});
 fireEvent.click(screen.getByRole("button",{name:"Отменить загрузку"}));
 expect(vi.mocked(api.uploadArchive).mock.calls[0][1]?.aborted).toBe(true);
 await act(async()=>finish(tree));expect(screen.queryByRole("button",{name:"Card.tsx"})).toBeNull();
});
