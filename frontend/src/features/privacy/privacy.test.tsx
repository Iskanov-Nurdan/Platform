import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { AuthContext } from "@/features/auth/AuthContext";
import { AuthProvider } from "@/features/auth/AuthProvider";
import { RegisterPage } from "@/features/auth/RegisterPage";
import { ProfilePage } from "@/features/account/ProfilePage";
import { server } from "@/test/server";
import { subscription, teacher } from "@/test/fixtures";
import { renderWithProviders } from "@/test/utils";
import { PrivacyPage } from "./PrivacyPage";

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("privacy page renders the policy sections", async () => {
  server.use(http.get("/api/v1/privacy-policy/", () => HttpResponse.json({ version: "2026-10-30", retention: {}, ky: [], ru: [{ title: "Сроки хранения", body: "Удалённые документы стираются через 30 дней." }] })));
  renderWithProviders(<PrivacyPage />);
  expect(await screen.findByText("Сроки хранения")).toBeInTheDocument();
  expect(screen.getByText(/через 30 дней/)).toBeInTheDocument();
});

test("register requires policy consent and sends it", async () => {
  let body: Record<string, unknown> | null = null;
  server.use(http.post("/api/v1/auth/register/", async ({ request }) => {
    body = (await request.json()) as Record<string, unknown>;
    return HttpResponse.json({ user: teacher, access: "a", refresh: "r" }, { status: 201 });
  }));
  renderWithProviders(<AuthProvider><Routes><Route path="/register" element={<RegisterPage />} /><Route path="/app" element={<div>app</div>} /></Routes></AuthProvider>, { route: "/register" });
  await userEvent.type(screen.getByLabelText(/ФИО/), "Айгүл");
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "a@b.kg");
  await userEvent.type(screen.getByLabelText(/^Пароль/), "Str0ng-pass!");
  await userEvent.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
  expect(await screen.findByText("Для регистрации нужно согласие с политикой.")).toBeInTheDocument();
  expect(body).toBeNull();
  expect(screen.getByRole("link", { name: "политикой конфиденциальности" })).toHaveAttribute("href", "/privacy");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
  await waitFor(() => expect(body?.accept_policy).toBe(true));
});

test("profile deletes the account after password confirmation", async () => {
  let sent: Record<string, string> = {};
  const logout = vi.fn();
  server.use(
    http.get("/api/v1/subscriptions/me/", () => HttpResponse.json(subscription)),
    http.delete("/api/v1/users/me/", async ({ request }) => { sent = (await request.json()) as Record<string, string>; return new HttpResponse(null, { status: 204 }); }),
  );
  renderWithProviders(
    <AuthContext.Provider value={{ user: teacher, ready: true, login: vi.fn(), register: vi.fn(), logout, refreshUser: vi.fn() }}>
      <Routes><Route path="/app/profile" element={<ProfilePage />} /><Route path="/" element={<div>landing</div>} /></Routes>
    </AuthContext.Provider>,
    { route: "/app/profile" },
  );
  await userEvent.click(await screen.findByRole("button", { name: "Удалить аккаунт" }));
  const dlg = screen.getByRole("dialog");
  await userEvent.type(within(dlg).getByLabelText("Введите пароль для подтверждения"), "Str0ng-pass!");
  await userEvent.click(within(dlg).getByRole("button", { name: "Удалить аккаунт" }));
  expect(await screen.findByText("landing")).toBeInTheDocument();
  expect(sent.password).toBe("Str0ng-pass!");
  expect(logout).toHaveBeenCalled();
});
