import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import i18n from "@/i18n";
import { AppShell } from "@/layout/AppShell";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";

beforeEach(async () => {
  await i18n.changeLanguage("ky");
  server.use(
    http.get("/api/v1/subscriptions/me/", () =>
      HttpResponse.json({ plan: { code: "free", name_ky: "Акысыз", name_ru: "Бесплатный", monthly_generations: 20 }, used: 3, remaining: 17, period_end: "2026-11-01" }),
    ),
    http.patch("/api/v1/users/me/", () => HttpResponse.json({})),
  );
});

test("switching language changes menu labels", async () => {
  renderWithProviders(<AppShell />);
  expect(screen.getByRole("link", { name: /Генераторлор/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "RU" }));
  expect(await screen.findByRole("link", { name: /Генераторы/ })).toBeInTheDocument();
  expect(document.documentElement.lang).toBe("ru");
  expect(localStorage.getItem("lang")).toBe("ru");
});

test("uzbek is available in the switcher", async () => {
  renderWithProviders(<AppShell />);
  await userEvent.click(screen.getByRole("button", { name: "UZ" }));
  expect(await screen.findByRole("link", { name: /Generatorlar/ })).toBeInTheDocument();
  expect(document.documentElement.lang).toBe("uz");
  expect(localStorage.getItem("lang")).toBe("uz");
});

test("uzbek has every key the russian interface has", async () => {
  const ru = (await import("./ru.json")).default as Record<string, string>;
  const uz = (await import("./uz.json")).default as Record<string, string>;
  expect(Object.keys(ru).filter((k) => !(k in uz))).toEqual([]);
});

test("kyrgyz letters render", async () => {
  renderWithProviders(<AppShell />);
  expect(document.body.textContent).toMatch(/[ңөүҢӨҮ]/);
});

test("shows remaining generations counter", async () => {
  renderWithProviders(<AppShell />);
  expect(await screen.findByText(/17/)).toBeInTheDocument();
});

test("former P1 sections are working links", () => {
  renderWithProviders(<AppShell />);
  expect(screen.queryByText("Жакында")).toBeNull();
  expect(screen.getByRole("link", { name: /Кесиптик өнүгүү/ })).toHaveAttribute("href", "/app/courses");
  expect(screen.getByRole("link", { name: /Студенттерге жардам/ })).toHaveAttribute("href", "/app/students");
  expect(screen.getByRole("link", { name: /Акысыз тесттер/ })).toHaveAttribute("href", "/app/self-tests");
});
