import { useEffect, useId, useState } from "react";
import { Bot, Check, ExternalLink, FileText } from "lucide-react";
import { Link } from "react-router";
import { editorFetch } from "@app/auth/api";
import type { RouteTreeNode } from "./model";
import { pageRegistry } from "./pageRegistry";
import { getVersionIdentity } from "@app/config/identityCatalog";
import { acceptRouteAssignments, findRoute, previewRoute } from "./assignments";

// Селекты меняют черновик. Только confirm сохраняет назначение через Go.
export function RoutePageSlot({node,version,onNavigate}:{node:RouteTreeNode;version?:string;onNavigate:()=>void}){
 const id=useId();
 useEffect(()=>()=>previewRoute(node.id,null),[node.id]);
 const currentVersion=node.version??version??"";
 const [pageId,setPageId]=useState(node.pageId??"");
 const [draftVersion,setVersion]=useState(currentVersion);
 const [busy,setBusy]=useState(false);
 const [error,setError]=useState("");
 useEffect(()=>{setPageId(node.pageId??"");setVersion(currentVersion);setError("");},[node.pageId,currentVersion]);
 const identity=getVersionIdentity(pageId);
 const versions=identity?.versions??[];
 const dirty=pageId!==(node.pageId??"") || draftVersion!==currentVersion;
 async function save(){
  setBusy(true);setError("");
  try{
   const response=await editorFetch("/ui-builder/routes");if(!response.ok)throw new Error(await response.text());
   const snapshot=await response.json();const current=findRoute(snapshot.routes,node.id);
   if(current?.pageId!==node.pageId || (current.version??version)!==currentVersion)throw new Error("Маршрут изменился. Откройте карточку заново.");
   const saved=await editorFetch("/ui-builder/routes/page",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({routeId:node.id,pageId,version:draftVersion,expectedRevision:snapshot.revision})});
   if(!saved.ok)throw new Error(await saved.text());
   acceptRouteAssignments((await saved.json()).routes);previewRoute(node.id,null);
  }catch(cause){setError(cause instanceof Error?cause.message:String(cause));}
  finally{setBusy(false);}
 }
 return <div className="routing-map-page" data-page-id={node.pageId}>
  <div className="routing-map-page-current">
   <FileText size={16} aria-hidden="true"/>
   <label htmlFor={id} className="routing-map-page-kind">Page</label>
   <div className="routing-map-page-name"><select id={id} aria-label={`Page для path ${node.id}`} value={pageId} disabled={busy} onChange={event=>{
    const next=event.target.value;const version=getVersionIdentity(next)?.recommendedVersion??"";setPageId(next);setVersion(version);previewRoute(node.id,{pageId:next,version});setError("");
   }}>
    {!node.pageId&&<option value="" disabled>Не назначена</option>}
    {Object.keys(pageRegistry).sort().map(page=><option key={page} value={page}>{page}</option>)}
   </select></div>
   {pageId&&<select className="routing-map-version" aria-label={`Версия Page для path ${node.id}`} value={draftVersion} disabled={busy} onChange={event=>{setVersion(event.target.value);previewRoute(node.id,{pageId,version:event.target.value});}}>
    {versions.map(version=><option key={version} value={version}>{version}</option>)}
   </select>}
   {node.pageId&&<button type="button" className="routing-map-edit focus-ring" aria-label={`Открыть чат агента для ${node.pageId}`} disabled={busy||dirty} title={dirty?"Сначала сохраните назначение":"Открыть чат агента"} onClick={()=>{
    onNavigate();window.dispatchEvent(new CustomEvent("mitoderm-agent-open",{detail:{kind:"page",entityId:node.pageId,version:currentVersion,routeOwner:{routeId:node.id}}}));
   }}><Bot size={17} aria-hidden="true"/></button>}
   {node.pageId&&!/[:*?]/.test(node.url)&&<Link to={node.url} onClick={onNavigate} className="routing-map-edit focus-ring" aria-label={node.pageId} title="Открыть текущую страницу"><ExternalLink size={16} aria-hidden="true"/></Link>}
  </div>
  {dirty&&<button type="button" className="routing-map-edit focus-ring" aria-label="Сохранить назначение Page" disabled={busy||!draftVersion} onClick={()=>void save()}><Check size={18} aria-hidden="true"/> Confirm</button>}
  {error&&<p role="alert">{error}</p>}
 </div>;
}
