import { expect, test, type Page } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

async function registerFresh(page: Page) {
  await page.goto("/register");
  await page.getByLabel(/^Аты-жөнү|^ФИО/).fill("Студент Сынак");
  await page.locator("input[type=email]").fill(`stud-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.com`);
  await page.locator("input[type=password]").fill("Str0ng-pass!");
  await page.locator("select").selectOption("ru");
  await page.locator("input[type=checkbox]").check();
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/app");
}

async function login(page: Page) {
  await page.goto("/login");
  await page.locator("input[type=email]").fill("teacher@demo.kg");
  await page.locator("input[type=password]").fill("Demo12345!");
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/app");
  await page.getByRole("button", { name: "RU" }).first().click();
}

test("student help: upload a .txt → brief summary document", async ({ page }) => {
  await registerFresh(page);
  const file = path.join(os.tmpdir(), `src-${Date.now()}.txt`);
  fs.writeFileSync(file, "Фотосинтез — это процесс образования органических веществ на свету. Он идёт в хлоропластах. Хлорофилл поглощает свет. В результате выделяется кислород. Кислород нужен для дыхания.");
  await page.goto("/app/students");
  await page.locator('main a[href="/app/generators/summary"]').first().click();
  await page.getByLabel(/Загрузить файл/).setInputFiles(file);
  await expect(page.getByText(/Загружено:/)).toBeVisible();
  await page.getByRole("button", { name: "Создать" }).click();
  await page.waitForURL("**/app/documents/**", { timeout: 30_000 });
  await expect(page.locator(".ProseMirror").getByText(/Фотосинтез|Хлорофилл|Кислород/).first()).toBeVisible();
});

test("courses: enroll in a free course → lesson → complete all → certificate", async ({ page }) => {
  await login(page);
  await page.goto("/app/courses/languages");
  const enroll = page.getByRole("button", { name: "Записаться на курс" });
  const cont = page.getByRole("button", { name: "Продолжить" });
  await expect(enroll.or(cont)).toBeVisible();
  if (await enroll.isVisible()) await enroll.click();
  await page.getByRole("button", { name: "Продолжить" }).click();
  for (let i = 0; i < 4; i++) {
    await page.waitForURL("**/lessons/**");
    const complete = page.getByRole("button", { name: "Урок пройден" });
    await expect(complete.or(page.getByText("Пройден"))).toBeVisible();
    if (await complete.isVisible()) {
      await complete.click();
      await expect(page.getByText(/Прогресс: \d+%/)).toBeVisible();
    }
    const next = page.getByRole("button", { name: "Следующий урок" });
    if (await next.isVisible()) await next.click();
  }
  await page.goto("/app/courses/languages");
  await expect(page.getByText("Прогресс: 100%")).toBeVisible();
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Скачать сертификат" }).click()]);
  expect(download.suggestedFilename()).toMatch(/certificate-KU-.*\.pdf/);
});
