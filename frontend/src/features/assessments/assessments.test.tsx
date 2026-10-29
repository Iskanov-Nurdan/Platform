import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import type { DocumentFull, TestContent, TestQuestion } from "@/api/types";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";
import { ResultPage } from "./ResultPage";
import { TakeTestPage } from "./TakeTestPage";
import { QuestionEditor } from "./QuestionEditor";

const q = (over: Partial<TestQuestion>): TestQuestion => ({
  id: "q1", kind: "single", text: "2 × 3 = ?", difficulty: "basic", thinking: "informational", points: 1, topic: "Көбөйтүү",
  options: [{ id: "o0", text: "6" }, { id: "o1", text: "5" }], pairs: [], items: [], answer: "o0", explanation: "2+2+2", ...over,
});

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

function EditorHarness({ initial, spy }: { initial: TestQuestion; spy: (q: TestQuestion) => void }) {
  const [v, setV] = useState(initial);
  return <QuestionEditor index={0} question={v} onChange={(n) => { setV(n); spy(n); }} onDelete={() => {}} />;
}

test("question editor switches fields by kind", async () => {
  const spy = vi.fn();
  render(<EditorHarness initial={q({})} spy={spy} />);
  expect(screen.getAllByRole("radio", { name: /Правильный ответ/ })).toHaveLength(2);
  await userEvent.selectOptions(screen.getByLabelText("Формат"), "short");
  expect(screen.queryAllByRole("radio", { name: /Правильный ответ/ })).toHaveLength(0);
  const acceptable = screen.getByLabelText(/Допустимые ответы/);
  fireEvent.change(acceptable, { target: { value: "6, шесть" } });
  expect(spy.mock.calls.at(-1)![0].answer).toEqual(["6", "шесть"]);
  await userEvent.selectOptions(screen.getByLabelText("Формат"), "true_false");
  expect(screen.getByLabelText("Правильный ответ")).toBeInTheDocument();
  expect(spy.mock.calls.at(-1)![0].answer).toBe(true);
});

const publicTest = {
  id: "t1", title: "Тест: Дроби", variant_label: "A", time_limit_min: 1,
  questions: [
    { id: "a", order: 0, kind: "single", text: "Один", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: { options: [{ id: "o0", text: "Да" }, { id: "o1", text: "Нет" }] } },
    { id: "b", order: 1, kind: "multiple", text: "Несколько", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: { options: [{ id: "o0", text: "x" }, { id: "o1", text: "y" }] } },
    { id: "c", order: 2, kind: "true_false", text: "Верно?", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: {} },
    { id: "d", order: 3, kind: "matching", text: "Пары", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: { left: ["1/2", "1/4"], right: ["0,25", "0,5"] } },
    { id: "e", order: 4, kind: "ordering", text: "Порядок", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: { items: ["3", "1", "2"] } },
    { id: "f", order: 5, kind: "fill_blank", text: "2 + 2 = ___", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: { blanks: 1 } },
    { id: "g", order: 6, kind: "short", text: "Кратко", difficulty: "basic", thinking: "informational", points: 1, topic: "T", payload: {} },
    { id: "h", order: 7, kind: "long", text: "Эссе", difficulty: "basic", thinking: "informational", points: 4, topic: "T", payload: {} },
  ],
};

const result = (over = {}) => ({
  id: "at1", test_id: "t1", title: "Тест: Дроби", variant_label: "A", user_email: "s@x.kg", started_at: "", submitted_at: "2026-10-29T10:00:00Z",
  score: 1, max_score: 5, by_topic: { T: { score: 1, max: 5 } }, can_review: false,
  answers: [
    { question_id: "a", kind: "single", text: "Один", points: 1, response: "o0", is_correct: true, points_awarded: 1, needs_review: false, correct_answer: "o0", explanation: "Потому что да", payload: { options: [{ id: "o0", text: "Да" }, { id: "o1", text: "Нет" }] } },
    { question_id: "h", kind: "long", text: "Эссе", points: 4, response: "мой текст", is_correct: null, points_awarded: 0, needs_review: true, correct_answer: "Критерии", explanation: "Проверяет учитель", payload: {} },
  ],
  ...over,
});

function renderTake() {
  return renderWithProviders(
    <Routes>
      <Route path="/app/tests/:testId/take" element={<TakeTestPage />} />
      <Route path="/app/attempts/:id" element={<ResultPage />} />
    </Routes>,
    { route: "/app/tests/t1/take" },
  );
}

test("take page renders input for each of 8 kinds", async () => {
  server.use(
    http.get("/api/v1/tests/t1/", () => HttpResponse.json(publicTest)),
    http.post("/api/v1/test-attempts/", () => HttpResponse.json({ id: "at1", test_id: "t1", started_at: "" }, { status: 201 })),
  );
  renderTake();
  await userEvent.click(await screen.findByRole("button", { name: "Начать тест" }));
  const qs = await screen.findAllByRole("group", { name: /Вопрос/ });
  expect(qs).toHaveLength(8);
  expect(within(qs[0]).getAllByRole("radio")).toHaveLength(2);
  expect(within(qs[1]).getAllByRole("checkbox")).toHaveLength(2);
  expect(within(qs[2]).getByRole("radio", { name: "Верно" })).toBeInTheDocument();
  expect(within(qs[3]).getAllByRole("combobox")).toHaveLength(2);
  expect(within(qs[4]).getAllByRole("button", { name: "Выше" })).toHaveLength(3);
  expect(within(qs[5]).getAllByRole("textbox")).toHaveLength(1);
  expect(within(qs[6]).getByRole("textbox")).toBeInTheDocument();
  expect(within(qs[7]).getByRole("textbox")).toBeInTheDocument();
});

