import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import i18n from "@/i18n";
import { server } from "@/test/server";
import { renderWithProviders } from "@/test/utils";
import { LibraryPage } from "./LibraryPage";

const item = (id: string, title: string, doc_type: string) => ({ id, title, doc_type, language: "ru", folder: null, current_version: 1, created_at: "2026-10-29T10:00:00Z", updated_at: "2026-10-29T10:00:00Z" });

beforeEach(async () => {
  await i18n.changeLanguage("ru");
});

test("library filters by type and deletes with confirmation", async () => {
  const params: string[] = [];
  let deleted = "";
  server.use(
    http.get("/api/v1/folders/", () => HttpResponse.json([])),
    http.get("/api/v1/documents/", ({ request }) => {
      const u = new URL(request.url);
      params.push(u.searchParams.get("doc_type") ?? "");
      const all = [item("d1", "План урока: Дроби", "lesson_plan"), item("d2", "КТП: Математика", "ktp")];
      const results = u.searchParams.get("doc_type") ? all.filter((d) => d.doc_type === u.searchParams.get("doc_type")) : all;
      return HttpResponse.json({ count: results.length, next: null, previous: null, results });
    }),
    http.delete("/api/v1/documents/d2/", () => { deleted = "d2"; return new HttpResponse(null, { status: 204 }); }),
  );
  renderWithProviders(<LibraryPage />);
  expect(await screen.findByRole("link", { name: /КТП: Математика/ })).toBeInTheDocument();
  await userEvent.click(screen.getByRole("button", { name: "План урока" }));
  await waitFor(() => expect(screen.queryByRole("link", { name: /КТП: Математика/ })).toBeNull());
  expect(params).toContain("lesson_plan");
  await userEvent.click(screen.getByRole("button", { name: "Все" }));
  const row = (await screen.findByRole("link", { name: /КТП: Математика/ })).closest("li")!;
  await userEvent.click(within(row).getByRole("button", { name: "Удалить" }));
  const dlg = await screen.findByRole("dialog");
  expect(within(dlg).getByText(/Удалить документ «КТП: Математика»/)).toBeInTheDocument();
  await userEvent.click(within(dlg).getByRole("button", { name: "Удалить" }));
  await waitFor(() => expect(deleted).toBe("d2"));
});
