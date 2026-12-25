import { defineConfig, devices } from "@playwright/test";
// The identity project exercises a real OIDC sign-in and account switch against a mock identity provider (served by the spec
// itself) on its own dev server, started without the development identity. Browser regression projects skip these specs.
// 5174 is the standard identity server; 5175 explicitly enables the optional Google entry and refresh-token scope.
const identitySpec = /(?:insights-identity|auth-shell)\.spec\.ts/;
export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: true,
  use: { baseURL: "http://127.0.0.1:5173", trace: "retain-on-failure" },
  projects: [
    {
      name: "desktop",
      testIgnore: identitySpec,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 1000 },
      },
    },
    { name: "mobile-web", testIgnore: identitySpec, use: { ...devices["Pixel 7"] } },
    {
      name: "identity",
      testMatch: identitySpec,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 }, baseURL: "http://127.0.0.1:5174" },
    },
    {
      name: "identity-google",
      testMatch: /auth-shell\.spec\.ts/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 1000 }, baseURL: "http://127.0.0.1:5175" },
    },
  ],
  webServer: [
    {
      command: "pnpm dev",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: !process.env.CI,
      env: { VITE_DEV_IDENTITY: "true", VITE_API_URL: "http://localhost:5290" },
    },
    {
      command: "pnpm --filter @mixpilot/web exec vite --host 127.0.0.1 --port 5174 --strictPort",
      url: "http://127.0.0.1:5174",
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_DEV_IDENTITY: "false",
        VITE_API_URL: "http://localhost:5290",
        VITE_OIDC_AUTHORITY: "http://127.0.0.1:5174/idp",
        VITE_OIDC_CLIENT_ID: "mixpilot-web-test",
        VITE_OIDC_SCOPE: "openid profile",
        VITE_OIDC_AUDIENCE: "",
        VITE_OIDC_RESOURCE: "",
        VITE_OIDC_GOOGLE_PARAMS: "",
      },
    },
    {
      command: "pnpm --filter @mixpilot/web exec vite --host 127.0.0.1 --port 5175 --strictPort",
      url: "http://127.0.0.1:5175",
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_DEV_IDENTITY: "false",
        VITE_API_URL: "http://localhost:5290",
        VITE_OIDC_AUTHORITY: "http://127.0.0.1:5175/idp",
        VITE_OIDC_CLIENT_ID: "mixpilot-web-test",
        VITE_OIDC_SCOPE: "openid profile offline_access",
        VITE_OIDC_AUDIENCE: "https://api.example.invalid",
        VITE_OIDC_RESOURCE: "api://example.invalid/api",
        VITE_OIDC_GOOGLE_PARAMS: "connection=google-oauth2",
      },
    },
  ],
});
