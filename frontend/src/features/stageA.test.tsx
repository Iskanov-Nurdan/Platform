import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";
import { GeneratorFormPage } from "@/features/generators/GeneratorFormPage";
import { SelfTestPage } from "@/features/selftests/SelfTestPage";
import { ConsultationPage } from "@/features/consultations/ConsultationPage";
import { CoursePage } from "@/features/courses/CoursePage";
import { LessonPage } from "@/features/courses/LessonPage";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { CompareVersions } from "@/features/documents/CompareVersions";
import { PrintSettings } from "@/features/documents/PrintSettings";

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("upload widget sends file and fills source_upload_id", async () => {
  let body: { parameters?: Record<string, unknown> } = {};
  server.use(
    http.get("/api/v1/generators/", () => HttpResponse.json([{ code: "summary", doc_type: "summary", fields_schema: [
      { name: "source_text", label: "Исходный текст", required: false, type: "text", max: 200000 },
      { name: "source_upload_id", label: "Файл", required: false, type: "string" },
      { name: "mode", label: "Режим", required: false, type: "choice", choices: ["brief", "theses"], default: "brief" },
    ] }])),
    http.post("/api/v1/uploads/", () => HttpResponse.json({ id: "u1", filename: "a.txt", chars: 120, preview: "..." }, { status: 201 })),
    http.post("/api/v1/generation-jobs/", async ({ request }) => {
      body = (await request.json()) as typeof body;
      return HttpResponse.json({ id: "j1", status: "queued" }, { status: 202 });
    }),
    http.get("/api/v1/generation-jobs/j1/", () => HttpResponse.json({ id: "j1", status: "queued", document_id: null })),
    http.get("/api/v1/generator-presets/", () => HttpResponse.json([])),
    http.get("/api/v1/favorites/", () => HttpResponse.json([])),
  );
  renderWithProviders(<Routes><Route path="/app/generators/:code" element={<GeneratorFormPage />} /></Routes>, { route: "/app/generators/summary" });
  const input = await screen.findByLabelText(/Загрузить файл/);
  await userEvent.upload(input, new File(["Фотосинтез — бул процесс."], "a.txt", { type: "text/plain" }));
  expect(await screen.findByText(/Загружено: a.txt/)).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Создать" }));
  await waitFor(() => expect(body.parameters?.source_upload_id).toBe("u1"));
});

test("self-test submit shows dimension scores and disclaimer", async () => {
  server.use(
    http.get("/api/v1/self-tests/leader/", () => HttpResponse.json({ code: "leader", title_ky: "", title_ru: "Компетенции руководителя", minutes: 5,
      questions: [{ id: "q1", text_ky: "", text_ru: "Вопрос один" }, { id: "q2", text_ky: "", text_ru: "Вопрос два" }] })),
    http.post("/api/v1/self-tests/leader/submit/", () => HttpResponse.json({
      scores: { digital: { score: 8, max: 10, level: "high", title_ky: "", title_ru: "Компьютерная грамотность", description_ky: "", description_ru: "Цифровые инструменты" } },
      recommendations: [{ dimension: "digital", course_slug: "digital-tools", title_ky: "", title_ru: "Посмотрите курс" }],
      disclaimer: { ky: "", ru: "Не является официальной аттестацией." },
    })),
  );
  renderWithProviders(<Routes><Route path="/self-tests/:code" element={<SelfTestPage />} /></Routes>, { route: "/self-tests/leader" });
  const groups = await screen.findAllByRole("radiogroup");
  for (const g of groups) await userEvent.click(within(g).getByRole("radio", { name: "4" }));
  await userEvent.click(screen.getByRole("button", { name: "Узнать результат" }));
  expect(await screen.findByText("Компьютерная грамотность")).toBeInTheDocument();
  expect(screen.getByText("Не является официальной аттестацией.")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Открыть курс/ })).toHaveAttribute("href", "/app/courses/digital-tools");
});

