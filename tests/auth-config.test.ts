import { describe, expect, it, vi } from "vitest";
import { AuthConfigError, callbackError, createCallbackGuard, readAuthConfig, safeReturnTo, signInError } from "../apps/web/src/core/authConfig";

const env = { VITE_OIDC_AUTHORITY: "https://tenant.example.invalid", VITE_OIDC_CLIENT_ID: "mixpilot-web" };
describe("readAuthConfig", () => {
  it.each([{}, { VITE_OIDC_AUTHORITY: " " }, { ...env, VITE_OIDC_CLIENT_ID: " " }, { ...env, VITE_OIDC_AUTHORITY: "" }])("keeps unset/blank configuration disabled: %j", value => {
    expect(readAuthConfig(value)).toBeUndefined();
  });
  it("reads defaults and configuration-only provider options", () => {
    expect(readAuthConfig(env)).toEqual({ authority: env.VITE_OIDC_AUTHORITY, clientId: "mixpilot-web", scope: "openid profile",
      resource: undefined, extraQueryParams: {}, googleParams: undefined, refreshTokens: false });
    expect(readAuthConfig({ ...env, VITE_OIDC_SCOPE: "openid profile offline_access", VITE_OIDC_RESOURCE: "api://example.invalid/api",
      VITE_OIDC_AUDIENCE: "https://api.example.invalid", VITE_OIDC_GOOGLE_PARAMS: "connection=google-oauth2&domain_hint=google.com" }))
      .toMatchObject({ scope: "openid profile offline_access", resource: "api://example.invalid/api", refreshTokens: true,
        extraQueryParams: { audience: "https://api.example.invalid" }, googleParams: { connection: "google-oauth2", domain_hint: "google.com" } });
    expect(readAuthConfig({ ...env, VITE_OIDC_SCOPE: "openid offline_access_other" })?.refreshTokens).toBe(false);
  });
  it.each(["http://localhost:5174/idp", "http://127.0.0.1:5174/idp", "https://tenant.example.invalid/path"])("accepts authority %s", authority => {
    expect(readAuthConfig({ ...env, VITE_OIDC_AUTHORITY: authority })?.authority).toBe(authority);
  });
  it.each(["not a URL", "/idp", "http://tenant.example.invalid", "http://localhost.example.invalid", "ftp://localhost", "javascript:alert(1)",
    "https://user:password@example.invalid", "https://tenant.example.invalid?x=1", "https://tenant.example.invalid/#x", "https://tenant.example.invalid/\npath"])("rejects authority without echoing it: %s", authority => {
      expect(() => readAuthConfig({ ...env, VITE_OIDC_AUTHORITY: authority })).toThrow(new AuthConfigError());
    });
  it.each(["client_id", "client_secret", "redirect_uri", "response_type", "response_mode", "scope", "state", "nonce", "code_challenge",
    "code_challenge_method", "code_challenge_other", "code_verifier", "resource", "request", "request_uri", "id_token_hint", "access_token",
    "refresh_token", "id_token", "__proto__", "constructor", "prototype", "UPPER", "bad-name", "1bad"])("rejects reserved/invalid parameter %s", key => {
    expect(() => readAuthConfig({ ...env, VITE_OIDC_GOOGLE_PARAMS: `${key}=untrusted` })).toThrow(AuthConfigError);
  });
  it.each([
    { VITE_OIDC_CLIENT_ID: "x".repeat(257) }, { VITE_OIDC_CLIENT_ID: "a\nb" }, { VITE_OIDC_SCOPE: "profile" },
    { VITE_OIDC_SCOPE: "openid\nprofile" }, { VITE_OIDC_AUDIENCE: "x".repeat(257) }, { VITE_OIDC_RESOURCE: "a\nb" },
    { VITE_OIDC_GOOGLE_PARAMS: "connection=" + "x".repeat(257) }, { VITE_OIDC_GOOGLE_PARAMS: "connection=%00" },
    { VITE_OIDC_GOOGLE_PARAMS: "connection=a&connection=b" }, { VITE_OIDC_GOOGLE_PARAMS: "x".repeat(65) + "=a" },
    { VITE_OIDC_GOOGLE_PARAMS: Array.from({ length: 9 }, (_, i) => `p${i}=a`).join("&") },
    { VITE_OIDC_AUDIENCE: "api", VITE_OIDC_GOOGLE_PARAMS: "audience=other" },
  ])("rejects invalid configuration with a fixed message %j", overrides => {
    expect(() => readAuthConfig({ ...env, ...overrides })).toThrow("Sign-in is misconfigured. Please contact the workspace administrator.");
  });
  it("accepts the parameter limits exactly", () => {
    expect(readAuthConfig({ ...env, VITE_OIDC_CLIENT_ID: "x".repeat(256),
      VITE_OIDC_GOOGLE_PARAMS: Array.from({ length: 8 }, (_, i) => `p${i}=${"a".repeat(256)}`).join("&") })?.googleParams).toHaveProperty("p7", "a".repeat(256));
  });
  it("never supports a client secret or token configuration", () => {
    expect(readAuthConfig({ ...env, VITE_OIDC_CLIENT_SECRET: "UNSUPPORTED-PLACEHOLDER", VITE_OIDC_ACCESS_TOKEN: "UNSUPPORTED-PLACEHOLDER" }))
      .toEqual(readAuthConfig(env));
  });
});

