import { readFileSync } from "node:fs";
import postcss from "postcss";
import { expect, it } from "vitest";

it("namespaces every CSS selector, font registration and keyframe to v51", () => {
  const css = readFileSync("src/app/components/SpecialistsInvitation/v51/Component.css", "utf8");
  const tree = postcss.parse(css);
  tree.walkRules(rule => {
    if (rule.parent?.type === "atrule" && rule.parent.name.endsWith("keyframes")) return;
    rule.selectors.forEach(selector => expect(selector.trim().startsWith(".mito-invitation-v51"), selector).toBe(true));
  });
  tree.walkAtRules("font-face", rule => {
    const family = rule.nodes.find(node => node.type === "decl" && node.prop === "font-family");
    expect(family?.type === "decl" && family.value).toContain("SpecialistsInvitation-v51-Rubik");
  });
  expect(css).not.toContain(".mito-envelope");
});
