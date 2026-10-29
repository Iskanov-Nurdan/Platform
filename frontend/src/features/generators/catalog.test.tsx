import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import i18n from "@/i18n";
import { renderWithProviders } from "@/test/utils";
import { CatalogPage } from "./CatalogPage";

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("catalog shows all 10 teacher generators as links", () => {
  renderWithProviders(<CatalogPage />);
  for (const name of ["План урока", "КТП", "УМК", "Силлабус", "Презентация", "Тест", "Экзаменационные билеты", "Модульная работа", "Рабочие листы", "Карточки"]) {
    expect(screen.getByRole("link", { name: new RegExp(name) })).toBeInTheDocument();
  }
  expect(screen.getByRole("link", { name: /План урока/ })).toHaveAttribute("href", "/app/generators/lesson_plan");
  expect(screen.queryByText("Скоро")).toBeNull();
});

test("catalog search filters cards", async () => {
  renderWithProviders(<CatalogPage />);
  await userEvent.type(screen.getByRole("searchbox"), "презент");
  expect(screen.getByRole("link", { name: /Презентация/ })).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /КТП/ })).toBeNull();
  await userEvent.clear(screen.getByRole("searchbox"));
  await userEvent.type(screen.getByRole("searchbox"), "zzz");
  expect(screen.getByText("Такой инструмент не найден.")).toBeInTheDocument();
});
