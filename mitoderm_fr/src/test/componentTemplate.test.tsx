import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Component, COMPONENT_ID, getDictionary, getVersions } from "../../templates/component";
import { Component as V1 } from "../../templates/component/v1/Component";
import { applyVersionConfig } from "../app/versioning/versions";
import configuredVersions from "../app/versioning/component-versions.json";

afterEach(() => { cleanup(); applyVersionConfig(configuredVersions); });

it("resolves template imports and renders the public v1 wrapper", () => {
  applyVersionConfig({ ...configuredVersions, [COMPONENT_ID]: "v1" });
  const view = render(<Component />);
  expect(view.container.querySelector("section")).toBeInTheDocument();
  expect(view.container.querySelectorAll('[data-component-scroll-zone]')).toHaveLength(1);
  expect(getVersions()).toEqual(["v1"]);
  expect(getDictionary()).toEqual({});
});

it("renders an empty implementation without translation keys or a language provider", () => {
  const view = render(<V1 />);
  expect(view.container.querySelector("section")).toBeEmptyDOMElement();
});
