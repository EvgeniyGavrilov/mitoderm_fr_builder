import { parse } from "@babel/parser";
import { getDictionary } from "@i18n/dictionaries";
import type { DictKey } from "@i18n/dictionary";
import { LANGS, type Localized } from "@i18n/i18n";

const dictionary = getDictionary();

export function localizedValues(value: unknown): Localized[] {
  if (!value || typeof value !== "object") return [];
  if (LANGS.every(({ code }) => typeof (value as Localized)[code] === "string")) return [value as Localized];
  return Object.values(value).flatMap(localizedValues);
}

/** Inspect TSX syntax, including keys in arrays/maps and template key families.
 * Comments are ignored. This is a key inventory, not JavaScript execution.
 */
export function translationKeys(source: string): DictKey[] {
  const keys = new Set<DictKey>();
  const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  function visit(node: any) {
    if (!node || typeof node !== "object") return;
    if (node.type === "StringLiteral" && /^[a-z]+\.[a-z0-9.]+$/i.test(node.value)) keys.add(node.value);
    if (node.type === "CallExpression" && node.callee?.name === "t"
      && node.arguments[0]?.type === "StringLiteral") keys.add(node.arguments[0].value);
    if (node.type === "TemplateLiteral" && node.expressions.length) {
      const parts = node.quasis.map((part: any) => part.value.cooked ?? part.value.raw);
      // e.g. tech.${group}.${suffix}: require every matching dictionary key.
      if (/^[a-z]+\./i.test(parts[0])) {
        const pattern = new RegExp("^" + parts.map(escape).join(".+") + "$");
        const matches = Object.keys(dictionary).filter((key) => pattern.test(key));
        if (!matches.length) throw new Error("Unresolved translation template: " + parts.join("${...}"));
        matches.forEach((key) => keys.add(key as DictKey));
      }
    }
    for (const [key, value] of Object.entries(node)) {
      if (["loc", "comments", "leadingComments", "trailingComments", "innerComments", "tokens"].includes(key)) continue;
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === "object") visit(value);
    }
  }
  visit(parse(source, { sourceType: "module", plugins: ["typescript", "jsx"] }));
  return [...keys].sort();
}
