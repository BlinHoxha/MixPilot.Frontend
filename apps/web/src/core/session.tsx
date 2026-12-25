import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type { ReactNode } from "react";
import {
  UserManager,
  WebStorageStateStore,
  InMemoryWebStorage,
} from "oidc-client-ts";
import type { User } from "oidc-client-ts";
import { createMixPilotApi } from "@mixpilot/api-client";
import type { MixPilotApi } from "@mixpilot/api-client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { shouldRetry } from "@mixpilot/api-client";
import { AuthConfigError, callbackError, createCallbackGuard, readAuthConfig, safeReturnTo, signInError } from "./authConfig";
import type { AuthConfig } from "./authConfig";

const development =
  import.meta.env.DEV && import.meta.env.VITE_DEV_IDENTITY === "true";
let config: AuthConfig | undefined;
let configurationError = "";
try { config = readAuthConfig(import.meta.env); }
catch (error) { configurationError = error instanceof AuthConfigError ? error.message : new AuthConfigError().message; }
const transactionStore = new WebStorageStateStore({ store: window.sessionStorage });
const callbackGuard = createCallbackGuard<User>();
const expiredMessage = "Your session expired. Sign in again.";
let sessionEnded = false;
let deliberatelySignedOut = false;
const manager =
  config
    ? new UserManager({
        authority: config.authority,
        client_id: config.clientId,
        redirect_uri: `${window.location.origin}/auth/callback`,
        post_logout_redirect_uri: window.location.origin,
        response_type: "code",
        scope: config.scope,
        resource: config.resource,
        extraQueryParams: config.extraQueryParams,
        // Tokens remain in memory; only PKCE transaction state survives the redirect.
        userStore: new WebStorageStateStore({
          store: new InMemoryWebStorage(),
        }),
        stateStore: transactionStore,
        automaticSilentRenew: true,
      })
    : undefined;

type Session = {
  identity: string;
  name: string;
  api: MixPilotApi;
  signOut: () => void;
};
const Context = createContext<Session | null>(null);
export function useSession() {
  const value = useContext(Context);
  if (!value) throw Error("Session unavailable");
  return value;
}