describe("safeReturnTo", () => {
  it.each([
    ["/", "/"], ["/library", "/library"], ["/sets?x=1", "/sets?x=1"], ["/sets?x=a%20b#saved", "/sets?x=a%20b#saved"],
    ["/builder/123", "/builder/123"], ["/a/../sets", "/sets"], ["/" + "a".repeat(511), "/" + "a".repeat(511)],
    [undefined, "/library"], [null, "/library"], [42, "/library"], [{ returnTo: "/sets" }, "/library"], ["", "/library"],
    ["//example.invalid", "/library"], ["/\\example.invalid", "/library"], ["\\example.invalid", "/library"],
    ["https://example.invalid/sets", "/library"], ["javascript:alert(1)", "/library"], ["data:text/html,hello", "/library"],
    ["/%2fexample.invalid", "/library"], ["%2f%2fexample.invalid", "/library"], ["/%5cexample.invalid", "/library"],
    ["/%252fexample.invalid", "/library"], ["/%255cexample.invalid", "/library"], ["/sets\n", "/library"],
    ["/sets?x=%0d%0a", "/library"], ["/sets\u007f", "/library"], ["/" + "x".repeat(512), "/library"],
    ["/auth/callback", "/library"], ["/auth/anything?code=x", "/library"], ["/AUTH/callback", "/library"],
    ["/a/../auth/callback", "/library"], ["/%61uth/callback", "/library"], ["/%2e%2e/auth/callback", "/library"],
    ["/a/..//example.invalid", "/library"], ["/%", "/library"],
  ])("validates %j", (input, expected) => expect(safeReturnTo(input)).toBe(expected));
  it("uses an explicit local fallback", () => expect(safeReturnTo("//bad", "/sets")).toBe("/sets"));
});

describe("callbackError", () => {
  it.each([
    ["access_denied", "Sign-in was cancelled or access was denied. Please try again."],
    ["login_required", "Please sign in again to continue."],
    ["interaction_required", "Sign-in needs your attention. Please try again."],
    ["invalid_request", "The sign-in request could not be accepted. Please try again."],
    ["server_error", "The sign-in service is unavailable. Please try again later."],
    ["temporarily_unavailable", "The sign-in service is temporarily unavailable. Please try again later."],
    ["unknown", signInError], ["constructor", signInError], ["", signInError],
  ])("maps %s to a fixed message", (code, message) => {
    expect(callbackError(`?error=${code}&error_description=PROVIDER-FREE-TEXT&message=UNTRUSTED`)).toEqual({ message });
  });
  it("ignores free text without an error code", () => expect(callbackError("?error_description=UNTRUSTED")).toBeUndefined());
});

describe("callback guard", () => {
  it("shares pending and settled exchanges across duplicate effects", async () => {
    const guard = createCallbackGuard<string>();
    const exchange = vi.fn(async () => "user-in-memory");
    const first = guard.run("https://app.example.invalid/auth/callback?code=one&state=s", exchange);
    expect(guard.run("https://app.example.invalid/auth/callback?code=one&state=s", exchange)).toBe(first);
    await expect(first).resolves.toBe("user-in-memory");
    expect(guard.run("https://app.example.invalid/auth/callback?code=one&state=s", exchange)).toBe(first);
    expect(exchange).toHaveBeenCalledTimes(1);
    await guard.run("https://app.example.invalid/auth/callback?code=two&state=s2", exchange);
    expect(exchange).toHaveBeenCalledTimes(2);
    guard.clear();
    await guard.run("https://app.example.invalid/auth/callback?code=two&state=s2", exchange);
    expect(exchange).toHaveBeenCalledTimes(3);
  });
  it("never retries a rejected callback on a second effect", async () => {
    const guard = createCallbackGuard<never>();
    const exchange = vi.fn(async () => { throw new Error("invalid state"); });
    await expect(guard.run("callback", exchange)).rejects.toThrow("invalid state");
    await expect(guard.run("callback", exchange)).rejects.toThrow("invalid state");
    expect(exchange).toHaveBeenCalledTimes(1);
  });
});