test("consultation thread posts a message", async () => {
  let sent = "";
  const thread = (msgs: { body: string; is_staff: boolean }[]) => ({ id: "c1", category: "fakes", subject: "Фейк", status: "answered", user_email: "a@b", messages: msgs.map((m, i) => ({ id: String(i), created_at: "", ...m })) });
  server.use(
    http.get("/api/v1/consultations/c1/", () => HttpResponse.json(thread([{ body: "Вопрос", is_staff: false }, { body: "Ответ специалиста", is_staff: true }]))),
    http.post("/api/v1/consultations/c1/messages/", async ({ request }) => {
      sent = ((await request.json()) as { body: string }).body;
      return HttpResponse.json(thread([{ body: "Вопрос", is_staff: false }, { body: "Ответ специалиста", is_staff: true }, { body: sent, is_staff: false }]), { status: 201 });
    }),
  );
  renderWithProviders(<Routes><Route path="/app/consultations/:id" element={<ConsultationPage />} /></Routes>, { route: "/app/consultations/c1" });
  expect(await screen.findByText("Ответ специалиста")).toBeInTheDocument();
  fireEvent.change(screen.getByLabelText("Написать ответ"), { target: { value: "Спасибо, а если видео?" } });
  await userEvent.click(screen.getByRole("button", { name: "Отправить" }));
  expect(await screen.findByText("Спасибо, а если видео?")).toBeInTheDocument();
  expect(sent).toBe("Спасибо, а если видео?");
});

const paidCourse = {
  slug: "neural-networks", title_ky: "", title_ru: "Стань мастером нейросетей", description_ky: "", description_ru: "Описание", access: "paid", price_som: 990,
  duration_hours: 8, teacher_name: "КУ", enrolled: false, has_access: false, progress: 0, goals_ky: "", goals_ru: "Цели", has_final_test: false, final_test_id: null,
  certificate_number: null, modules: [{ id: "m1", title_ky: "", title_ru: "Модуль 1", lessons: [{ id: "l1", title_ky: "", title_ru: "Урок 1", completed: false }] }],
};

test("course page shows lock and payment prompt for paid course", async () => {
  server.use(http.get("/api/v1/courses/neural-networks/", () => HttpResponse.json(paidCourse)));
  renderWithProviders(<Routes><Route path="/app/courses/:slug" element={<CoursePage />} /></Routes>, { route: "/app/courses/neural-networks" });
  expect(await screen.findByText("Курс платный. Уроки откроются после покупки.")).toBeInTheDocument();
  expect(screen.getByRole("button", { name: /Купить курс/ })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /Урок 1/ })).toBeNull();
});

