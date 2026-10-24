import { describe,it,expect } from "vitest";
import { placementSelection } from "./placementSelection";

describe("placement version selection",()=>{
 it("uses saved placement versions independently of the recommendation",()=>{
  expect(placementSelection("v1",["v1","v3"],"v3")).toBe("v3");
  expect(placementSelection("v1",["v1","v3"],"v1")).toBe("v1");
 });
 it("keeps a valid version when a placement references a removed version",()=>{
  expect(placementSelection("v3",["v1","v3"],"v2")).toBe("v3");
 });
});
