import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { Route, Routes } from "react-router-dom";
import i18n from "@/i18n";
import { setDirty } from "@/lib/unsavedGuard";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";
import { AppShell } from "./AppShell";

beforeEach(async () => {
  await i18n.changeLanguage("ru");
  server.use(http.get("/api/v1/subscriptions/me/", () => HttpResponse.json({ plan: { code: "free", name_ky: "", name_ru: "", monthly_generations: 20, allowed_generators: [], price_som: 0 }, used: 0, remaining: 20, period_end: "" })));
});
afterEach(() => setDirty(false));

function renderShell() {
  return renderWithProviders(
    <Routes>
      <Route path="/app" element={<AppShell />}>
        <Route path="documents/:id" element={<div>editing</div>} />
        <Route path="generators" element={<div>catalog page</div>} />
      </Route>
    </Routes>,
    { route: "/app/documents/d1" },
  );
}

test("navigating away with unsaved edits asks for confirmation", async () => {
  setDirty(true);
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
  renderShell();
  await userEvent.click(screen.getAllByRole("link", { name: /Генераторы/ })[0]);
  expect(confirm).toHaveBeenCalled();
  expect(screen.getByText("editing")).toBeInTheDocument();
  confirm.mockReturnValue(true);
  await userEvent.click(screen.getAllByRole("link", { name: /Генераторы/ })[0]);
  expect(await screen.findByText("catalog page")).toBeInTheDocument();
  confirm.mockRestore();
});

test("no confirmation when everything is saved", async () => {
  const confirm = vi.spyOn(window, "confirm");
  renderShell();
  await userEvent.click(screen.getAllByRole("link", { name: /Генераторы/ })[0]);
  expect(confirm).not.toHaveBeenCalled();
  expect(await screen.findByText("catalog page")).toBeInTheDocument();
  confirm.mockRestore();
});
