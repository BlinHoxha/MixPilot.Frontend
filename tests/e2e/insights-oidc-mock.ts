import type { Page } from "@playwright/test";

// A minimal OpenID Connect provider served through page.route for the identity project. It supports exactly what the web app's
// oidc-client-ts configuration needs: discovery, the authorize redirect (code flow with PKCE), and a token response with an
// unsigned id token (oidc-client-ts reads the claims but does not verify signatures). No real network or account is involved.

export const authority = "http://127.0.0.1:5174/idp";
export const clientId = "mixpilot-web-test";

export type Account = { key: string; sub: string; name: string; accessToken: string };

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

export async function mockIdentityProvider(page: Page, accounts: Record<string, Account>, initial: string) {
  const state = { current: initial, issued: [] as { code: string; account: string; nonce?: string }[], signIns: [] as string[] };
  await page.route(`${authority}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice("/idp".length);
    if (path === "/.well-known/openid-configuration")
      return route.fulfill({ json: { issuer: authority, authorization_endpoint: `${authority}/authorize`, token_endpoint: `${authority}/token`,
        jwks_uri: `${authority}/jwks`, response_types_supported: ["code"], subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"], code_challenge_methods_supported: ["S256"] } });
    if (path === "/jwks") return route.fulfill({ json: { keys: [] } });
    if (path === "/authorize") {
      const redirect = url.searchParams.get("redirect_uri")!;
      const code = `code-${state.issued.length + 1}`;
      state.issued.push({ code, account: state.current, nonce: url.searchParams.get("nonce") ?? undefined });
      state.signIns.push(state.current);
      const target = new URL(redirect);
      target.searchParams.set("code", code);
      target.searchParams.set("state", url.searchParams.get("state")!);
      return route.fulfill({ status: 302, headers: { location: target.toString() } });
    }
    if (path === "/token") {
      const form = new URLSearchParams(request.postData() ?? "");
      const issued = state.issued.find((entry) => entry.code === form.get("code"));
      if (!issued) return route.fulfill({ status: 400, json: { error: "invalid_grant" } });
      const account = accounts[issued.account]!;
      const seconds = Math.floor(Date.now() / 1000);
      const idToken = `${base64url({ alg: "none", typ: "JWT" })}.${base64url({ iss: authority, sub: account.sub, aud: clientId,
        iat: seconds, exp: seconds + 3600, name: account.name, ...(issued.nonce ? { nonce: issued.nonce } : {}) })}.`;
      return route.fulfill({ json: { access_token: account.accessToken, token_type: "Bearer", expires_in: 3600, scope: "openid profile", id_token: idToken } });
    }
    return route.fulfill({ status: 404, json: { error: "not_found" } });
  });
  return {
    state,
    /** The next sign-in will be for this account. */
    use(key: string) { state.current = key; },
  };
}
