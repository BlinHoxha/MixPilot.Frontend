import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import { mockIdentityProvider } from "./insights-oidc-mock";
import type { Account, IdentityOptions } from "./insights-oidc-mock";

const accounts: Record<string, Account> = {
  A: { key: "A", sub: "account-a", name: "Account A", accessToken: "token-account-a" },
  B: { key: "B", sub: "account-b", name: "Account B", accessToken: "token-account-b" },
};
const signIn = async (page: Page) => {
  await page.getByRole("button", { name: "Sign in to MixPilot", exact: true }).click();
  await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
};

// Instrument only the browser's served module, never the product files. This lets tests
// inspect the actual private manager/cache and force the callback effect through StrictMode.
async function observeSession(page: Page, strict = false, env: Record<string, string> = {}) {
  await page.route("**/src/core/session.tsx*", async route => {
    const response = await route.fetch();
    const body = await response.text();
    expect(body).toContain("const api = useMemo(");
    expect(body).toContain("createMixPilotApi({");
    let instrumented = body.replace("readAuthConfig(import.meta.env)", `readAuthConfig({ ...import.meta.env, ...${JSON.stringify(env)} })`);
    instrumented = instrumented.replace("createMixPilotApi({",
      "((options) => { const api = createMixPilotApi(options); __apis.push(api); return api; })({");
    if (strict) instrumented = instrumented.replace("manager.events.addUserLoaded(load)",
      "window.__callbackEffects = (window.__callbackEffects || 0) + 1; manager.events.addUserLoaded(load)");
    await route.fulfill({ response, body: "const __clients = []; const __initialSizes = []; const __apis = [];\n" + instrumented.replace("const api = useMemo(",
      "if (!__clients.includes(queryClient)) { __clients.push(queryClient); __initialSizes.push(queryClient.getQueryCache().getAll().length); }\nconst api = useMemo(")
      + "\nexport { manager as testManager }; export const testClients = __clients; export const testInitialCacheSizes = __initialSizes; export const testApis = __apis;\n" });
  });
  if (strict) {
    await page.route("**/src/main.tsx*", async route => {
      const response = await route.fetch();
      const body = await response.text();
      expect(body).toContain("jsxDEV(ErrorBoundary,");
      await route.fulfill({ response, body: 'import React from "/node_modules/.vite/deps/react.js";\nconst StrictMode = React.StrictMode;\n'
        + body.replace("jsxDEV(ErrorBoundary,", "jsxDEV(StrictMode,") });
    });
  }
}

async function snapshot(page: Page) {
  return page.evaluate(async () => {
    // Vite serves this module to the app and this dynamic import from the same URL.
    const path = "/src/core/session.tsx";
    const module = await import(/* @vite-ignore */ path);
    return {
      user: await module.testManager?.getUser(),
      caches: module.testClients.map((client: { getQueryCache: () => { getAll: () => unknown[] } }) => client.getQueryCache().getAll().length),
      initialCacheSizes: module.testInitialCacheSizes,
    };
  });
}

async function noPersistentIdentity(page: Page, idTokens: string[] = []) {
  const storage = await page.evaluate(async () => {
    const databases = await indexedDB.databases();
    const records: unknown[] = [];
    for (const database of databases) {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const request = indexedDB.open(database.name!);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
      for (const name of db.objectStoreNames) {
        records.push(await new Promise((resolve, reject) => {
          const request = db.transaction(name).objectStore(name).getAll();
          request.onsuccess = () => resolve(request.result);
          request.onerror = () => reject(request.error);
        }));
      }
      db.close();
    }
    return { local: { ...localStorage }, session: { ...sessionStorage }, cookie: document.cookie, records };
  });
  expect(Object.keys(storage.session).filter(key => key.startsWith("oidc."))).toEqual([]);
  const text = JSON.stringify({ storage, cookies: await page.context().cookies() });
  for (const forbidden of ["token-account-a", "token-account-b", "mock-refresh-only", "access_token", "refresh_token", "id_token", '"profile"', "ALPHA-ONLY", ...idTokens]) {
    expect(text).not.toContain(forbidden);
  }
}

