import { expect, it } from "vitest";
import { execFileSync } from "node:child_process";

function proxyFor(mode: string, gatewayURL = "") {
  return JSON.parse(execFileSync(process.execPath, ["--input-type=module", "-e", `
    import { resolveConfig } from "vite";
    const config = await resolveConfig({}, "serve", ${JSON.stringify(mode)});
    const proxy = config.server.proxy?.["/ui-builder"];
    console.log(JSON.stringify({ proxy, rewritten: proxy?.rewrite?.("/ui-builder/agent/state") }));
  `], { encoding: "utf8", env: { ...process.env, MITODERM_GATEWAY_URL: gatewayURL } }));
}

it.each(["development", "production"])("does not proxy Go requests in %s mode", async (mode) => {
  expect(proxyFor(mode).proxy).toBeUndefined();
});

it("routes editor requests to the configured dev gateway only in versions mode", () => {
  const target = "http://127.0.0.1:18080";
  expect(proxyFor("versions", target).proxy).toMatchObject({ target });
  expect(proxyFor("production", target).proxy).toBeUndefined();
});

it("keeps the Go proxy in versions mode", async () => {
  const { proxy, rewritten } = proxyFor("versions");
  expect(proxy).toMatchObject({ target: "http://localhost:8080" });
  expect(rewritten).toBe("/api/agent/state");
});
