import { parse } from "@babel/parser";
import { expect, it, vi } from "vitest";
import { EditableText } from "@app/versioning/EditableText";
import { Component as Footer } from "@components/Footer/v3/Component";
import { PageHeader } from "@components/PageHeader";
import { productLines } from "@data/products";
import { renderWithLanguage } from "./renderWithLanguage";

const sources = import.meta.glob<string>([
  "../app/components/**/*.tsx", "../app/pages/**/*.tsx", "../app/generated/**/*.tsx", "!../app/**/*.test.tsx",
], { eager: true, query: "?raw", import: "default" });

it("passes translation identity instead of calling t/tr in rendered children or translated component props", () => {
  const violations: string[] = [];
  for (const [file, source] of Object.entries(sources)) {
    function visit(node: any, inText = false, jsxName = "") {
      if (!node || typeof node !== "object") return;
      if (node.type === "JSXAttribute") {
        if (node.name.name === "localized" && jsxName !== "EditableText") violations.push(`${file}:${node.loc.start.line} localized prop outside EditableText`);
        // Native attributes such as alt and aria-label require actual strings.
        inText = ["kicker", "title", "intro", "label", "allLabel", "children"].includes(node.name.name);
      }
      if (inText && node.type === "CallExpression" && ["t", "tr"].includes(node.callee?.name)) {
        violations.push(`${file}:${node.loc.start.line} translated JSX content`);
      }
      const childElement = node.type === "JSXOpeningElement" && node.name.type === "JSXIdentifier" ? node.name.name : jsxName;
      for (const [key, value] of Object.entries(node)) {
        if (["loc", "comments", "leadingComments", "trailingComments"].includes(key)) continue;
        const childText = node.type === "JSXElement" && key === "children" ? true : inText;
        if (Array.isArray(value)) value.forEach(child => visit(child, childText, childElement));
        else if (value && typeof value === "object") visit(value, childText, childElement);
      }
    }
    visit(parse(source, { sourceType: "module", plugins: ["typescript", "jsx"] }));
  }
  expect(violations).toEqual([]);
});

it("keeps copyright and data links keyed in Footer v3", () => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  const view = renderWithLanguage(<Footer />);
  const copyright = view.target.querySelector('[data-translation-key="footer.rights"]')!;
  expect(copyright).toHaveTextContent(`© ${new Date().getFullYear()} Mitoderm Ltd.`);
  expect(copyright).not.toHaveClass("noTranslationKey");
  for (const line of productLines.filter(line => !line.comingSoon)) {
    const link = view.target.querySelector(`[data-translation-key="${line.name.translationKey}"]`)!;
    expect(link).toHaveAttribute("href", `/#line-${line.id}`);
    expect(link).not.toHaveClass("noTranslationKey");
  }
  vi.unstubAllEnvs();
});

it("PageHeader retains the supplied keys and compound text translates without losing its prefix", async () => {
  vi.stubEnv("MODE", "versions");
  vi.stubEnv("DEV", true);
  const view = renderWithLanguage(<>
    <PageHeader kicker="events.kicker" title="events.title" intro="events.intro" />
    <EditableText as="p" translationKey="footer.rights" prefix="© 2026 Mitoderm Ltd. " />
  </>);
  for (const key of ["events.kicker", "events.title", "events.intro", "footer.rights"]) {
    expect(view.target.querySelector(`[data-translation-key="${key}"]`)).not.toHaveClass("noTranslationKey");
  }
  await view.switchLanguage("ru");
  expect(view.target.querySelector('[data-translation-key="footer.rights"]')).toHaveTextContent("© 2026 Mitoderm Ltd.");
  vi.unstubAllEnvs();
});
