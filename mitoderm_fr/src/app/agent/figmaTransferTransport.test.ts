import { afterEach, expect, it, vi } from "vitest";
import { TOKEN_KEY } from "../auth/api";
import { figmaTransferTransport } from "./figmaTransferTransport";
const tree = { importId: "i_test", revision: "hash", hash: "hash", format: "folder", nodes: [], warnings: [] };
afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });
it("uploads archive and relative folder paths with editor JWT and AbortSignal", async () => {
 localStorage.setItem(TOKEN_KEY,"editor-jwt");const fetch=vi.fn(async()=>new Response(JSON.stringify(tree)));vi.stubGlobal("fetch",fetch);
 const signal=new AbortController().signal;const file=new File(["source"],"Card.tsx");Object.defineProperty(file,"webkitRelativePath",{value:"design/src/Card.tsx"});
 await figmaTransferTransport.uploadFolder([file],signal);
 const [url,options]=fetch.mock.calls[0];expect(url).toBe("/ui-builder/figma-transfer/v1/imports");
 expect(options.signal).toBe(signal);expect(new Headers(options.headers).get("Authorization")).toBe("Bearer editor-jwt");expect(new Headers(options.headers).has("Content-Type")).toBe(false);
 expect(options.body.get("file:design/src/Card.tsx").name).toBe("Card.tsx");
 await figmaTransferTransport.uploadArchive(new File(["zip"],"design.zip"));expect(fetch.mock.calls[1][1].body.has("archive")).toBe(true);
});
it("rejects server errors, malformed snapshots and invalid folder paths", async () => {
 const fetch=vi.fn(async()=>new Response(JSON.stringify({error:{message:"Сервис не настроен"}}),{status:503}));vi.stubGlobal("fetch",fetch);
 await expect(figmaTransferTransport.loadTree("i_test")).rejects.toThrow("Сервис не настроен");
 fetch.mockImplementation(async()=>new Response(JSON.stringify({nodes:[]})));await expect(figmaTransferTransport.loadTree("i_test")).rejects.toThrow("некорректный");
 const file=new File(["source"],"Card.tsx");Object.defineProperty(file,"webkitRelativePath",{value:"../escape.ts"});
 await expect(figmaTransferTransport.uploadFolder([file])).rejects.toThrow("путь");
});

it("creates preview with JSON props and validates the returned document", async () => {
 const snapshot={previewId:'p_test',html:'<!doctype html><p>preview</p>',dependencies:['Card.tsx'],diagnostics:[]};
 const fetch=vi.fn(async()=>new Response(JSON.stringify(snapshot)));vi.stubGlobal('fetch',fetch);
 const input={nodeId:'card',exportName:'default',props:{accent:'gold'},imageNodeId:'image'};const signal=new AbortController().signal;
 await expect(figmaTransferTransport.createPreview('i_test',input,signal)).resolves.toEqual(snapshot);
 expect(fetch).toHaveBeenCalledWith('/ui-builder/figma-transfer/v1/imports/i_test/previews',expect.objectContaining({method:'POST',body:JSON.stringify(input),signal}));
 expect(new Headers(fetch.mock.calls[0][1].headers).get('Content-Type')).toBe('application/json');
 fetch.mockImplementation(async()=>new Response(JSON.stringify({...snapshot,dependencies:null})));
 await expect(figmaTransferTransport.createPreview('i_test',input)).rejects.toThrow('некорректное preview');
});

it("registers a project and captures a validated immutable element snapshot", async () => {
 localStorage.setItem(TOKEN_KEY,"editor-jwt");
 const project={projectId:'p_source',revision:'project-revision',name:'Source',url:'http://localhost:3000/en',origin:'http://localhost:3000',importId:'i_test',sourceRevision:'source-revision',runtimeMode:'external',createdAt:'2026-11-29T12:00:00Z'};
 const captured={schemaVersion:1,snapshotId:'s_test',revision:'snapshot-revision',projectId:'p_source',sourceRevision:'source-revision',page:{url:project.url,selector:'main',capturedAt:project.createdAt},viewport:{width:1200,height:900,deviceScaleFactor:1},bounds:{x:0,y:0,width:320,height:200},html:'<!doctype html><main>Snapshot</main>',referencePng:'data:image/png;base64,iVBORw0KGgo=',diagnostics:[],stats:{nodes:1,resources:0,resourceBytes:0}};
 const fetch=vi.fn(async()=>new Response(JSON.stringify(project)));vi.stubGlobal('fetch',fetch);
 await expect(figmaTransferTransport.registerProject({name:'Source',url:project.url,importId:'i_test',clientOperationId:'project-operation'})).resolves.toEqual(project);
 expect(fetch.mock.calls[0][0]).toBe('/ui-builder/figma-transfer/v1/projects');
 fetch.mockImplementation(async()=>new Response(JSON.stringify(captured)));
 await expect(figmaTransferTransport.captureElement({projectId:'p_source',selector:'main',clientOperationId:'capture-operation'})).resolves.toEqual(captured);
 expect(fetch.mock.calls[1][0]).toBe('/ui-builder/figma-transfer/v1/captures');
 expect(new Headers(fetch.mock.calls[1][1].headers).get('Authorization')).toBe('Bearer editor-jwt');
 fetch.mockImplementation(async()=>new Response(JSON.stringify({...captured,diagnostics:null})));
 await expect(figmaTransferTransport.captureElement({projectId:'p_source',selector:'main',clientOperationId:'capture-operation'})).rejects.toThrow('некорректный HTML-снимок');
});

it("loads registered projects for automatic source-revision matching", async () => {
 localStorage.setItem(TOKEN_KEY,"editor-jwt");
 const project={projectId:'p_source',revision:'project-revision',name:'Source',url:'http://127.0.0.1:43117/en',origin:'http://127.0.0.1:43117',importId:'i_test',sourceRevision:'source-revision',runtimeMode:'external',createdAt:'2026-11-29T12:00:00Z'};
 const fetch=vi.fn(async()=>new Response(JSON.stringify({projects:[project]})));vi.stubGlobal('fetch',fetch);
 const signal=new AbortController().signal;
 await expect(figmaTransferTransport.listProjects(signal)).resolves.toEqual([project]);
 expect(fetch).toHaveBeenCalledWith('/ui-builder/figma-transfer/v1/projects',expect.objectContaining({signal}));
 fetch.mockImplementation(async()=>new Response(JSON.stringify({projects:[null]})));
 await expect(figmaTransferTransport.listProjects()).rejects.toThrow('некорректную регистрацию');
});
