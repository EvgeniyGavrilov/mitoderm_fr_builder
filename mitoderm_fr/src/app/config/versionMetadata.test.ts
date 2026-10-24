import {expect,it} from "vitest";
import {compositionPath} from "./versionMetadata";
it("derives a copied version's editing address from metadata and configured roots",()=>{
 const project={paths:{pagesRoot:"workspace/screens",componentsRoot:"workspace/blocks"}};
 expect(compositionPath(project,{id:"Home",kind:"page"},{version:"v2",composition:"components-list.json"})).toBe("workspace/screens/Home/v2/components-list.json");
 expect(compositionPath(project,{id:"Layout",kind:"component"},{version:"v3",composition:"sections.json"})).toBe("workspace/blocks/Layout/v3/sections.json");
 expect(()=>compositionPath(project,{id:"../Home",kind:"page"},{version:"v2",composition:"components-list.json"})).toThrow();
});

it("all published page and component versions have matching metadata and existing entries", () => {
 const identities = import.meta.glob<{id:string;kind:string;versions:string[];nextVersionNumber:number;recommendedVersion:string}>(["../pages/*/identity.json","../components/*/identity.json"],{eager:true,import:"default"});
 const metadata = import.meta.glob<{version:string;entry:string}>(["../pages/*/v*/version.json","../components/*/v*/version.json"],{eager:true,import:"default"});
 const entries = import.meta.glob(["../pages/*/v*/*.tsx","../components/*/v*/*.tsx"]);
 expect(Object.keys(identities).length).toBeGreaterThan(0);
 for (const [file, identity] of Object.entries(identities)) {
  expect(identity.versions).toContain(identity.recommendedVersion);
  expect(identity.nextVersionNumber).toBeGreaterThan(Math.max(...identity.versions.map(version=>Number(version.slice(1)))));
  for(const version of identity.versions) {
   const folder = file.replace("identity.json", `${version}/`);
   expect(metadata[`${folder}version.json`]?.version, folder).toBe(version);
   expect(entries[folder + metadata[`${folder}version.json`].entry], folder).toBeDefined();
  }
 }
});
