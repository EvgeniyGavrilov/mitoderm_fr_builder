import {it,expect} from "vitest";

const sources=import.meta.glob<string>("./*/v*/{Page,Home,ProductDetail}.tsx",{eager:true,query:"?raw",import:"default"});
const lists=import.meta.glob("./*/v*/components-list.json");
const nested=import.meta.glob("./*/v*/*/components-list.json");

it("keeps every composition next to its version implementation and uses that file for editing",()=>{
 expect(Object.keys(nested)).toEqual([]);
 for(const [file,source] of Object.entries(sources)){
  if(!source.includes("components-list.json"))continue;
  const folder=file.slice(0,file.lastIndexOf("/")+1);
  expect(lists[`${folder}components-list.json`],file).toBeDefined();
  expect(source,file).toContain('from "./components-list.json"');
  expect(source,file).not.toMatch(/v\d+\/(?:Home|Page|ProductDetail)\/components-list\.json/);
 }
});
