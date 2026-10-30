import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { AuthContext } from "@/features/auth/AuthContext";
import { server } from "@/test/server";
import { teacher } from "@/test/fixtures";
import { renderWithProviders } from "@/test/utils";
import { CheckoutStatusPage } from "@/features/payments/CheckoutStatusPage";
import { DemoPayPage } from "@/features/payments/DemoPayPage";
import { PricingPage } from "@/features/pricing/PricingPage";
import { OrganizationPage } from "@/features/organizations/OrganizationPage";
import { AnalyticsPage } from "@/features/analytics/AnalyticsPage";
import { LibraryPage as SharedLibrary } from "@/features/library/LibraryPage";
import { ModerationPage } from "@/features/library/ModerationPage";

const auth = (roles = teacher.roles) => ({ user: { ...teacher, roles }, ready: true, login: vi.fn(), register: vi.fn(), logout: vi.fn(), refreshUser: vi.fn() });
const payment = (status: string) => ({ id: "p1", purpose: "plan_month", plan_code: "pro", course_slug: null, amount_som: 490, status, created_at: "", paid_at: null, title_ru: "Pro", title_ky: "Pro" });

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("pricing buttons start checkout", async () => {
  let body: Record<string, string> = {};
  server.use(
    http.get("/api/v1/plans/", () => HttpResponse.json([
      { code: "free", name_ky: "", name_ru: "Бесплатный", monthly_generations: 20, allowed_generators: [], price_som: 0, price_year_som: 0 },
      { code: "pro", name_ky: "", name_ru: "Pro", monthly_generations: 300, allowed_generators: [], price_som: 490, price_year_som: 4900 },
    ])),
    http.get("/api/v1/subscriptions/me/", () => HttpResponse.json({ plan: { code: "free" }, used: 0, remaining: 20, period_end: "" })),
    http.post("/api/v1/payments/checkout/", async ({ request }) => {
      body = (await request.json()) as Record<string, string>;
      return HttpResponse.json({ payment_id: "p1", checkout_url: "/pay/demo/p1" }, { status: 201 });
    }),
  );
  renderWithProviders(<AuthContext.Provider value={auth()}><Routes><Route path="/pricing" element={<PricingPage />} /><Route path="/pay/demo/:id" element={<div>provider page</div>} /></Routes></AuthContext.Provider>, { route: "/pricing" });
  await userEvent.click(await screen.findByRole("button", { name: "За год" }));
  await userEvent.click(screen.getByRole("button", { name: "Оплатить" }));
  expect(await screen.findByText("provider page")).toBeInTheDocument();
  expect(body).toEqual({ purpose: "plan_year", plan_code: "pro" });
});

test("checkout redirects to provider and polls until succeeded", async () => {
  let polls = 0;
  server.use(
    http.get("/api/v1/payments/p1/", () => { polls += 1; return HttpResponse.json(payment(polls < 2 ? "pending" : "succeeded")); }),
    http.post("/api/v1/payments/demo/p1/simulate/", () => HttpResponse.json(payment("pending"))),
  );
  renderWithProviders(<Routes><Route path="/pay/demo/:paymentId" element={<DemoPayPage />} /><Route path="/app/checkout/:paymentId" element={<CheckoutStatusPage />} /></Routes>, { route: "/pay/demo/p1" });
  await userEvent.click(await screen.findByRole("button", { name: "Оплатить" }));
  expect(await screen.findByText("Оплата прошла успешно", {}, { timeout: 5000 })).toBeInTheDocument();
});

