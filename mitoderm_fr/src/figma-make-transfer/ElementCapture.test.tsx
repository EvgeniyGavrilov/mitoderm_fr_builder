import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { ElementCapture } from "./ElementCapture";
import type { ElementSnapshot, FigmaTransferTransport, SourceProject } from "./types";

const project: SourceProject = { projectId: "p_source", revision: "project-revision", name: "Source", url: "http://localhost:3000/en", origin: "http://localhost:3000", importId: "i_test", sourceRevision: "source-revision", runtimeMode: "external", createdAt: "2026-11-29T12:00:00Z" };
const snapshot: ElementSnapshot = {
  schemaVersion: 1, snapshotId: "s_test", revision: "snapshot-revision", projectId: "p_source", sourceRevision: "source-revision",
  page: { url: "http://localhost:3000/en", selector: "main", capturedAt: "2026-11-29T12:00:00Z" },
  viewport: { width: 1200, height: 900, deviceScaleFactor: 1 }, bounds: { x: 0, y: 0, width: 320, height: 200 },
  html: "<!doctype html><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'\"><main>Snapshot</main>",
  referencePng: "data:image/png;base64,iVBORw0KGgo=", diagnostics: [{ code: "POSITION_CONTEXT", message: "div", severity: "warning" }],
  stats: { nodes: 1, resources: 0, resourceBytes: 0 },
};
function api(): FigmaTransferTransport {
  return { listProjects: vi.fn(async () => []), registerProject: vi.fn(async () => project), captureElement: vi.fn(async () => snapshot) } as unknown as FigmaTransferTransport;
}
function renderCapture(transport: FigmaTransferTransport) {
  return render(<ElementCapture importId="i_test" sourceRevision="source-revision" transport={transport} />);
}
function enterUrl() {
  fireEvent.change(screen.getByLabelText("URL страницы"), { target: { value: project.url } });
}

it("automatically selects the latest URL only for the exact source revision", async () => {
  const transport = api();
  const selected = { ...project, projectId: "p_selected", url: "http://127.0.0.1:43117/en", origin: "http://127.0.0.1:43117", createdAt: "2026-11-29T13:00:00Z" };
  vi.mocked(transport.listProjects).mockResolvedValue([project, selected, { ...selected, projectId: "p_other", sourceRevision: "different-revision", createdAt: "2026-11-29T14:00:00Z" }]);
  renderCapture(transport);
  expect(await screen.findByDisplayValue(selected.url)).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("URL выбран автоматически");
  expect(transport.registerProject).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Захватить и показать preview" }));
  await screen.findByTitle("HTML-снимок main");
  expect(transport.captureElement).toHaveBeenCalledWith(expect.objectContaining({ projectId: "p_selected" }), expect.any(AbortSignal));
});

it("starts with an empty URL when no binding matches and registers an explicit source", async () => {
  const transport = api(); renderCapture(transport);
  expect(screen.getByLabelText("URL страницы")).toHaveValue("");
  enterUrl(); fireEvent.click(screen.getByRole("button", { name: "Зарегистрировать страницу" }));
  expect(await screen.findByRole("status")).toHaveTextContent("http://localhost:3000");
  expect(transport.registerProject).toHaveBeenCalledWith(expect.objectContaining({ url: project.url, importId: "i_test", clientOperationId: expect.any(String) }), expect.any(AbortSignal));
  fireEvent.click(screen.getByRole("button", { name: "Захватить и показать preview" }));
  const frame = await screen.findByTitle("HTML-снимок main");
  expect(frame).toHaveAttribute("sandbox", ""); expect(frame).toHaveAttribute("srcdoc", snapshot.html); expect(frame).not.toHaveAttribute("src");
  expect(screen.getByAltText("Исходный элемент main")).toHaveAttribute("src", snapshot.referencePng);
  expect(screen.getByText(/POSITION_CONTEXT/)).toBeInTheDocument();
  const result = frame.closest(".figma-snapshot-result"); expect(result).not.toBeNull();
  const setData = vi.fn(); fireEvent.dragStart(result!, { dataTransfer: { effectAllowed: "", setData } });
  expect(setData).toHaveBeenCalledWith("application/x-mitoderm-design-source", JSON.stringify({ kind: "element-snapshot", snapshotId: "s_test", revision: "snapshot-revision" }));
});

it("keeps selector and registration errors visible", async () => {
  const transport = api(); vi.mocked(transport.registerProject).mockRejectedValueOnce(new Error("Origin занят"));
  renderCapture(transport); enterUrl(); fireEvent.click(screen.getByRole("button", { name: "Зарегистрировать страницу" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Origin занят"); expect(transport.captureElement).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Зарегистрировать страницу" })); await screen.findByRole("status");
  vi.mocked(transport.captureElement).mockRejectedValueOnce(new Error("Селектор неоднозначен"));
  fireEvent.click(screen.getByRole("button", { name: "Захватить и показать preview" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Селектор неоднозначен");
});

it("aborts capture on unmount and ignores a late response", async () => {
  const transport = api(); let finish!: (value: ElementSnapshot) => void;
  vi.mocked(transport.captureElement).mockImplementation(() => new Promise(resolve => { finish = resolve; }));
  const view = renderCapture(transport); enterUrl();
  fireEvent.click(screen.getByRole("button", { name: "Зарегистрировать страницу" })); await screen.findByRole("status");
  fireEvent.click(screen.getByRole("button", { name: "Захватить и показать preview" }));
  const signal = vi.mocked(transport.captureElement).mock.calls[0][1]; view.unmount(); expect(signal?.aborted).toBe(true);
  await act(async () => finish(snapshot)); expect(screen.queryByTitle("HTML-снимок main")).toBeNull();
});
