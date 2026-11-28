import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";
import { GeneratorFormPage } from "./GeneratorFormPage";

const generators = [
  {
    code: "lesson_plan", doc_type: "lesson_plan",
    fields_schema: [
      { name: "subject", label: "Предмет", required: true, type: "string", max: 100 },
      { name: "grade", label: "Класс", required: true, type: "string", max: 30 },
      { name: "topic", label: "Тема", required: true, type: "string", max: 200 },
      { name: "duration_minutes", label: "Продолжительность", required: false, type: "integer", min: 20, max: 180, default: 45 },
      { name: "model", label: "Модель урока", required: true, type: "choice", choices: ["classic", "5e", "levels", "3e"] },
      { name: "goals", label: "Цели", required: false, type: "text", max: 2000 },
      { name: "quarter", label: "Четверть", required: false, type: "integer", min: 1, max: 4 },
    ],
  },
];

function renderForm() {
  return renderWithProviders(
    <Routes>
      <Route path="/app/generators/:code" element={<GeneratorFormPage />} />
      <Route path="/app/documents/:id" element={<div>editor opened</div>} />
      <Route path="/pricing" element={<div>pricing</div>} />
    </Routes>,
    { route: "/app/generators/lesson_plan" },
  );
}

async function fillRequired() {
  await userEvent.type(await screen.findByLabelText(/^Предмет/), "Математика");
  await userEvent.click(screen.getByRole("radio", { name: "5" }));
  await userEvent.type(screen.getByLabelText(/^Тема/), "Дроби");
  await userEvent.click(screen.getByRole("radio", { name: /5E/ }));
}

beforeEach(async () => {
  await i18n.changeLanguage("ru");
  server.use(
    http.get("/api/v1/generators/", () => HttpResponse.json(generators)),
    http.get("/api/v1/calendar-plans/", () => HttpResponse.json({ subjects: [], plans: [] })),
    http.get("/api/v1/generator-presets/", () => HttpResponse.json([])),
    http.get("/api/v1/favorites/", () => HttpResponse.json([])),
    http.get("/api/v1/subscriptions/me/", () => HttpResponse.json({ plan: { code: "free", name_ky: "", name_ru: "", monthly_generations: 20, allowed_generators: [], price_som: 0 }, used: 0, remaining: 20, period_end: "" })),
  );
});

test("renders required fields from schema and blocks submit until filled", async () => {
  renderForm();
  expect(await screen.findByLabelText(/^Предмет/)).toBeRequired();
  expect(screen.getByLabelText(/^Тема/)).toBeRequired();
  expect(screen.getByRole("button", { name: "Создать" })).toBeDisabled();
  await fillRequired();
  expect(screen.getByRole("button", { name: "Создать" })).toBeEnabled();
});

test("double click sends one request with same idempotency key", async () => {
  const keys: string[] = [];
  server.use(
    http.post("/api/v1/generation-jobs/", async ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key") ?? "");
      await new Promise((r) => setTimeout(r, 50));
      return HttpResponse.json({ id: "j1", status: "queued", created_at: "" }, { status: 202 });
    }),
    http.get("/api/v1/generation-jobs/j1/", () => HttpResponse.json({ id: "j1", status: "queued", document_id: null })),
  );
  renderForm();
  await fillRequired();
  const btn = screen.getByRole("button", { name: "Создать" });
  await userEvent.dblClick(btn);
  await screen.findByText("В очереди");
  expect(keys).toHaveLength(1);
  expect(keys[0]).toMatch(/[0-9a-f-]{36}/);
});

test("sends typed parameters and selected language", async () => {
  let body: Record<string, unknown> = {};
  server.use(
    http.post("/api/v1/generation-jobs/", async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({ id: "j1", status: "queued" }, { status: 202 });
    }),
    http.get("/api/v1/generation-jobs/j1/", () => HttpResponse.json({ id: "j1", status: "queued", document_id: null })),
  );
  renderForm();
  await fillRequired();
  await userEvent.click(screen.getByRole("radio", { name: "Кыргызча" }));
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  await waitFor(() => expect(body.generator_type).toBe("lesson_plan"));
  expect(body.language).toBe("ky");
  expect(body.parameters).toEqual({ subject: "Математика", grade: "5", topic: "Дроби", duration_minutes: 45, model: "5e" });
});