test("lesson complete updates progress", async () => {
  server.use(
    http.get("/api/v1/courses/konstruktivnyi-uchitel/lessons/l1/", () => HttpResponse.json({ id: "l1", title_ky: "", title_ru: "Урок 1",
      body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Текст урока" }] }] }, video_url: "", materials: [], assignments: [] })),
    http.get("/api/v1/courses/konstruktivnyi-uchitel/", () => HttpResponse.json({ ...paidCourse, slug: "konstruktivnyi-uchitel", access: "free", enrolled: true, has_access: true, progress: 0,
      modules: [{ id: "m1", title_ky: "", title_ru: "Модуль 1", lessons: [{ id: "l1", title_ky: "", title_ru: "Урок 1", completed: false }, { id: "l2", title_ky: "", title_ru: "Урок 2", completed: false }] }] })),
    http.post("/api/v1/lessons/l1/complete/", () => HttpResponse.json({ progress: 50 })),
  );
  renderWithProviders(<Routes><Route path="/app/courses/:slug/lessons/:id" element={<LessonPage />} /></Routes>, { route: "/app/courses/konstruktivnyi-uchitel/lessons/l1" });
  expect(await screen.findByText("Текст урока")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Урок пройден" }));
  expect(await screen.findByText("Прогресс: 50%")).toBeInTheDocument();
});

test("notification bell shows unread count and marks read", async () => {
  let readAll = false;
  server.use(
    http.get("/api/v1/notifications/", () => HttpResponse.json(readAll ? { unread_count: 0, results: [] } : { unread_count: 2, results: [
      { id: "n1", kind: "generation_completed", title: "План урока готов", body: "", link: "/app/documents/d1", is_read: false, created_at: "2026-10-30T10:00:00Z" },
      { id: "n2", kind: "consultation_answered", title: "Ответ на вопрос", body: "", link: "/app/consultations/c1", is_read: false, created_at: "2026-10-30T09:00:00Z" },
    ] })),
    http.post("/api/v1/notifications/read-all/", () => { readAll = true; return HttpResponse.json({ unread_count: 0 }); }),
  );
  renderWithProviders(<NotificationBell />);
  const bell = await screen.findByRole("button", { name: /Уведомления/ });
  await waitFor(() => expect(bell).toHaveTextContent("2"));
  await userEvent.click(bell);
  expect(screen.getByText("План урока готов")).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "Отметить все прочитанными" }));
  await waitFor(() => expect(bell).not.toHaveTextContent("2"));
});

test("version compare renders added and removed blocks", async () => {
  server.use(
    http.get("/api/v1/documents/d1/versions/compare/", () => HttpResponse.json([
      { op: "same", a_text: "Цели", b_text: "Цели" },
      { op: "removed", a_text: "Старый абзац", b_text: "" },
      { op: "added", a_text: "", b_text: "Новый абзац" },
    ])),
  );
  renderWithProviders(<CompareVersions docId="d1" versions={[{ number: 2, title: "", note: "", created_at: "" }, { number: 1, title: "", note: "", created_at: "" }]} />);
  await userEvent.click(screen.getByRole("button", { name: "Сравнить" }));
  expect(await screen.findByText("Новый абзац")).toBeInTheDocument();
  expect(screen.getByText("Старый абзац").closest("[data-op]")).toHaveAttribute("data-op", "removed");
  expect(screen.getByText("Новый абзац").closest("[data-op]")).toHaveAttribute("data-op", "added");
});

test("cards print settings are sent with export", async () => {
  let patched: Record<string, unknown> = {};
  server.use(http.patch("/api/v1/documents/d1/", async ({ request }) => {
    patched = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({});
  }));
  renderWithProviders(<PrintSettings docId="d1" docType="cards" value={{ page: "A4", per_sheet: 4, margins_mm: 10, answers: false }} onSaved={() => {}} />);
  await userEvent.selectOptions(screen.getByLabelText("Карточек на листе"), "6");
  await userEvent.click(screen.getByLabelText("С ответами"));
  await userEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  await waitFor(() => expect(patched.meta_print).toEqual({ page: "A4", per_sheet: 6, margins_mm: 10, answers: true }));
});

test("switching lessons shows the new lesson body and resets progress state", async () => {
  const lesson = (id: string, text: string) => ({ id, title_ky: "", title_ru: `Урок ${id}`, body: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] }, video_url: "", materials: [], assignments: [] });
  server.use(
    http.get("/api/v1/courses/c/lessons/l1/", () => HttpResponse.json(lesson("l1", "Текст первого урока"))),
    http.get("/api/v1/courses/c/lessons/l2/", () => HttpResponse.json(lesson("l2", "Текст второго урока"))),
    http.get("/api/v1/courses/c/", () => HttpResponse.json({ ...paidCourse, slug: "c", access: "free", enrolled: true, has_access: true,
      modules: [{ id: "m1", title_ky: "", title_ru: "М", lessons: [{ id: "l1", title_ky: "", title_ru: "Урок l1", completed: false }, { id: "l2", title_ky: "", title_ru: "Урок l2", completed: false }] }] })),
    http.post("/api/v1/lessons/l1/complete/", () => HttpResponse.json({ progress: 50 })),
  );
  renderWithProviders(<Routes><Route path="/app/courses/:slug/lessons/:id" element={<LessonPage />} /></Routes>, { route: "/app/courses/c/lessons/l1" });
  await screen.findByText("Текст первого урока");
  await userEvent.click(screen.getByRole("button", { name: "Урок пройден" }));
  await screen.findByText("Прогресс: 50%");
  await userEvent.click(screen.getByRole("button", { name: "Следующий урок" }));
  expect(await screen.findByText("Текст второго урока")).toBeInTheDocument();
  expect(screen.queryByText("Текст первого урока")).toBeNull();
  expect(screen.queryByText("Прогресс: 50%")).toBeNull();
});
