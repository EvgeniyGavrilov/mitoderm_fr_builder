import {it,expect} from "vitest";
const identities=import.meta.glob<{id:string}>("./*/identity.json",{eager:true,import:"default"});
const modules=import.meta.glob("./*/index.ts",{eager:true});
const guidelines=import.meta.glob("./*/GUIDELINE.md");
const contexts=import.meta.glob<{kind:string;entityId:string;version:string;entityPath:string;prompts:string[]}>("./*/v*/agent-context.json",{eager:true,import:"default"});
it("gives each page an identity, local guideline and a context for each existing version",()=>{
 const versions=import.meta.glob("./*/v*/*.tsx");
 for(const index of Object.keys(modules)){
  const folder=index.slice(0,-"index.ts".length);const id=folder.split("/")[1];
  expect(identities[`${folder}identity.json`]?.id,index).toBe(id);
  expect(guidelines,folder).toHaveProperty(`${folder}GUIDELINE.md`);
  const roots=new Set(Object.keys(versions).filter(file=>file.startsWith(folder)).map(file=>file.slice(0,file.lastIndexOf("/")+1)));
  for(const root of roots){const version=root.split("/").at(-2)!;expect(contexts[`${root}agent-context.json`],root).toMatchObject({kind:"page",entityId:id,version,entityPath:`${id}/${version}`,prompts:expect.any(Array)});}
 }
});
