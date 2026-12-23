// Testes de ponta a ponta (Spec 21, D16). Rodam contra o build de produção na porta 3002 e o projeto
// Supabase do .env, com as contas de scripts/seed-validacao.mjs (rode o seed antes da primeira vez).
//
//   npm run build && npm run e2e
//
// Se já houver um `npm run start -- -p 3002` rodando, ele é reaproveitado.
import { defineConfig, devices } from "@playwright/test";

process.loadEnvFile(".env");

const baseURL = "http://localhost:3002";

export default defineConfig({
  testDir: "e2e",
  // Os fluxos mexem nos mesmos registros do corretor B: um de cada vez.
  workers: 1,
  fullyParallel: false,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e/.report" }]],
  outputDir: "e2e/.results",
  use: {
    baseURL,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: "npm run start -- -p 3002",
    url: baseURL,
    reuseExistingServer: true,
    timeout: 120_000,
  },
  projects: [
    { name: "login", testMatch: /auth\.setup\.ts/ },
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, dependencies: ["login"], testIgnore: /mobile\.spec\.ts/ },
    { name: "celular", use: { ...devices["Pixel 7"] }, dependencies: ["login"], testMatch: /mobile\.spec\.ts/ },
  ],
});
