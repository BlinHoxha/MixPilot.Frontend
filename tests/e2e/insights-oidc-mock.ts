import type { Page } from "@playwright/test";

// A minimal OpenID Connect provider served through page.route for the identity project. It supports exactly what the web app's
// oidc-client-ts configuration needs: discovery, the authorize redirect (code flow with PKCE), and a token response with an
// unsigned id token (oidc-client-ts reads the claims but does not verify signatures). No real network or account is involved.

export const authority = "http://127.0.0.1:5174/idp";
export const clientId = "mixpilot-web-test";

export type Account = { key: string; sub: string; name: string; accessToken: string };

const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

export type IdentityOptions = {
  authority?: string;
  endSession?: boolean;
  error?: string;
  missingState?: boolean;
  mismatchedState?: boolean;
  missingCode?: boolean;
  failExchange?: boolean;
  expiresIn?: number;
  refreshToken?: boolean;
  tamperReturnTo?: string;
};

export async function mockIdentityProvider(page: Page, accounts: Record<string, Account>, initial: string, options: IdentityOptions = {}) {
  const issuer = options.authority ?? authority;
  const state = { current: initial, issued: [] as { code: string; account: string; nonce?: string }[], signIns: [] as string[],
    tokenRequests: 0, refreshRequests: 0, authorize: [] as Record<string, string>[], logouts: [] as Record<string, string>[], idTokens: [] as string[] };
  await page.route(`${issuer}/**`, async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.slice("/idp".length);
    if (path === "/.well-known/openid-configuration")
      return route.fulfill({ json: { issuer, authorization_endpoint: `${issuer}/authorize`, token_endpoint: `${issuer}/token`,
        ...(options.endSession ? { end_session_endpoint: `${issuer}/logout` } : {}),
        jwks_uri: `${issuer}/jwks`, response_types_supported: ["code"], subject_types_supported: ["public"],
        id_token_signing_alg_values_supported: ["RS256"], code_challenge_methods_supported: ["S256"] } });
    if (path === "/jwks") return route.fulfill({ json: { keys: [] } });
    if (path === "/logout") {
      state.logouts.push(Object.fromEntries(url.searchParams));
      return route.fulfill({ status: 302, headers: { location: url.searchParams.get("post_logout_redirect_uri")! } });
    }
    if (path === "/authorize") {
      state.authorize.push(Object.fromEntries(url.searchParams));
      const redirect = url.searchParams.get("redirect_uri")!;
      const code = `code-${state.issued.length + 1}`;
      state.issued.push({ code, account: state.current, nonce: url.searchParams.get("nonce") ?? undefined });
      state.signIns.push(state.current);
      const target = new URL(redirect);
      if (options.error) {
        target.searchParams.set("error", options.error);
        target.searchParams.set("error_description", "PROVIDER-FREE-TEXT");
      } else if (!options.missingCode) target.searchParams.set("code", code);
      if (!options.missingState) target.searchParams.set("state", options.mismatchedState ? "unmatched-state" : url.searchParams.get("state")!);
      if (options.tamperReturnTo !== undefined) {
        return route.fulfill({ contentType: "text/html", body: `<script>
          const key = 'oidc.' + ${JSON.stringify(url.searchParams.get("state"))};
          const value = JSON.parse(sessionStorage.getItem(key));
          value.data = { returnTo: ${JSON.stringify(options.tamperReturnTo)} };
          sessionStorage.setItem(key, JSON.stringify(value));
          location.replace(${JSON.stringify(target.toString())});
        </script>` });
      }
      return route.fulfill({ status: 302, headers: { location: target.toString() } });
    }
    if (path === "/token") {
      const form = new URLSearchParams(request.postData() ?? "");
      if (form.get("grant_type") === "refresh_token") {
        state.refreshRequests++;
        return route.fulfill({ status: 400, json: { error: "invalid_grant", error_description: "PROVIDER-FREE-TEXT" } });
      }
      state.tokenRequests++;
      if (options.failExchange) return route.fulfill({ status: 400, json: { error: "invalid_grant", error_description: "PROVIDER-FREE-TEXT" } });
      const issued = state.issued.find((entry) => entry.code === form.get("code"));
      if (!issued) return route.fulfill({ status: 400, json: { error: "invalid_grant" } });
      const account = accounts[issued.account]!;
      const seconds = Math.floor(Date.now() / 1000);
      const idToken = `${base64url({ alg: "none", typ: "JWT" })}.${base64url({ iss: issuer, sub: account.sub, aud: clientId,
        iat: seconds, exp: seconds + 3600, name: account.name, ...(issued.nonce ? { nonce: issued.nonce } : {}) })}.`;
      state.idTokens.push(idToken);
      return route.fulfill({ json: { access_token: account.accessToken, token_type: "Bearer", expires_in: options.expiresIn ?? 3600,
        scope: options.refreshToken ? "openid profile offline_access" : "openid profile", id_token: idToken,
        ...(options.refreshToken ? { refresh_token: "mock-refresh-only" } : {}) } });
    }
    return route.fulfill({ status: 404, json: { error: "not_found" } });
  });
  return {
    state,
    /** The next sign-in will be for this account. */
    use(key: string) { state.current = key; },
  };
}
