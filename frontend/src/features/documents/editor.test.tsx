import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";
import { EditorPage } from "./EditorPage";

const doc = (text: string, version = 2, extra: Record<string, unknown> = {}) => ({
  id: "d1", title: "План урока: Дроби", doc_type: "lesson_plan", language: "ru", folder: null, current_version: version,
  source_job_id: "j1", meta: {}, created_at: "2026-10-29T10:00:00Z", updated_at: "2026-10-29T10:00:00Z",
  content: { type: "doc", content: [
    { type: "heading", attrs: { level: 1 }, content: [{ type: "text", text: "План урока" }] },
    { type: "heading", attrs: { level: 2, section: "goals" }, content: [{ type: "text", text: "Цели урока" }] },
    { type: "paragraph", content: [{ type: "text", text }] },
  ] },
  ...extra,
});

function renderEditor() {
  return renderWithProviders(
    <Routes><Route path="/app/documents/:id" element={<EditorPage />} /></Routes>,
    { route: "/app/documents/d1" },
  );
}

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("renders document content in the editor", async () => {
  server.use(http.get("/api/v1/documents/d1/", () => HttpResponse.json(doc("Учащиеся понимают дроби"))));
  renderEditor();
  expect(await screen.findByText("Учащиеся понимают дроби")).toBeInTheDocument();
  expect(screen.getByDisplayValue("План урока: Дроби")).toBeInTheDocument();
});

test("restore version asks confirmation and reloads content", async () => {
  let current = doc("вторая версия");
  let restored = false;
  server.use(
    http.get("/api/v1/documents/d1/", () => HttpResponse.json(current)),
    http.get("/api/v1/documents/d1/versions/", () => HttpResponse.json([
      { number: 2, title: "t", note: "", created_at: "2026-10-29T11:00:00Z" },
      { number: 1, title: "t", note: "", created_at: "2026-10-29T10:00:00Z" },
    ])),
    http.post("/api/v1/documents/d1/versions/1/restore/", () => {
      restored = true;
      current = doc("первая версия", 3);
      return HttpResponse.json(current);
    }),
  );
  renderEditor();
  await screen.findByText("вторая версия");
  await userEvent.click(screen.getByRole("button", { name: "История версий" }));
  const panel = await screen.findByRole("dialog", { name: "История версий" });
  const row = within(panel).getAllByText(/^1$/).map((el) => el.closest("li")).find(Boolean)!;
  await userEvent.click(within(row).getByRole("button", { name: "Восстановить" }));
  expect(restored).toBe(false);
  const confirm = await screen.findByRole("dialog", { name: "Восстановить" });
  await userEvent.click(within(confirm).getByRole("button", { name: "Восстановить" }));
  await waitFor(() => expect(restored).toBe(true));
  expect(await screen.findByText("первая версия")).toBeInTheDocument();
});

test("export menu requests correct url", async () => {
  const urls: string[] = [];
  server.use(
    http.get("/api/v1/documents/d1/", () => HttpResponse.json(doc("текст"))),
    http.get("/api/v1/documents/d1/export/", ({ request }) => {
      urls.push(new URL(request.url).search);
      return new HttpResponse(new Blob(["x"]), { headers: { "Content-Disposition": "attachment; filename*=UTF-8''plan.docx" } });
    }),
  );
  URL.createObjectURL = vi.fn(() => "blob:x");
  URL.revokeObjectURL = vi.fn();
  renderEditor();
  await screen.findByText("текст");
  await userEvent.click(screen.getByRole("button", { name: "Скачать" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: /Word/ }));
  await waitFor(() => expect(urls).toEqual(["?format=docx"]));
  await userEvent.click(screen.getByRole("button", { name: "Скачать" }));
  await userEvent.click(await screen.findByRole("menuitem", { name: /PDF/ }));
  await waitFor(() => expect(urls).toEqual(["?format=docx", "?format=pdf"]));
});

test("ktp warnings are displayed", async () => {
  server.use(http.get("/api/v1/documents/d1/", () => HttpResponse.json(doc("x", 1, { doc_type: "ktp", meta: { warnings: ["Сумма часов (30) не совпадает с установленным объёмом (34)."] } }))));
  renderEditor();
  expect(await screen.findByText(/Сумма часов \(30\)/)).toBeInTheDocument();
});

test("save version sends note and shows confirmation", async () => {
  let body: Record<string, unknown> = {};
  server.use(
    http.get("/api/v1/documents/d1/", () => HttpResponse.json(doc("текст"))),
    http.patch("/api/v1/documents/d1/", async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json(doc("текст", 3));
    }),
  );
  renderEditor();
  await screen.findByText("текст");
  await userEvent.click(screen.getByRole("button", { name: "Сохранить версию" }));
  const dlg = await screen.findByRole("dialog", { name: "Сохранить версию" });
  await userEvent.type(within(dlg).getByRole("textbox"), "перед уроком");
  await userEvent.click(within(dlg).getByRole("button", { name: "Сохранить" }));
  expect(await screen.findByText("Версия сохранена")).toBeInTheDocument();
  expect(body.note).toBe("перед уроком");
  expect(body.autosave).toBeUndefined();
});
