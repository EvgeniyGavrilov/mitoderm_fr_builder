import { ComponentModuleStore, type ComponentModule } from "@app/components/moduleStore";
import type { ComponentType } from "react";
const identities=import.meta.glob<{id:string}>("../pages/*/identity.json",{eager:true,import:"default"});
const pages=import.meta.glob<Record<string,unknown>>("../pages/*/index.ts",{eager:true});
const modules=Object.fromEntries(Object.entries(pages).map(([path,module])=>[path,{get Component(){return module.Page;},getVersions:()=> (module.getVersions as ()=>string[])()}])) as Record<string,ComponentModule>;
const store:ComponentModuleStore=import.meta.hot?.data?.pageStore??new ComponentModuleStore();
Object.setPrototypeOf(store,ComponentModuleStore.prototype);
store.update(Object.fromEntries(Object.entries(identities).map(([path,identity])=>[identity.id,path.replace("identity.json","index.ts")])),modules);
export const pageRegistry=store.registry as Record<string,ComponentType<any>>;
if(import.meta.hot?.data){import.meta.hot.data.pageStore=store;import.meta.hot.accept();}