async function setup(page: Page, baseURL: string, options: IdentityOptions = {}) {
  await observeSession(page);
  const idp = await mockIdentityProvider(page, accounts, "A", { ...options, authority: `${baseURL}/idp` });
  const requests: { token?: string; path: string }[] = [];
  let unauthorized = false;
  let hold = false;
  const releases: (() => void)[] = [];
  await page.route("http://localhost:5290/api/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    const token = route.request().headers().authorization;
    requests.push({ token, path });
    if (unauthorized) return route.fulfill({ status: 401, json: { code: "unauthorized" } });
    if (path.endsWith("/capabilities")) return route.fulfill({ json: { succeeded: true, data: { enabledFeatures: [] } } });
    if (hold) await new Promise<void>(resolve => { releases.push(resolve); });
    const title = token === "Bearer token-account-a" ? "ALPHA-ONLY" : "BRAVO-ONLY";
    return route.fulfill({ json: { succeeded: true, data: { items: [{ id: "track-1", title, artist: title }],
      pageNumber: 1, pageSize: 20, totalCount: 1, totalPages: 1 } } });
  });
  return { idp, requests, fail: () => { unauthorized = true; }, recover: () => { unauthorized = false; }, hold: () => { hold = true; },
    release: () => { hold = false; for (const release of releases.splice(0)) release(); } };
}

