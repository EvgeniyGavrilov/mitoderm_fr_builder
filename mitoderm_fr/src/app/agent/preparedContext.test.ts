import { expect, it } from "vitest";
import { createRequestContext } from "./RequestContext";
import { resumePreparedContext } from "./preparedContext";
it('keeps a newly selected scene object when resuming an existing component draft', () => {
 const source = createRequestContext({componentId:'Example',version:'v2'});
 const target = {...source, version:'v3', componentPath:'Example/v3', preparedVersion:{operationId:'op',sourceVersion:'v2'}};
 const sceneObject = {componentId:'Example',version:'v2',sourceFile:'scene.json',sceneId:'Example/v2/s1',objectId:'asset-label',name:'Label',channels:[]};
 expect(resumePreparedContext({...source,sceneObject},target)).toMatchObject({...target,sceneObject});
});
it("restores the stopped target for the same source placement, not a neighbouring one",()=>{
 const owner={sourceFile:"page.json",blockKey:"first"};
 const source=createRequestContext({componentId:"Example",version:"v2",owner});
 const target={...source,version:"v3",componentPath:"Example/v3",preparedVersion:{operationId:"op",sourceVersion:"v2"}};
 expect(resumePreparedContext(source,target)).toBe(target);
 const other=createRequestContext({componentId:"Example",version:"v2",owner:{...owner,blockKey:"second"}});
 expect(resumePreparedContext(other,target)).toBe(other);
});
it("restores a page draft only for the same route",()=>{
 const source=createRequestContext({kind:"page",entityId:"Home",version:"v1",routeOwner:{routeId:"home"}});
 const target={...source,version:"v2",entityPath:"Home/v2",preparedVersion:{operationId:"op",sourceVersion:"v1"}};
 expect(resumePreparedContext(source,target)).toBe(target);
 const other={...source,routeOwner:{routeId:"other"}};
 expect(resumePreparedContext(other,target)).toBe(other);
});

it("restores an active draft when opening the general chat without an explicit selection",()=>{
 const source=createRequestContext({componentId:"Example",version:"v2"});
 const target={...source,version:"v3",componentPath:"Example/v3",preparedVersion:{operationId:"op",sourceVersion:"v2"}};
 expect(resumePreparedContext(null,target)).toBe(target);
 expect(resumePreparedContext(null,source)).toBeNull();
});