test("submit shows score and explanations", async () => {
  let sent: { answers: { question_id: string; response: unknown }[] } = { answers: [] };
  server.use(
    http.get("/api/v1/tests/t1/", () => HttpResponse.json(publicTest)),
    http.post("/api/v1/test-attempts/", () => HttpResponse.json({ id: "at1", test_id: "t1", started_at: "" }, { status: 201 })),
    http.post("/api/v1/test-attempts/at1/submit/", async ({ request }) => {
      sent = (await request.json()) as typeof sent;
      return HttpResponse.json(result());
    }),
    http.get("/api/v1/test-attempts/at1/", () => HttpResponse.json(result())),
  );
  renderTake();
  await userEvent.click(await screen.findByRole("button", { name: "Начать тест" }));
  const qs = await screen.findAllByRole("group", { name: /Вопрос/ });
  await userEvent.click(within(qs[0]).getByRole("radio", { name: "Да" }));
  await userEvent.click(within(qs[2]).getByRole("radio", { name: "Неверно" }));
  await userEvent.click(screen.getByRole("button", { name: "Отправить ответы" }));
  const dlg = await screen.findByRole("dialog");
  await userEvent.click(within(dlg).getByRole("button", { name: "Отправить ответы" }));
  expect(await screen.findByText("1 из 5 баллов")).toBeInTheDocument();
  expect(screen.getByText("Потому что да")).toBeInTheDocument();
  expect(sent.answers.find((a) => a.question_id === "a")?.response).toBe("o0");
  expect(sent.answers.find((a) => a.question_id === "c")?.response).toBe(false);
  expect(sent.answers.find((a) => a.question_id === "e")?.response).toEqual(["3", "1", "2"]);
});

test("timer auto-submits at zero", async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  let submitted = false;
  server.use(
    http.get("/api/v1/tests/t1/", () => HttpResponse.json(publicTest)),
    http.post("/api/v1/test-attempts/", () => HttpResponse.json({ id: "at1", test_id: "t1", started_at: "" }, { status: 201 })),
    http.post("/api/v1/test-attempts/at1/submit/", () => { submitted = true; return HttpResponse.json(result()); }),
    http.get("/api/v1/test-attempts/at1/", () => HttpResponse.json(result())),
  );
  renderTake();
  fireEvent.click(await screen.findByRole("button", { name: "Начать тест" }));
  await screen.findAllByRole("group", { name: /Вопрос/ });
  await act(async () => { vi.advanceTimersByTime(61_000); });
  await waitFor(() => expect(submitted).toBe(true));
  vi.useRealTimers();
});

test("long answers show pending review", async () => {
  server.use(http.get("/api/v1/test-attempts/at1/", () => HttpResponse.json(result())));
  renderWithProviders(<Routes><Route path="/app/attempts/:id" element={<ResultPage />} /></Routes>, { route: "/app/attempts/at1" });
  expect((await screen.findAllByText("Ожидает проверки учителем")).length).toBeGreaterThan(0);
});

test("teacher can score a long answer", async () => {
  let reviewed = 0;
  server.use(
    http.get("/api/v1/test-attempts/at1/", () => HttpResponse.json(result({ can_review: true }))),
    http.post("/api/v1/test-attempts/at1/review/", async ({ request }) => {
      reviewed = ((await request.json()) as { points: number }).points;
      return HttpResponse.json(result({ can_review: true, score: 4, answers: [result().answers[0], { ...result().answers[1], needs_review: false, points_awarded: 3 }] }));
    }),
  );
  renderWithProviders(<Routes><Route path="/app/attempts/:id" element={<ResultPage />} /></Routes>, { route: "/app/attempts/at1" });
  const input = await screen.findByLabelText(/Оценить/);
  fireEvent.change(input, { target: { value: "3" } });
  await userEvent.click(screen.getByRole("button", { name: "Оценить" }));
  await waitFor(() => expect(reviewed).toBe(3));
  expect(await screen.findByText("4 из 5 баллов")).toBeInTheDocument();
});

export type { DocumentFull, TestContent };

test("a student who already submitted is sent to their result", async () => {
  server.use(
    http.get("/api/v1/tests/t1/", () => HttpResponse.json(publicTest)),
    http.post("/api/v1/test-attempts/", () => HttpResponse.json({ code: "already_submitted", attempt_id: "at1" }, { status: 409 })),
    http.get("/api/v1/test-attempts/at1/", () => HttpResponse.json(result())),
  );
  renderTake();
  await userEvent.click(await screen.findByRole("button", { name: "Начать тест" }));
  expect(await screen.findByText("1 из 5 баллов")).toBeInTheDocument();
});