test.describe("OIDC shell", () => {
  test.beforeEach(({ baseURL }, testInfo) => {
    test.skip(!baseURL || testInfo.project.name !== "identity", "Standard identity configuration");
  });

  for (const [clientId, message] of [["", "Sign-in is not configured."], ["x".repeat(257), "Sign-in is misconfigured."]]) {
    test(`configuration screen: ${message}`, async ({ page }) => {
      await observeSession(page, false, { VITE_OIDC_CLIENT_ID: clientId! });
      const redirects: string[] = [];
      page.on("request", request => { if (request.url().includes("/idp/")) redirects.push(request.url()); });
      await page.goto("/");
      await expect(page.getByText(message!, { exact: false })).toBeVisible();
      await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toHaveCount(0);
      expect(redirects).toEqual([]);
    });
  }

  for (const [start, finish] of [["/sets?x=1", "/sets?x=1"], ["/", "/library"]]) {
    test(`restores ${start} as ${finish} using private state only`, async ({ page, baseURL }) => {
      const { idp } = await setup(page, baseURL!);
      await page.goto(start!);
      await signIn(page);
      await expect(page).toHaveURL(`${baseURL}${finish}`);
      const authorize = idp.state.authorize[0]!;
      expect(authorize.returnTo).toBeUndefined();
      expect(authorize.state).toBeTruthy();
      expect(authorize.code_challenge).toBeTruthy();
      expect(authorize.code_challenge_method).toBe("S256");
      expect(authorize.response_type).toBe("code");
      await noPersistentIdentity(page, idp.state.idTokens);
      await page.reload();
      await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
      expect((await snapshot(page)).user).toBeNull();
    });
  }
  test("revalidates tampered returnTo and hides Google by default", async ({ page, baseURL }) => {
    await setup(page, baseURL!, { tamperReturnTo: "//outside.example.invalid" });
    await page.goto("/sets?x=1");
    await expect(page.getByRole("button", { name: "Continue with Google" })).toHaveCount(0);
    await signIn(page);
    await expect(page).toHaveURL(`${baseURL}/library`);
  });

  for (const endSession of [false, true]) {
    test(`logout clears the actual user and caches before provider navigation (${endSession})`, async ({ page, baseURL }) => {
      const { idp } = await setup(page, baseURL!, { endSession });
      await page.goto("/library");
      await signIn(page);
      await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
      expect((await snapshot(page)).caches.some((count: number) => count > 0)).toBe(true);
      // Pause any provider round trip so removal cannot be attributed to page reload.
      // Gate the library's own signoutRedirect: a held HTTP navigation would make Playwright wait for it before any DOM query.
      if (endSession) await page.evaluate(async () => {
        const path = "/src/core/session.tsx";
        const module = await import(/* @vite-ignore */ path);
        const original = module.testManager.signoutRedirect.bind(module.testManager);
        let open!: () => void;
        const gate = new Promise<void>(resolve => { open = resolve; });
        (window as unknown as { openLogout: () => void }).openLogout = open;
        module.testManager.signoutRedirect = async (args: unknown) => { await gate; return original(args); };
      });
      const release = () => page.evaluate(() => (window as unknown as { openLogout?: () => void }).openLogout?.());
      await page.getByRole("button", { name: "Sign out", exact: true }).click({ noWaitAfter: true });
      await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
      expect(await snapshot(page)).toEqual({ user: null, caches: [0], initialCacheSizes: [0] });
      expect(await page.locator("body").innerText()).not.toContain("ALPHA-ONLY");
      await release();
      if (endSession) {
        await expect.poll(() => idp.state.logouts.length).toBe(1);
        expect(idp.state.logouts[0]).toMatchObject({ id_token_hint: idp.state.idTokens[0], post_logout_redirect_uri: baseURL });
        await expect(page).toHaveURL(`${baseURL}/`);
      } else expect(idp.state.logouts).toEqual([]);
      await noPersistentIdentity(page, idp.state.idTokens);
      expect((await snapshot(page)).user).toBeNull();
    });
  }

  test("provider logout then account B starts with empty caches, no A DOM or token", async ({ page, baseURL }) => {
    const api = await setup(page, baseURL!, { endSession: true });
    await page.goto("/library");
    await signIn(page);
    await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
    expect((await snapshot(page)).user).toBeNull();
    api.idp.use("B");
    api.hold();
    const boundary = api.requests.length;
    await signIn(page);
    expect(await page.locator("body").innerText()).not.toContain("ALPHA-ONLY");
    const inFlight = await snapshot(page);
    expect(inFlight.user.profile.sub).toBe("account-b");
    expect(inFlight.initialCacheSizes).toEqual([0]);
    // No fulfilled A query can seed B's new provider; only pending B queries exist.
    const cached = await page.evaluate(async () => {
      const path = "/src/core/session.tsx";
      const module = await import(/* @vite-ignore */ path);
      return module.testClients.flatMap((client: { getQueryCache: () => { getAll: () => { state: { data: unknown } }[] } }) =>
        client.getQueryCache().getAll().map(query => query.state.data));
    });
    expect(JSON.stringify(cached)).not.toContain("ALPHA-ONLY");
    api.release();
    await expect(page.getByText("BRAVO-ONLY").first()).toBeVisible();
    expect(api.requests.slice(boundary).length).toBeGreaterThan(0);
    expect(api.requests.slice(boundary).every(request => request.token === "Bearer token-account-b")).toBe(true);
    expect(api.idp.state.signIns).toEqual(["A", "B"]);
  });

  for (const endSession of [false, true]) {
    test(`manual sign-out forgets A's private deep link before B signs in (${endSession})`, async ({ page, baseURL }) => {
      const api = await setup(page, baseURL!, { endSession });
      await page.goto("/library?x=1");
      await signIn(page);
      await expect(page).toHaveURL(`${baseURL}/library?x=1`);
      await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
      // Gate the library's own signoutRedirect: a held HTTP navigation would make Playwright wait for it before any DOM query.
      if (endSession) await page.evaluate(async () => {
        const path = "/src/core/session.tsx";
        const module = await import(/* @vite-ignore */ path);
        const original = module.testManager.signoutRedirect.bind(module.testManager);
        let open!: () => void;
        const gate = new Promise<void>(resolve => { open = resolve; });
        (window as unknown as { openLogout: () => void }).openLogout = open;
        module.testManager.signoutRedirect = async (args: unknown) => { await gate; return original(args); };
      });
      const release = () => page.evaluate(() => (window as unknown as { openLogout?: () => void }).openLogout?.());
      await page.getByRole("button", { name: "Sign out", exact: true }).click({ noWaitAfter: true });
      await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
      // Assert the local URL before releasing provider navigation: a round trip cannot hide the regression.
      await expect(page).toHaveURL(`${baseURL}/`);
      expect(await snapshot(page)).toEqual({ user: null, caches: [0], initialCacheSizes: [0] });
      expect(await page.locator("body").innerText()).not.toContain("ALPHA-ONLY");
      await noPersistentIdentity(page, api.idp.state.idTokens);
      await release();
      if (endSession) {
        await expect.poll(() => api.idp.state.logouts.length).toBe(1);
        await expect(page).toHaveURL(`${baseURL}/`);
        await expect.poll(async () => (await snapshot(page)).caches).toEqual([]);
      } else expect(api.idp.state.logouts).toEqual([]);
      api.idp.use("B");
      api.hold();
      const boundary = api.requests.length;
      await signIn(page);
      await expect(page).toHaveURL(`${baseURL}/library`);
      expect(await page.locator("body").innerText()).not.toContain("ALPHA-ONLY");
      const current = await snapshot(page);
      expect(current.user.profile.sub).toBe("account-b");
      expect(current.initialCacheSizes.every((size: number) => size === 0)).toBe(true);
      const cached = await page.evaluate(async () => {
        const path = "/src/core/session.tsx";
        const module = await import(/* @vite-ignore */ path);
        return module.testClients.flatMap((client: { getQueryCache: () => { getAll: () => { state: { data: unknown } }[] } }) =>
          client.getQueryCache().getAll().map(query => query.state.data));
      });
      expect(JSON.stringify(cached)).not.toContain("ALPHA-ONLY");
      await noPersistentIdentity(page, api.idp.state.idTokens);
      api.release();
      await expect(page.getByText("BRAVO-ONLY").first()).toBeVisible();
      expect(api.requests.slice(boundary).length).toBeGreaterThan(0);
      expect(api.requests.slice(boundary).every(request => request.token === "Bearer token-account-b")).toBe(true);
      expect(api.idp.state.signIns).toEqual(["A", "B"]);
    });
  }

  for (const reason of ["expiry", "401"]) {
    test(`${reason} preserves the private deep link for reauthentication`, async ({ page, baseURL }) => {
      await page.clock.install();
      const api = await setup(page, baseURL!, { expiresIn: 120, endSession: true });
      await page.goto("/library?x=1");
      await signIn(page);
      await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
      if (reason === "expiry") await page.clock.fastForward(125_000);
      else {
        api.fail();
        // Use the real session API without changing the route or depending on a query's stale time.
        const status = await page.evaluate(async () => {
          const path = "/src/core/session.tsx";
          const module = await import(/* @vite-ignore */ path);
          try { await module.testApis[0].tracks(); return 200; }
          catch (error) { return (error as { status: number }).status; }
        });
        expect(status).toBe(401);
      }
      await expect(page.getByRole("alert")).toHaveText("Your session expired. Sign in again.");
      await expect(page).toHaveURL(`${baseURL}/library?x=1`);
      expect((await snapshot(page)).user).toBeNull();
      expect(api.idp.state.logouts).toEqual([]);
      api.recover();
      await signIn(page);
      await expect(page).toHaveURL(`${baseURL}/library?x=1`);
      await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
      await noPersistentIdentity(page, api.idp.state.idTokens);
    });
  }

  test("a request started after deliberate sign-out never shows the expiry message", async ({ page, baseURL }) => {
    const api = await setup(page, baseURL!);
    await page.goto("/library?x=1");
    await signIn(page);
    await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    const count = api.requests.length;
    // Retain the actual old API so its token guard runs after its provider has unmounted.
    const message = await page.evaluate(async () => {
      const path = "/src/core/session.tsx";
      const module = await import(/* @vite-ignore */ path);
      try { await module.testApis[0].tracks(); return "request unexpectedly succeeded"; }
      catch (error) { return (error as Error).message; }
    });
    expect(message).toBe("Your session expired. Sign in again.");
    expect(api.requests).toHaveLength(count);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect((await snapshot(page)).user).toBeNull();
  });

  test("an in-flight 401 after deliberate sign-out never shows the expiry message", async ({ page, baseURL }) => {
    await setup(page, baseURL!);
    await page.goto("/library?x=1");
    await signIn(page);
    await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
    let release!: () => void;
    let started!: () => void;
    const held = new Promise<void>(resolve => { release = resolve; });
    const pending = new Promise<void>(resolve => { started = resolve; });
    await page.route("http://localhost:5290/api/v1/tracks?Search=late-sign-out", async route => {
      expect(route.request().headers().authorization).toBe("Bearer token-account-a");
      started();
      await held;
      await route.fulfill({ status: 401, json: { code: "unauthorized" } });
    });
    await page.evaluate(async () => {
      const path = "/src/core/session.tsx";
      const module = await import(/* @vite-ignore */ path);
      // No query signal: this actual API request survives query-cache cancellation.
      (window as unknown as { lateRequest: Promise<number> }).lateRequest = module.testApis[0].tracks({ search: "late-sign-out" })
        .then(() => 200, (error: { status: number }) => error.status);
    });
    await pending;
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(`${baseURL}/`);
    release();
    expect(await page.evaluate(() => (window as unknown as { lateRequest: Promise<number> }).lateRequest)).toBe(401);
    await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
    await expect(page.getByRole("button", { name: "Sign in to MixPilot" })).toBeVisible();
    await expect(page.getByRole("alert")).toHaveCount(0);
    expect((await snapshot(page)).user).toBeNull();
  });

  const errorCases: [IdentityOptions, string][] = [
    [{ error: "access_denied" }, "Sign-in was cancelled or access was denied. Please try again."],
    [{ error: "login_required" }, "Please sign in again to continue."],
    [{ error: "interaction_required" }, "Sign-in needs your attention. Please try again."],
    [{ error: "invalid_request" }, "The sign-in request could not be accepted. Please try again."],
    [{ error: "server_error" }, "The sign-in service is unavailable. Please try again later."],
    [{ error: "temporarily_unavailable" }, "The sign-in service is temporarily unavailable. Please try again later."],
    [{ error: "unknown-provider-text" }, "Sign-in could not be completed. Please try again."],
    [{ missingState: true }, "Sign-in could not be completed. Please try again."],
    [{ mismatchedState: true }, "Sign-in could not be completed. Please try again."],
    [{ missingCode: true }, "Sign-in could not be completed. Please try again."],
    [{ failExchange: true }, "Sign-in could not be completed. Please try again."],
  ];
  for (const [options, message] of errorCases) {
    test(`fixed callback error and a usable retry: ${JSON.stringify(options)}`, async ({ page, baseURL }) => {
      const { idp } = await setup(page, baseURL!, options);
      await page.goto("/");
      await page.getByRole("button", { name: "Sign in to MixPilot" }).click();
      await expect(page.getByRole("alert")).toHaveText(message);
      await expect(page).toHaveURL(`${baseURL}/`);
      expect(await page.locator("body").innerText()).not.toContain("PROVIDER-FREE-TEXT");
      expect(idp.state.tokenRequests).toBe(options.failExchange ? 1 : 0);
      await noPersistentIdentity(page, idp.state.idTokens);
      expect((await snapshot(page)).user).toBeNull();
      // A new attempt really works, rather than leaving a decorative button.
      // setup passed a copy: replace the provider routes for the successful retry.
      await mockIdentityProvider(page, accounts, "A", { authority: `${baseURL}/idp` });
      await signIn(page);
    });
  }

  test("StrictMode callback effects exchange one code once and remove transaction state", async ({ page, baseURL }) => {
    await setup(page, baseURL!);
    await observeSession(page, true);
    const idp = await mockIdentityProvider(page, accounts, "A", { authority: `${baseURL}/idp` });
    await page.goto("/");
    await signIn(page);
    expect(await page.evaluate(() => (window as unknown as { __callbackEffects: number }).__callbackEffects)).toBe(2);
    expect(idp.state.tokenRequests).toBe(1);
    await noPersistentIdentity(page, idp.state.idTokens);
  });

  test("expiry ends locally and an expired token cannot reach the API", async ({ page, baseURL }) => {
    await page.clock.install();
    const api = await setup(page, baseURL!, { expiresIn: 120, endSession: true });
    await page.goto("/library");
    await signIn(page);
    await expect(page.getByText("ALPHA-ONLY").first()).toBeVisible();
    const count = api.requests.length;
    // Move Date ahead without firing expiry timers; the API token guard must catch it.
    await page.clock.setFixedTime(new Date(Date.now() + 180_000));
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Saved sets" }).click();
    await expect(page.getByRole("alert")).toHaveText("Your session expired. Sign in again.");
    expect(api.requests).toHaveLength(count);
    expect(api.idp.state.logouts).toEqual([]);
    expect((await snapshot(page)).user).toBeNull();
  });

  test("access-token-expired event ends locally with a visible message", async ({ page, baseURL }) => {
    await page.clock.install();
    const { idp } = await setup(page, baseURL!, { expiresIn: 120, endSession: true });
    await page.goto("/library");
    await signIn(page);
    await page.clock.fastForward(125_000);
    await expect(page.getByRole("alert")).toHaveText("Your session expired. Sign in again.");
    expect(idp.state.logouts).toEqual([]);
    expect((await snapshot(page)).user).toBeNull();
    await noPersistentIdentity(page, idp.state.idTokens);
  });

  test("401 ends locally with the session-expired message", async ({ page, baseURL }) => {
    const api = await setup(page, baseURL!, { endSession: true });
    await page.goto("/library");
    await signIn(page);
    api.fail();
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Saved sets" }).click();
    await expect(page.getByRole("alert")).toHaveText("Your session expired. Sign in again.");
    expect(api.idp.state.logouts).toEqual([]);
    expect((await snapshot(page)).user).toBeNull();
    expect((await snapshot(page)).caches.every((count: number) => count === 0)).toBe(true);
  });
});

