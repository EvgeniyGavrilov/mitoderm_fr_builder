import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { Component } from "./Component";
import data from "./areas.json";

vi.mock("@app/auth/useEditorAuthenticated", () => ({ useEditorAuthenticated: () => true }));
vi.mock("@app/versioning/EditingContext", () => ({ useTextEditingEnabled: () => true, useVersionInspection: () => true, EditingAvailabilityProvider: ({ children }: { children: React.ReactNode }) => children, editingTextClass: (_: boolean, className: string) => className }));
vi.mock("@app/auth/api", () => ({ editorFetch: vi.fn() }));
import { editorFetch } from "@app/auth/api";
const fetchMock = vi.mocked(editorFetch);
beforeEach(() => { fetchMock.mockReset(); });
it("loads the document, changes text and sends the saved revision with the new document", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ document: data }) } as Response);
  fetchMock.mockImplementationOnce(async (_url, options) => ({ ok: true, json: async () => ({ document: JSON.parse(String(options?.body)).document }) }) as Response);
  render(<MemoryRouter><Component imgTopSrc="/top" imgBottomSrc="/bottom" /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole("button", { name: "Сохранить" })).toBeEnabled());
  fireEvent.click(screen.getAllByRole("checkbox", { name: "Показать V-Tech System в списке", hidden: true })[0]);
  const input = screen.getByLabelText("v-tech-system (en)");
  fireEvent.change(screen.getByLabelText("Название области v-tech-system"), { target: { value: "Моя область" } });
  fireEvent.change(input, { target: { value: "New label" } });
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  await screen.findByText("Сохранено");
  const request = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
  expect(request.expected).toEqual(data);
  expect(request.document.areas[0].label.en).toBe("New label");
  expect(request.document.areas[0].name).toBe("Моя область");
});

it("shows only checked areas in the editor list and synchronizes both images", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ document: data }) } as Response);
  render(<MemoryRouter><Component imgTopSrc="/top" imgBottomSrc="/bottom" /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole("button", { name: "Сохранить" })).toBeEnabled());
  expect(screen.queryByLabelText("v-tech-system (en)")).not.toBeInTheDocument();
  const checks = screen.getAllByRole("checkbox", { name: "Показать V-Tech System в списке", hidden: true });
  fireEvent.click(checks[0]);
  expect(checks[1]).toBeChecked();
  expect(screen.getByLabelText("v-tech-system (en)")).toBeInTheDocument();
  expect(screen.queryByLabelText("exonad (en)")).not.toBeInTheDocument();
  fireEvent.click(checks[1]);
  expect(screen.queryByLabelText("v-tech-system (en)")).not.toBeInTheDocument();
});

it("adds a labelled area and persists its independent desktop and mobile bounds", async () => {
  fetchMock.mockResolvedValueOnce({ ok: true, json: async () => ({ document: data }) } as Response);
  fetchMock.mockImplementationOnce(async (_url, options) => ({ ok: true, json: async () => ({ document: JSON.parse(String(options?.body)).document }) }) as Response);
  render(<MemoryRouter><Component imgTopSrc="/top" imgBottomSrc="/bottom" /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole("button", { name: "Добавить область" })).toBeEnabled());
  fireEvent.change(screen.getByLabelText("Название новой области"), { target: { value: "Новый продукт" } });
  fireEvent.change(screen.getByLabelText("Ссылка новой области"), { target: { value: "/product/new" } });
  fireEvent.click(screen.getByRole("button", { name: "Добавить область" }));
  expect(screen.getAllByRole("button", { name: "Move Новый продукт", hidden: true })).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  await screen.findByText("Сохранено");
  const request = JSON.parse(String(fetchMock.mock.calls[1][1]?.body));
  expect(request.expected).toEqual(data);
  expect(request.document.areas.at(-1)).toMatchObject({ href: "/product/new", label: { en: "Новый продукт", ru: "", he: "" }, desktop: [50, 50, 10, 10], mobile: [50, 50, 10, 10] });
});
