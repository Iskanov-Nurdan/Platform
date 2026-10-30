import { expect, test, type Page } from "@playwright/test";

const unique = (p: string) => `${p}-${Date.now()}-${Math.floor(Math.random() * 1e4)}@example.com`;

async function register(page: Page, email: string) {
  await page.goto("/register");
  await page.getByLabel(/^Аты-жөнү|^ФИО/).fill("Сынак Колдонуучу");
  await page.locator("input[type=email]").fill(email);
  await page.locator("input[type=password]").fill("Str0ng-pass!");
  await page.locator("select").selectOption("ru");
  await page.locator("input[type=checkbox]").check();
  await page.locator("button[type=submit]").click();
  await page.waitForURL("**/app");
}

test("payments: Pro plan → demo provider → limit becomes 300", async ({ page }) => {
  await register(page, unique("pay"));
  await page.goto("/pricing");
  await page.getByRole("button", { name: "Оплатить" }).first().click();
  await page.waitForURL("**/pay/demo/**");
  await page.getByRole("button", { name: "Оплатить" }).click();
  await expect(page.getByText("Оплата прошла успешно")).toBeVisible({ timeout: 15_000 });
  await page.goto("/app");
  await expect(page.getByText("Осталось генераций: 300").first()).toBeVisible();
  await page.goto("/app/payments");
  await expect(page.getByText("Оплачен")).toBeVisible();
});

test("organization: create → invite → member joins and sees org", async ({ page, browser }) => {
  const ownerEmail = unique("owner");
  const memberEmail = unique("member");
  await register(page, ownerEmail);
  await page.goto("/app/organization");
  await page.getByLabel("Название организации").fill("Тест мектеби");
  await page.getByRole("button", { name: "Создать организацию" }).click();
  await page.getByLabel("Email сотрудника").fill(memberEmail);
  await page.getByRole("button", { name: "Пригласить" }).click();
  const link = await page.locator("code").innerText();
  const ctx = await browser.newContext();
  const member = await ctx.newPage();
  await register(member, memberEmail);
  await member.goto(new URL(link).pathname);
  await member.getByRole("button", { name: /Присоединиться|Кошулуу/ }).click();
  await expect(member.getByText(/Вы присоединились|кошулдуңуз/)).toBeVisible();
  await page.reload();
  await expect(page.getByText(memberEmail).first()).toBeVisible();
  await ctx.close();
});