test("failed payment shows retry", async () => {
  server.use(http.get("/api/v1/payments/p1/", () => HttpResponse.json(payment("failed"))));
  renderWithProviders(<Routes><Route path="/app/checkout/:paymentId" element={<CheckoutStatusPage />} /></Routes>, { route: "/app/checkout/p1" });
  expect(await screen.findByText("Оплата не прошла")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Тарифы" })).toHaveAttribute("href", "/pricing");
});

test("org page invites a member and shows seats", async () => {
  server.use(
    http.get("/api/v1/organizations/my/", () => HttpResponse.json({ id: "o1", name: "№5 мектеп", seats: 100, members_count: 1, plan_code: "school", role: "owner" })),
    http.get("/api/v1/organizations/o1/members/", () => HttpResponse.json([{ user_id: "u1", email: "t@demo.kg", full_name: "Айгүл", role: "owner" }])),
    http.get("/api/v1/organizations/o1/usage/", () => HttpResponse.json({ used: 3, limit: 2000, members: [{ email: "t@demo.kg", full_name: "Айгүл", role: "owner", generations: 3, by_type: { lesson_plan: 3 } }] })),
    http.post("/api/v1/organizations/o1/invites/", () => HttpResponse.json({ code: "abc", email: "m@demo.kg", link: "/invite/abc" }, { status: 201 })),
  );
  renderWithProviders(<OrganizationPage />);
  expect(await screen.findByText("Места: 1 из 100")).toBeInTheDocument();
  await userEvent.type(screen.getByLabelText("Email сотрудника"), "m@demo.kg");
  await userEvent.click(screen.getByRole("button", { name: "Пригласить" }));
  expect(await screen.findByText(/\/invite\/abc/)).toBeInTheDocument();
  expect(screen.getByText("Документы сотрудников остаются личными — здесь показано только количество генераций.")).toBeInTheDocument();
});

const summary = { users_total: 12, users_new_7d: 3, jobs_total: 40, jobs_completed: 38, jobs_failed: 2, success_rate: 0.95, avg_generation_seconds: 2.4,
  by_generator: { lesson_plan: 20, test: 10 }, documents_total: 30, active_users_7d: 7, active_users_30d: 10, retention_2w: 0.4, payment_conversion: 0.1,
  course_completion_rate: 0.5, avg_rating: 4.3, avg_time_to_document_seconds: 3.1 };

test("analytics page renders metrics for admin only", async () => {
  server.use(
    http.get("/api/v1/analytics/summary/", () => HttpResponse.json(summary)),
    http.get("/api/v1/analytics/timeseries/", () => HttpResponse.json([{ date: "2026-10-29", value: 1 }, { date: "2026-10-30", value: 3 }])),
  );
  const { unmount } = renderWithProviders(<AuthContext.Provider value={auth(["registered", "admin"])}><AnalyticsPage /></AuthContext.Provider>);
  expect(await screen.findByText("95%")).toBeInTheDocument();
  expect(screen.getByText("4.3")).toBeInTheDocument();
  unmount();
  renderWithProviders(<AuthContext.Provider value={auth()}><AnalyticsPage /></AuthContext.Provider>);
  expect(screen.queryByText("95%")).toBeNull();
});

const libItem = { id: "li1", title: "План: Бөлчөктөр", doc_type: "lesson_plan", language: "ky", subject: "Математика", grade: "5", status: "approved", author: "Айгүл", copies: 2, created_at: "", moderator_comment: "" };

test("library copy creates a document", async () => {
  let copied = false;
  server.use(
    http.get("/api/v1/library/", () => HttpResponse.json([libItem])),
    http.post("/api/v1/library/li1/copy/", () => { copied = true; return HttpResponse.json({ id: "d9" }, { status: 201 }); }),
  );
  renderWithProviders(<Routes><Route path="/app/library" element={<SharedLibrary />} /><Route path="/app/documents/:id" element={<div>my copy</div>} /></Routes>, { route: "/app/library" });
  const card = (await screen.findByText("План: Бөлчөктөр")).closest("article")!;
  await userEvent.click(within(card).getByRole("button", { name: "Скопировать себе" }));
  expect(await screen.findByText("my copy")).toBeInTheDocument();
  expect(copied).toBe(true);
});

test("moderation approves an item", async () => {
  let status = "";
  server.use(
    http.get("/api/v1/library/moderation/", () => HttpResponse.json(status ? [] : [{ ...libItem, status: "pending", content: { type: "doc", content: [] } }])),
    http.post("/api/v1/library/li1/moderate/", async ({ request }) => { status = ((await request.json()) as { status: string }).status; return HttpResponse.json({ ...libItem }); }),
  );
  renderWithProviders(<ModerationPage />);
  await userEvent.click(await screen.findByRole("button", { name: "Одобрить" }));
  await waitFor(() => expect(status).toBe("approved"));
  await waitFor(() => expect(screen.queryByText("План: Бөлчөктөр")).toBeNull());
});
