import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { ComponentNameEditor } from "../src/app/versioning/ComponentNameEditor";
import { TOKEN_KEY } from "../src/app/auth/api";

const nativeFetch = globalThis.fetch;
let temporary: string;
let workspace: string;
let server: ChildProcess;
let baseURL: string;
let token: string;
const oldID = "component_test123";
const listPath = "src/app/pages/Home/v1/Home/components-list.json";
const versionsPath = "src/app/versioning/component-versions.json";
const generatedPath = "src/app/generated";
const read = (path: string) => readFileSync(join(workspace, path), "utf8");
const write = (path: string, value: string) => {
  const target = join(workspace, path);
  mkdirSync(resolve(target, ".."), { recursive: true });
  writeFileSync(target, value);
};

beforeAll(async () => {
  temporary = mkdtempSync(join(tmpdir(), "mitoderm-rename-"));
  workspace = join(temporary, "frontend");
  const binary = join(temporary, "test-server");
  // Компилируем тестовый сервер из того же пакета, что обслуживает приложение.
  execFileSync("go", ["test", "-c", "-o", binary, "./internal/componentbuilder"], {
    cwd: resolve(process.cwd(), "../mitoderm_fr_sr"), timeout: 120000,
  });
  write(versionsPath, JSON.stringify({ [oldID]: "v2", Footer: "v4" }));
  write(listPath, JSON.stringify([
    { key: "trust", componentId: "Trust" },
    { key: oldID, componentId: oldID, label: "Keep label", props: { count: 3 } },
    { key: "cta", componentId: "CTA" },
  ]));
  write(`${generatedPath}/${oldID}/identity.json`, JSON.stringify({ id: oldID }));
  for (const version of ["v1", "v2"]) {
    write(`${generatedPath}/${oldID}/${version}/Component.tsx`, `export const key = "${oldID}.title"; export const other = "${oldID}_other.title";`);
    write(`${generatedPath}/${oldID}/${version}/Component.dict.ts`, `export const dictionary = {"${oldID}.title": {en:"Title",ru:"Заголовок",he:"כותרת"}};`);
    write(`${generatedPath}/${oldID}/${version}/Component.css`, ".unchanged { color: red; }");
  }
  write("src/app/pages/Import.tsx", `import { Component } from "../generated/${oldID}";`);
  server = spawn(binary, ["-test.run=^TestRenameBrowserBridge$"], {
    env: { ...process.env, MITODERM_RENAME_TEST_ROOT: workspace }, stdio: ["pipe", "pipe", "pipe"],
  });
  baseURL = await new Promise<string>((accept, reject) => {
    let output = "";
    const timer = setTimeout(() => reject(new Error("Go test server startup timed out")), 15000);
    server.stdout!.on("data", chunk => {
      output += chunk;
      const match = output.match(/RENAME_TEST_URL=(http:\/\/[^\s]+)/);
      if (match) { clearTimeout(timer); accept(match[1]); }
    });
    server.on("error", error => { clearTimeout(timer); reject(error); });
    server.on("exit", code => { clearTimeout(timer); reject(new Error(`Go server exited: ${code}`)); });
  });
  const login = await nativeFetch(`${baseURL}/api/auth/login`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ login: "test-editor", password: "test-password-123" }),
  });
  expect(login.status).toBe(200);
  token = (await login.json()).token;
}, 150000);

afterEach(() => { cleanup(); localStorage.clear(); vi.unstubAllGlobals(); });
afterAll(async () => {
  if (server && server.exitCode === null) {
    await new Promise<void>(done => {
      const timer = setTimeout(() => { server.kill(); }, 2000);
      server.once("exit", () => { clearTimeout(timer); done(); });
      server.stdin?.end();
    });
  }
  if (temporary) rmSync(temporary, { recursive: true, force: true });
});