function SignedIn({
  identity,
  name,
  children,
  signOut,
  expire,
}: {
  identity: string;
  name: string;
  children: ReactNode;
  signOut: () => void;
  expire: () => void;
}) {
  const queryClient = useMemo(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15000, retry: shouldRetry },
          mutations: { retry: false },
        },
      }),
    [],
  );
  const api = useMemo(
    () =>
      createMixPilotApi({
        baseUrl: import.meta.env.VITE_API_URL || "http://localhost:5290",
        getAccessToken: async () => {
          if (development) return undefined;
          const user = await manager?.getUser();
          if (sessionEnded || !user || user.expired) {
            expire();
            throw new Error(expiredMessage);
          }
          return user.access_token;
        },
        onUnauthorized: () => {
          if (!development) expire();
        },
      }),
    [expire],
  );
  useEffect(
    () => () => {
      void queryClient.cancelQueries();
      queryClient.clear();
    },
    [queryClient],
  );
  return (
    <Context.Provider value={{ identity, name, api, signOut }}>
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    </Context.Provider>
  );
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(development || !manager);
  const [error, setError] = useState("");
  const expire = useCallback(() => {
    if (deliberatelySignedOut) return;
    sessionEnded = true;
    setError(expiredMessage);
    setUser(null);
    callbackGuard.clear();
    manager?.stopSilentRenew();
    void manager?.removeUser();
  }, []);
  useEffect(() => {
    if (!manager || development) return;
    let active = true;
    const load = (value: User) => {
      if (sessionEnded) {
        manager.stopSilentRenew();
        void manager.removeUser();
        return;
      }
      // No silent iframe fallback, even when a provider omits a refresh token.
      if (!config?.refreshTokens || !value.refresh_token) manager.stopSilentRenew();
      if (value.expired) expire();
      else setUser(value);
    };
    const unload = () => setUser(null);
    manager.events.addUserLoaded(load);
    manager.events.addUserUnloaded(unload);
    manager.events.addAccessTokenExpired(expire);
    manager.events.addSilentRenewError(expire);
    const callback = window.location.pathname === "/auth/callback";
    const url = window.location.href;
    const failure = callbackError(window.location.search);
    const processCallback = () => callbackGuard.run(url, async () => {
      try {
        const params = new URL(url).searchParams;
        if (!params.get("state")) {
          await manager.clearStaleState();
          throw new Error(signInError);
        }
        // Error responses still pass through the library to consume PKCE state.
        const value = await manager.signinRedirectCallback(url);
        if (failure || !params.get("code")) throw new Error(signInError);
        return value;
      } finally {
        // Also remove orphaned transactions after missing/mismatched state.
        for (const key of await transactionStore.getAllKeys()) await transactionStore.remove(key);
      }
    });
    void (callback ? processCallback() : manager.getUser())
      .then((value) => {
        if (!active) return;
        if (value) load(value);
        else setUser(null);
        if (callback) {
          const state = value?.state as { returnTo?: unknown } | undefined;
          window.history.replaceState({}, "", safeReturnTo(state?.returnTo));
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
      })
      .catch(async () => {
        if (!active) return;
        await manager.removeUser();
        setUser(null);
        setError(failure?.message || signInError);
        if (callback) {
          window.history.replaceState({}, "", "/");
          window.dispatchEvent(new PopStateEvent("popstate"));
        }
      })
      .finally(() => { if (active) setReady(true); });
    return () => {
      active = false;
      manager.events.removeUserLoaded(load);
      manager.events.removeUserUnloaded(unload);
      manager.events.removeAccessTokenExpired(expire);
      manager.events.removeSilentRenewError(expire);
    };
  }, [expire]);
  const signIn = (google = false) => {
    deliberatelySignedOut = false;
    sessionEnded = false;
    setError("");
    callbackGuard.clear();
    manager?.startSilentRenew();
    void manager?.signinRedirect({
      state: { returnTo: safeReturnTo(window.location.pathname === "/" && !window.location.search
        ? undefined : window.location.pathname + window.location.search) },
      extraQueryParams: { ...config?.extraQueryParams, ...(google ? config?.googleParams : {}) },
    }).catch(() => setError("Unable to start sign-in."));
  };
  if (!ready)
    return (
      <main className="auth-screen">
        <p role="status">Connecting your account…</p>
      </main>
    );
  if (!development && !user)
    return (
      <main className="auth-screen">
        <div className="auth-card">
          <div className="brand-mark">M</div>
          <p className="eyebrow">YOUR NEXT SET STARTS HERE</p>
          <h1>Find your flow.</h1>
          <p>Your library. Your sound. One workspace.</p>
          {(configurationError || error) && <p role="alert">{configurationError || error}</p>}
          {manager ? (
            <button
              className="primary"
              onClick={() => signIn()}
            >
              Sign in to MixPilot
            </button>
          ) : !configurationError && (
            <p>
              Sign-in is not configured. For local development, copy{" "}
              <code>apps/web/.env.example</code> to <code>.env.local</code> and
              restart the web app.
            </p>
          )}
          {manager && config?.googleParams && <button onClick={() => signIn(true)}>Continue with Google</button>}
        </div>
      </main>
    );
  const identity = development
    ? "local-development"
    : `${user!.profile.iss}:${user!.profile.sub}`;
  const signOut = () => {
    deliberatelySignedOut = true;
    sessionEnded = true;
    const idToken = user?.id_token;
    // Commit unmount/cache cleanup before any asynchronous provider navigation.
    flushSync(() => { setUser(null); setError(""); });
    callbackGuard.clear();
    manager?.stopSilentRenew();
    void (async () => {
      await manager?.removeUser();
      window.history.replaceState({}, "", "/");
      window.dispatchEvent(new PopStateEvent("popstate"));
      if (await manager?.metadataService.getEndSessionEndpoint()) {
        await manager?.signoutRedirect({ post_logout_redirect_uri: window.location.origin, id_token_hint: idToken });
      }
    })().catch(() => setError("You are signed out. The sign-in service could not complete logout."));
  };
  return (
    <SignedIn
      key={identity}
      identity={identity}
      name={development ? "Local workspace" : user?.profile.name || "DJ"}
      signOut={signOut}
      expire={expire}
    >
      {children}
    </SignedIn>
  );
}