test("polls until completed then navigates to editor", async () => {
  let polls = 0;
  server.use(
    http.post("/api/v1/generation-jobs/", () => HttpResponse.json({ id: "j1", status: "queued" }, { status: 202 })),
    http.get("/api/v1/generation-jobs/j1/", () => {
      polls += 1;
      return HttpResponse.json(polls < 2 ? { id: "j1", status: "processing", document_id: null } : { id: "j1", status: "completed", document_id: "d9" });
    }),
  );
  renderForm();
  await fillRequired();
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  expect(await screen.findByText("editor opened", {}, { timeout: 5000 })).toBeInTheDocument();
});

test("shows retry on failed", async () => {
  const keys: string[] = [];
  server.use(
    http.post("/api/v1/generation-jobs/", ({ request }) => {
      keys.push(request.headers.get("Idempotency-Key") ?? "");
      return HttpResponse.json({ id: "j1", status: "queued" }, { status: 202 });
    }),
    http.get("/api/v1/generation-jobs/j1/", () => HttpResponse.json({ id: "j1", status: "failed", document_id: null, error_code: "provider_error" })),
  );
  renderForm();
  await fillRequired();
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  expect(await screen.findByText(/Не удалось подготовить материал/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Повторить" }));
  await waitFor(() => expect(keys).toHaveLength(2));
  expect(keys[0]).not.toBe(keys[1]);
});

test("402 opens limit modal", async () => {
  server.use(http.post("/api/v1/generation-jobs/", () => HttpResponse.json({ code: "limit_exceeded" }, { status: 402 })));
  renderForm();
  await fillRequired();
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  expect(await screen.findByRole("dialog", { name: "Лимит на этот месяц исчерпан" })).toBeInTheDocument();
});

test("server field errors are shown next to fields", async () => {
  server.use(http.post("/api/v1/generation-jobs/", () => HttpResponse.json({ parameters: { topic: ["Слишком длинно."] } }, { status: 400 })));
  renderForm();
  await fillRequired();
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  expect(await screen.findByText("Слишком длинно.")).toBeInTheDocument();
});

test("lesson plan: picking a class shows calendar-plan topics; a click fills topic, subject and quarter", async () => {
  localStorage.clear();
  server.use(http.get("/api/v1/calendar-plans/", ({ request }) => {
    const grade = new URL(request.url).searchParams.get("grade");
    return HttpResponse.json(grade === "6" ? {
      subjects: ["Биология"],
      plans: [{ id: "p1", source: "own", title: "Биология, 6", subject: "Биология", grade: "6", editable: true,
        topics: [{ title: "Клетка", quarter: 1, hours: 2 }, { title: "Өсүмдүктөр", quarter: 2 }] }],
    } : { subjects: [], plans: [] });
  }));
  let body: { parameters?: Record<string, unknown> } = {};
  server.use(http.post("/api/v1/generation-jobs/", async ({ request }) => {
    body = (await request.json()) as typeof body;
    return HttpResponse.json({ id: "j1", status: "queued" }, { status: 202 });
  }));
  renderForm();
  await userEvent.click(await screen.findByRole("radio", { name: "6" }));
  expect(await screen.findByText("2-четверть")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: /Өсүмдүктөр/ }));
  expect(screen.getByLabelText(/^Тема/)).toHaveValue("Өсүмдүктөр");
  expect(screen.getByLabelText(/^Предмет/)).toHaveValue("Биология");
  expect(localStorage.getItem("lp.grade")).toBe("6");
  await userEvent.click(screen.getByRole("radio", { name: /5E/ }));
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  await waitFor(() => expect(body.parameters).toMatchObject({ grade: "6", subject: "Биология", topic: "Өсүмдүктөр", quarter: 2 }));
});