it("logs in, validates, handles server conflicts, renames both versions and can rename again", async () => {
  // Без JWT реальный middleware запрещает изменение файлов.
  const unauthorized = await nativeFetch(`${baseURL}/api/generated-components/rename`, {
    method: "PATCH", body: JSON.stringify({ componentId: oldID, newName: "Benefits" }),
  });
  expect(unauthorized.status).toBe(401);
  expect(existsSync(join(workspace, generatedPath, oldID))).toBe(true);
  localStorage.setItem(TOKEN_KEY, token);
  // Подменяем только адрес Vite proxy; ответ приходит от настоящего Go handler.
  const transport = vi.fn((path: string, options?: RequestInit) => nativeFetch(
    baseURL + path.replace(/^\/ui-builder/, "/api"), options,
  ));
  vi.stubGlobal("fetch", transport);
  const completed = vi.fn();
  const view = render(<ComponentNameEditor componentId={oldID} versions={{ [oldID]: "v2", Footer: "v4" }} onRenamed={completed} />);
  fireEvent.click(screen.getByRole("button", { name: "Переименовать компонент" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Footer" } });
  expect(screen.getByRole("button", { name: "Сохранить имя" })).toBeDisabled();
  expect(transport).not.toHaveBeenCalled();
  // Папка появилась вне frontend-конфигурации: конфликт должен обнаружить Go.
  mkdirSync(join(workspace, generatedPath, "Taken"));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Taken" } });
  fireEvent.click(screen.getByRole("button", { name: "Сохранить имя" }));
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("занято"));
  expect(completed).not.toHaveBeenCalled();
  expect(existsSync(join(workspace, generatedPath, oldID))).toBe(true);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Benefits" } });
  fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter" });
  await waitFor(() => expect(completed).toHaveBeenCalledWith("Benefits"));
  expect(new Headers(transport.mock.calls[1][1]?.headers).get("Authorization")).toBe(`Bearer ${token}`);
  expect(existsSync(join(workspace, generatedPath, oldID))).toBe(false);
  expect(JSON.parse(read(versionsPath))).toEqual({ Benefits: "v2", Footer: "v4" });
  expect(JSON.parse(read(listPath))).toEqual([
    { key: "trust", componentId: "Trust" },
    { key: "Benefits", componentId: "Benefits", label: "Keep label", props: { count: 3 } },
    { key: "cta", componentId: "CTA" },
  ]);
  expect(JSON.parse(read(`${generatedPath}/Benefits/identity.json`))).toEqual({ id: "Benefits" });
  for (const version of ["v1", "v2"]) {
    const folder = `${generatedPath}/Benefits/${version}`;
    expect(read(`${folder}/Component.tsx`)).toContain('"Benefits.title"');
    expect(read(`${folder}/Component.tsx`)).toContain(`"${oldID}_other.title"`);
    expect(read(`${folder}/Component.dict.ts`)).toContain('"Benefits.title"');
    expect(read(`${folder}/Component.dict.ts`)).toContain('ru:"Заголовок"');
    expect(read(`${folder}/Component.css`)).toBe(".unchanged { color: red; }");
    expect(readdirSync(join(workspace, folder))).toEqual(["Component.css", "Component.dict.ts", "Component.tsx"]);
  }
  expect(read("src/app/pages/Import.tsx")).toContain('../generated/Benefits"');
  // Повторное открытие после обновления страницы использует уже новый ID.
  view.unmount();
  render(<ComponentNameEditor componentId="Benefits" versions={{ Benefits: "v2", Footer: "v4" }} onRenamed={completed} />);
  fireEvent.click(screen.getByRole("button", { name: "Переименовать компонент" }));
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "Advantages" } });
  fireEvent.click(screen.getByRole("button", { name: "Сохранить имя" }));
  await waitFor(() => expect(completed).toHaveBeenCalledWith("Advantages"));
  expect(existsSync(join(workspace, generatedPath, "Benefits"))).toBe(false);
  expect(JSON.parse(read(versionsPath))).toEqual({ Advantages: "v2", Footer: "v4" });
});
