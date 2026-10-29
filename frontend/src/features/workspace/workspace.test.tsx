import { screen } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import i18n from "@/i18n";
import { AuthContext } from "@/features/auth/AuthContext";
import { server } from "@/test/server";
import { subscription, teacher } from "@/test/fixtures";
import { renderWithProviders } from "@/test/utils";
import { WorkspacePage } from "./WorkspacePage";

const auth = { user: teacher, ready: true, login: vi.fn(), register: vi.fn(), logout: vi.fn(), refreshUser: vi.fn() };
const empty = { count: 0, next: null, previous: null, results: [] };

beforeEach(async () => {
  await i18n.changeLanguage("ru");
  server.use(http.get("/api/v1/subscriptions/me/", () => HttpResponse.json(subscription)));
});

function renderPage() {
  return renderWithProviders(<AuthContext.Provider value={auth}><WorkspacePage /></AuthContext.Provider>);
}

test("workspace shows empty state for new user", async () => {
  server.use(
    http.get("/api/v1/documents/", () => HttpResponse.json(empty)),
    http.get("/api/v1/generation-jobs/", () => HttpResponse.json(empty)),
  );
  renderPage();
  expect(await screen.findByText("Документов пока нет")).toBeInTheDocument();
  expect(screen.getByText(/Здравствуйте, Айгүл/)).toBeInTheDocument();
});

test("workspace shows remaining generations", async () => {
  server.use(
    http.get("/api/v1/documents/", () => HttpResponse.json(empty)),
    http.get("/api/v1/generation-jobs/", () => HttpResponse.json(empty)),
  );
  renderPage();
  expect(await screen.findByText("Осталось генераций: 18")).toBeInTheDocument();
});

test("workspace lists recent documents and history", async () => {
  server.use(
    http.get("/api/v1/documents/", () => HttpResponse.json({ ...empty, count: 1, results: [
      { id: "d1", title: "План урока: Бөлчөктөр", doc_type: "lesson_plan", language: "ky", folder: null, current_version: 2, created_at: "2026-10-28T10:00:00Z", updated_at: "2026-10-29T10:00:00Z" },
    ] })),
    http.get("/api/v1/generation-jobs/", () => HttpResponse.json({ ...empty, count: 1, results: [
      { id: "j1", status: "failed", generator_type: "test", language: "ru", parameters: { topic: "Дроби" }, document_id: null, error_code: "provider_error", error_message: "", attempts: 1, created_at: "2026-10-29T09:00:00Z", started_at: null, finished_at: null },
    ] })),
  );
  renderPage();
  expect(await screen.findByRole("link", { name: /План урока: Бөлчөктөр/ })).toHaveAttribute("href", "/app/documents/d1");
  expect(await screen.findByText("Ошибка")).toBeInTheDocument();
});
