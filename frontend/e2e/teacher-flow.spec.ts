import { expect, test, type Page } from "@playwright/test";

const unique = () => `e2e-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.com`;

async function login(page: Page, email: string, password: string) {
  await page.goto("/login");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill(password);
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/app");
}

test("teacher: register → 5E lesson plan → edit → versions → DOCX → language", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel(/^Аты-жөнү|^ФИО/).fill("Сынак Мугалим");
  await page.locator("input[type=email]").fill(unique());
  await page.locator("input[type=password]").fill("Str0ng-pass!");
  await page.locator("select").selectOption("ky");
  await page.locator("input[type=checkbox]").check();
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/app");
  await expect(page.getByText("20 генерация калды").first()).toBeVisible();

  await page.getByRole("link", { name: "Генераторлор" }).click();
  await page.waitForURL("**/app/generators");
  await page.locator('main a[href="/app/generators/lesson_plan"]').first().click();
  await page.getByLabel(/^Предмет/).fill("Математика");
  await page.getByLabel(/^Класс\*?$/).fill("5");
  await page.getByLabel(/^Тема/).fill("Бөлчөктөр");
  await page.getByRole("radio", { name: /5E/ }).check();
  await page.getByRole("button", { name: "Түзүү" }).click();

  await page.waitForURL("**/app/documents/**", { timeout: 30_000 });
  const editor = page.locator(".ProseMirror");
  await expect(editor.getByText(/Engage/).first()).toBeVisible();

  await editor.locator("p").first().click();
  await page.keyboard.press("End");
  await page.keyboard.type(" Мугалимдин кошумчасы.");
  await expect(page.getByRole("status").filter({ hasText: "Сакталды" })).toBeVisible({ timeout: 10_000 });

  await page.getByRole("button", { name: "Версияны сактоо" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Сактоо" }).click();
  await expect(page.getByText("Версия сакталды")).toBeVisible();

  await page.getByRole("button", { name: "Версиялардын тарыхы" }).click();
  const panel = page.getByRole("dialog", { name: "Версиялардын тарыхы" });
  await panel.locator("li").filter({ has: page.locator("span", { hasText: /^1$/ }) }).getByRole("button", { name: "Калыбына келтирүү" }).click();
  await page.getByRole("dialog", { name: "Калыбына келтирүү" }).getByRole("button", { name: "Калыбына келтирүү" }).click();
  await expect(page.getByText(/1-версия калыбына келтирилди/)).toBeVisible();
  await expect(editor.getByText("Мугалимдин кошумчасы.")).toHaveCount(0);

  await page.getByRole("button", { name: "Жүктөп алуу" }).click();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("menuitem", { name: /Word/ }).click()]);
  expect(download.suggestedFilename()).toMatch(/\.docx$/);
  const path = await download.path();
  const fs = await import("node:fs");
  expect(fs.statSync(path!).size).toBeGreaterThan(5000);

  await page.getByRole("button", { name: "RU" }).first().click();
  await expect(page.getByRole("link", { name: "Генераторы" })).toBeVisible();
  await expect(page.getByText("Осталось генераций: 19").first()).toBeVisible();
});

test("teacher: generate test with 2 variants → publish → take variant A → result", async ({ page }) => {
  await page.goto("/register");
  await page.getByLabel(/^Аты-жөнү|^ФИО/).fill("Тест Мугалим");
  await page.locator("input[type=email]").fill(unique());
  await page.locator("input[type=password]").fill("Str0ng-pass!");
  await page.locator("input[type=checkbox]").check();
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/app");
  await page.goto("/app/generators/test");
  await page.getByLabel(/^Предмет/).fill("Математика");
  await page.getByLabel(/^Класс\*?$/).fill("6");
  await page.getByLabel(/^Тема/).fill("Бөлчөктөр");
  await page.locator("details summary").click();
  await page.getByLabel(/^Варианттардын саны|^Количество вариантов/).fill("2");
  await page.getByRole("button", { name: /^(Түзүү|Создать)$/ }).click();
  await page.waitForURL("**/app/documents/**", { timeout: 30_000 });
  await expect(page.getByRole("tab")).toHaveCount(2);

  await page.getByRole("button", { name: /^(Жарыялоо|Опубликовать)$/ }).click();
  const link = page.locator("a[href*='/take']").first();
  await expect(link).toBeVisible();
  await page.goto((await link.getAttribute("href"))!);
  await page.getByRole("button", { name: /^(Тестти баштоо|Начать тест)$/ }).click();
  await page.locator("fieldset").first().locator("input[type=radio]").first().check();
  await page.getByRole("button", { name: /^(Жоопторду жөнөтүү|Отправить ответы)$/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: /^(Жоопторду жөнөтүү|Отправить ответы)$/ }).click();
  await page.waitForURL("**/app/attempts/**");
  await expect(page.getByText(/\/ \d+ (упай|баллов)|из \d+ баллов/).first()).toBeVisible();
});

test("admin sees generation jobs in the admin panel", async ({ page }) => {
  await page.goto("/admin/login/");
  await page.locator("#id_username").fill("admin@demo.kg");
  await page.locator("#id_password").fill("Admin12345!");
  await page.locator("input[type=submit]").click();
  await page.goto("/admin/generators/generationjob/");
  await expect(page.locator("#result_list tbody tr").first()).toBeVisible();
});
