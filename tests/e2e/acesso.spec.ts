import { expect, test } from "@playwright/test";

test("tela de login com a identidade Royal", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Entrar" })).toBeVisible();
  await expect(page.getByLabel("E-mail")).toBeVisible();
  await expect(page.getByLabel("Senha")).toBeVisible();
  await expect(page).toHaveTitle(/Entrar \| Royal/);
});

test("alterna para login por link mágico", async ({ page }) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Prefiro receber um link por e-mail" }).click();
  await expect(page.getByLabel("Senha")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Enviar link de acesso" })).toBeVisible();
});

for (const rota of [
  "/",
  "/clientes",
  "/clientes/novo",
  "/resumos",
  "/notificacoes",
  "/configuracoes",
  "/integracoes",
  "/criativos",
  "/definir-senha",
]) {
  test(`sem login, ${rota} manda para /login`, async ({ page }) => {
    await page.goto(rota);
    await expect(page).toHaveURL(/\/login$/);
  });
}

test("worker recusa chamada sem o segredo do agendamento", async ({ request }) => {
  expect((await request.get("/api/agendamentos/worker")).status()).toBe(401);
  const errado = await request.get("/api/agendamentos/worker", { headers: { authorization: "Bearer errado" } });
  expect(errado.status()).toBe(401);
});

test("cabeçalhos de segurança", async ({ request }) => {
  const r = await request.get("/login");
  expect(r.headers()["x-frame-options"]).toBe("DENY");
  expect(r.headers()["x-powered-by"]).toBeUndefined();
});
