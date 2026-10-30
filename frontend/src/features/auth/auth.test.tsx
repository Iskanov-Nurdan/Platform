import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { setTokens } from "@/api/client";
import { server } from "@/test/server";
import { teacher } from "@/test/fixtures";
import { renderWithProviders } from "@/test/utils";
import { AuthProvider } from "./AuthProvider";
import { ForgotPage } from "./ForgotPage";
import { LoginPage } from "./LoginPage";
import { RegisterPage } from "./RegisterPage";
import { RequireAuth } from "./RequireAuth";
import { ResetPage } from "./ResetPage";

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

function Routed({ start }: { start: string }) {
  return renderWithProviders(
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot" element={<ForgotPage />} />
        <Route path="/reset" element={<ResetPage />} />
        <Route path="/app/*" element={<RequireAuth><div>secret area</div></RequireAuth>} />
      </Routes>
    </AuthProvider>,
    { route: start },
  );
}

test("login success redirects to next", async () => {
  server.use(
    http.post("/api/v1/auth/login/", () => HttpResponse.json({ access: "a", refresh: "r" })),
    http.get("/api/v1/users/me/", () => HttpResponse.json(teacher)),
  );
  Routed({ start: "/login?next=/app/documents" });
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "teacher@demo.kg");
  await userEvent.type(screen.getByLabelText(/^Пароль/), "Demo12345!");
  await userEvent.click(screen.getByRole("button", { name: "Войти" }));
  expect(await screen.findByText("secret area")).toBeInTheDocument();
});

test("login applies the user's interface language", async () => {
  server.use(
    http.post("/api/v1/auth/login/", () => HttpResponse.json({ access: "a", refresh: "r" })),
    http.get("/api/v1/users/me/", () => HttpResponse.json(teacher)),
  );
  Routed({ start: "/login" });
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "teacher@demo.kg");
  await userEvent.type(screen.getByLabelText(/^Пароль/), "Demo12345!");
  await userEvent.click(screen.getByRole("button", { name: "Войти" }));
  await waitFor(() => expect(i18n.language).toBe("ky"));
});

test("login error shows message", async () => {
  server.use(http.post("/api/v1/auth/login/", () => HttpResponse.json({ detail: "No active account" }, { status: 401 })));
  Routed({ start: "/login" });
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "x@y.kg");
  await userEvent.type(screen.getByLabelText(/^Пароль/), "wrong");
  await userEvent.click(screen.getByRole("button", { name: "Войти" }));
  expect(await screen.findByText("Неверная почта или пароль.")).toBeInTheDocument();
});

test("register validates required fields client-side", async () => {
  let called = false;
  server.use(http.post("/api/v1/auth/register/", () => { called = true; return HttpResponse.json({}); }));
  Routed({ start: "/register" });
  await userEvent.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
  expect((await screen.findAllByText("Обязательное поле")).length).toBeGreaterThanOrEqual(3);
  expect(called).toBe(false);
});

test("register shows server field errors", async () => {
  server.use(http.post("/api/v1/auth/register/", () => HttpResponse.json({ password: ["Пароль слишком простой."] }, { status: 400 })));
  Routed({ start: "/register" });
  await userEvent.type(screen.getByLabelText(/ФИО/), "Айбек");
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "a@b.kg");
  await userEvent.type(screen.getByLabelText(/^Пароль/), "12345678");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
  expect(await screen.findByText("Пароль слишком простой.")).toBeInTheDocument();
});

test("register success logs in and opens the workspace", async () => {
  server.use(
    http.post("/api/v1/auth/register/", () => HttpResponse.json({ user: teacher, access: "a", refresh: "r" }, { status: 201 })),
    http.get("/api/v1/users/me/", () => HttpResponse.json(teacher)),
  );
  Routed({ start: "/register" });
  await userEvent.type(screen.getByLabelText(/ФИО/), "Айгүл");
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "a@b.kg");
  await userEvent.type(screen.getByLabelText(/^Пароль/), "Str0ng-pass!");
  await userEvent.click(screen.getByRole("checkbox"));
  await userEvent.click(screen.getByRole("button", { name: "Зарегистрироваться" }));
  expect(await screen.findByText("secret area")).toBeInTheDocument();
});

test("protected route redirects anonymous user", async () => {
  Routed({ start: "/app/documents" });
  expect(await screen.findByRole("button", { name: "Войти" })).toBeInTheDocument();
});

test("protected route shows content when token is valid", async () => {
  setTokens({ access: "a", refresh: "r" });
  server.use(http.get("/api/v1/users/me/", () => HttpResponse.json(teacher)));
  Routed({ start: "/app" });
  expect(await screen.findByText("secret area")).toBeInTheDocument();
});

test("forgot always shows check your email", async () => {
  server.use(http.post("/api/v1/auth/password-reset/", () => new HttpResponse(null, { status: 204 })));
  Routed({ start: "/forgot" });
  await userEvent.type(screen.getByLabelText(/Электронная почта/), "ghost@x.kg");
  await userEvent.click(screen.getByRole("button", { name: "Отправить ссылку" }));
  expect(await screen.findByText(/Проверьте почту/)).toBeInTheDocument();
});

test("reset sends uid and token from the link", async () => {
  let body: Record<string, string> = {};
  server.use(http.post("/api/v1/auth/password-reset/confirm/", async ({ request }) => {
    body = (await request.json()) as Record<string, string>;
    return new HttpResponse(null, { status: 204 });
  }));
  Routed({ start: "/reset?uid=MQ&token=abc-123" });
  await userEvent.type(screen.getByLabelText(/Новый пароль/), "N3w-Strong-pass");
  await userEvent.click(screen.getByRole("button", { name: "Сохранить" }));
  expect(await screen.findByText(/Пароль изменён/)).toBeInTheDocument();
  expect(body).toEqual({ uid: "MQ", token: "abc-123", password: "N3w-Strong-pass" });
});