test.describe("configured provider options", () => {
  test.beforeEach(({ baseURL }, testInfo) => {
    test.skip(!baseURL || testInfo.project.name !== "identity-google", "Dedicated Google/offline_access configuration");
  });
  test("Google entry sends only configured authorize options", async ({ page, baseURL }) => {
    const { idp } = await setup(page, baseURL!);
    await page.goto("/sets?x=1");
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect(page.getByRole("button", { name: "Sign out", exact: true })).toBeVisible();
    expect(idp.state.authorize[0]).toMatchObject({ connection: "google-oauth2", audience: "https://api.example.invalid",
      resource: "api://example.invalid/api", scope: "openid profile offline_access" });
    await expect(page).toHaveURL(`${baseURL}/sets?x=1`);
  });
  test("failed refresh ends locally without an iframe or an expired API token", async ({ page, baseURL }) => {
    await page.clock.install();
    const { idp, requests } = await setup(page, baseURL!, { expiresIn: 120, refreshToken: true, endSession: true });
    await page.goto("/library");
    await signIn(page);
    await noPersistentIdentity(page, idp.state.idTokens);
    await page.clock.fastForward(65_000);
    await expect(page.getByRole("alert")).toHaveText("Your session expired. Sign in again.");
    expect(idp.state.refreshRequests).toBe(1);
    expect(idp.state.logouts).toEqual([]);
    expect(page.frames()).toHaveLength(1);
    expect((await snapshot(page)).user).toBeNull();
    const count = requests.length;
    await page.clock.fastForward(120_000);
    expect(requests).toHaveLength(count);
  });
});
