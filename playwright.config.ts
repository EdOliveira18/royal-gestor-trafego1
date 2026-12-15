import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// No ambiente de nuvem do Claude Code o Chromium já vem instalado neste caminho
const chromiumLocal = "/opt/pw-browsers/chromium";
const executablePath = process.env.PW_CHROMIUM ?? (existsSync(chromiumLocal) ? chromiumLocal : undefined);

const ENV_TESTE = {
  NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL ?? "https://exemplo.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "sb_publishable_exemplo",
  CRON_SECRET: "segredo-de-teste-e2e-1234567890",
};

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  use: { baseURL: "http://localhost:3100", trace: "off" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], launchOptions: { executablePath } } },
    { name: "celular", use: { ...devices["Pixel 7"], launchOptions: { executablePath } } },
  ],
  webServer: {
    command: "npx next build && npx next start -p 3100",
    url: "http://localhost:3100/login",
    timeout: 240_000,
    reuseExistingServer: !process.env.CI,
    env: ENV_TESTE,
  },
});
