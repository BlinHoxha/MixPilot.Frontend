export class AuthConfigError extends Error {
  constructor() {
    super("Sign-in is misconfigured. Please contact the workspace administrator.");
    this.name = "AuthConfigError";
  }
}

export type AuthConfig = {
  authority: string;
  clientId: string;
  scope: string;
  resource?: string;
  extraQueryParams: Record<string, string>;
  googleParams?: Record<string, string>;
  refreshTokens: boolean;
};
// Reject URL/configuration control characters before URL normalisation strips them.
// eslint-disable-next-line no-control-regex
const controls = /[\u0000-\u001f\u007f]/;
const reserved = new Set([
  "client_id", "client_secret", "redirect_uri", "response_type", "response_mode",
  "scope", "state", "nonce", "resource", "request", "request_uri",
  "id_token_hint", "access_token", "refresh_token", "id_token",
]);

export function readAuthConfig(env: Record<string, string | undefined>): AuthConfig | undefined {
  const authority = env.VITE_OIDC_AUTHORITY?.trim();
  const clientId = env.VITE_OIDC_CLIENT_ID?.trim();
  if (!authority || !clientId) return undefined;
  const invalid = () => { throw new AuthConfigError(); };
  let url: URL;
  try { url = new URL(authority); } catch { return invalid(); }
  if ((url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname)))
    || url.username || url.password || url.search || url.hash || controls.test(authority)
    || clientId.length > 256 || controls.test(clientId)) invalid();
  const scope = env.VITE_OIDC_SCOPE?.trim() || "openid profile";
  if (controls.test(scope) || !scope.split(/\s+/).includes("openid")) invalid();
  const extraQueryParams: Record<string, string> = {};
  const audience = env.VITE_OIDC_AUDIENCE?.trim();
  const resource = env.VITE_OIDC_RESOURCE?.trim() || undefined;
  if ([audience, resource].some(value => value && (value.length > 256 || controls.test(value)))) invalid();
  if (audience) extraQueryParams.audience = audience;
  let googleParams: Record<string, string> | undefined;
  if (env.VITE_OIDC_GOOGLE_PARAMS?.trim()) {
    googleParams = {};
    const params = [...new URLSearchParams(env.VITE_OIDC_GOOGLE_PARAMS)];
    if (!params.length || params.length + Object.keys(extraQueryParams).length > 8) invalid();
    for (const [key, value] of params) {
      if (!/^[a-z][a-z0-9_]{0,63}$/.test(key) || reserved.has(key) || key.startsWith("code_challenge")
        || key === "code_verifier" || value.length > 256 || controls.test(value)
        || Object.hasOwn(googleParams, key) || Object.hasOwn(extraQueryParams, key)
        || ["__proto__", "constructor", "prototype"].includes(key)) invalid();
      googleParams[key] = value;
    }
  }
  return { authority, clientId, scope, resource, extraQueryParams, googleParams,
    refreshTokens: scope.split(/\s+/).includes("offline_access") };
}

export function safeReturnTo(value: unknown, fallback = "/library"): string {
  if (typeof value !== "string" || value.length > 512) return fallback;
  const unsafe = (path: string) => !path.startsWith("/") || path.startsWith("//")
    || path.includes("\\") || controls.test(path) || /%[0-9a-f]{2}/i.test(path);
  // One decode, then reject residual escapes as well as URL-normalised callback paths.
  let decoded: string;
  try { decoded = decodeURIComponent(value); } catch { return fallback; }
  if (unsafe(decoded) || value.includes("\\") || controls.test(value)) return fallback;
  const url = new URL(decoded, "http://localhost");
  if (url.origin !== "http://localhost" || url.pathname.startsWith("//") || /^\/auth(?:\/|$)/i.test(url.pathname)) return fallback;
  // Preserve the exact local query/hash encoding used by the original deep link.
  const original = new URL(value, "http://localhost");
  return original.pathname + original.search + original.hash;
}

export const signInError = "Sign-in could not be completed. Please try again.";
export function callbackError(search: string): { message: string } | undefined {
  const params = new URLSearchParams(search);
  if (!params.has("error")) return undefined;
  const messages: Record<string, string> = {
    access_denied: "Sign-in was cancelled or access was denied. Please try again.",
    login_required: "Please sign in again to continue.",
    interaction_required: "Sign-in needs your attention. Please try again.",
    invalid_request: "The sign-in request could not be accepted. Please try again.",
    server_error: "The sign-in service is unavailable. Please try again later.",
    temporarily_unavailable: "The sign-in service is temporarily unavailable. Please try again later.",
  };
  const code = params.get("error")!;
  return { message: Object.hasOwn(messages, code) ? messages[code]! : signInError };
}

// Retain the settled promise too: a second callback effect must never reuse a code.
export function createCallbackGuard<T>() {
  let current: { url: string; promise: Promise<T> } | undefined;
  return {
    run(url: string, exchange: () => Promise<T>): Promise<T> {
      if (current?.url === url) return current.promise;
      const promise = Promise.resolve().then(exchange);
      current = { url, promise };
      return promise;
    },
    clear() { current = undefined; },
  };
}
