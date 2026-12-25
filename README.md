# MixPilot Frontend

One frontend workspace with a React web workstation, an Expo mobile companion and two small shared TypeScript packages. It stays separate from `Framework.sln` and `MixPilot.sln`. There is no frontend base-repository/base-service hierarchy.

## Start on this Windows machine

From `C:\Users\blinh\source\repos\MixPilot.Frontend`:

```powershell
# One-time setup; installs Node 22 and pnpm locally, without changing system Node.
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Setup.ps1

# Start the web app.
powershell -NoProfile -ExecutionPolicy Bypass -File scripts/Run.ps1 dev
```

Open **http://localhost:5173** or **http://127.0.0.1:5173**. The web app connects to **http://localhost:5290** by default. Start PostgreSQL, apply MixPilot's migrations and start `MixPilot.Api` using the backend README. This frontend does not start or configure your database.

Setup creates ignored `apps/web/.env.local` and `apps/mobile/.env.local` from their examples, only if missing. Local development identity requires both the frontend opt-in and the backend's `Development` identity. Production web builds always ignore the development identity flag.

With Node 22.12+ and pnpm 10.32.1 already installed, use `pnpm install --frozen-lockfile`, copy the example env files, then `pnpm dev`.

## What works in this increment

- Responsive dark workstation based on the supplied template: home, library, set builder, saved sets, playlists and preferences.
- Library: paginated track/artist/album/label search, exact genre/subgenre/tag and missing energy/BPM/key filters, release-date sorting, metadata registration/edit/delete, detail view and authorized CSV metadata import. When enabled by the API, import Rekordbox collection XML (up to 16 MiB), review import counts and find tracks missing energy. Album, label, release date, subgenre and tags are editable; detail tag chips apply the tag filter. Blank BPM/key/energy values stay unknown.
- Playlists: create an ordered collection from selected library tracks, then rename it, reorder or remove tracks, and delete it from the playlist detail page.
- Set builder: structured constraints, capability-gated prompt preview, durable generation jobs with progress and cancellation, saved plans, add/remove/reorder tracks, lock/unlock, save revisions, approve versions, regenerate unlocked tracks, view history, and BPM/key/energy metadata charts. When enabled by the API, download M3U8 (any DJ software) or Rekordbox XML playlists: the selected historical version, otherwise the approved version or latest when none is approved. Save or discard edits first; exports report tracks skipped for missing file locations.
- Dashboard: recent set-generation jobs with status and result links.
- Alternative journeys, when advertised by the API: compare distinct drafts with health, energy, overlap and full track lists, then save a chosen journey. Compare again after changing requirements; saving uses the current library.
- Live, when advertised by the API: pick the now-playing track on the web Live page or mobile Live tab, choose energy direction, BPM window, genre and territory, then see ranked next tracks and their reasons. Play next keeps an ordered played list; Undo last restores the previous track. Web sessions survive reloads in the current browser tab; Start over clears them. The mobile session lasts in component state. Play history stays on the client.
- Set alternatives, when advertised by the API: suggest ranked replacements for an unlocked track in the latest saved version, inspect scores and reasons, then choose a track and Save changes. Save or discard local edits before requesting suggestions.
- Set health, when advertised by the API: view overall and weighted metadata scores, coverage warnings and transition hints for each saved version. Open suggestions from a flagged or workable transition, compare predicted set health and highlight the best improvement. The energy chart overlays the saved target curve; save local edits to refresh health and targets.
- Set explanations through MixPilot's existing Framework-backed endpoint, when advertised by capabilities.
- Insights, when advertised by the API (`libraryInsights`): an Overview and a Tracks view of how the library appears in your saved sets. This is planned usage from saved sets, never a record of what was used in a live set. Utilization, groups (not in any saved set, not used recently, in a recent saved set), most used tracks, top artists, genres and subgenres, and saved-set activity, for all saved sets or approved sets only, over all time or a selected period. The groups always use all saved-set history; a period only adds separate in-period counts. Saved sets whose stored plan cannot be read are reported as incomplete and the affected results are marked Provisional. Filters are kept in the page, not in the URL; Refresh updates the visible tab.
- Rediscovery in the set builder, when advertised by the API (`rediscovery`): an opt-in preference for tracks your saved sets have neglected (not in any saved set, recently imported, not used recently, in only one saved set), with the saved sets used and the day thresholds. It is off by default and then nothing is sent. It applies to journey comparison, generation and regeneration; each set or journey draft shows whether it was applied, why not, and which tracks were chosen. It rests on saved sets only: appearing in a saved set is planned use, not a record that a track was played.
- Shared generated OpenAPI operations, envelope handling, ProblemDetails including validation fields and trace IDs, cancellation, request timeouts, no automatic mutation retries, and expected-revision writes.
- Web OIDC code + PKCE integration shell, memory-only access tokens, identity-scoped query caches and cache clearing on session end.
- Expo companion preview: library search/details and saved-set browsing/review using the same API client.
- Demo workflow: save energy directly from each library row, close a completed CSV import with Done, and watch elapsed time during prompt preview. When advertised by the API, failed generation explains each eligibility filter with one-click clearing of genre, mood or vocals; suggestions compare scores with the current track; saved sets can be deleted with confirmation and revision checks. Save or discard edits before deleting a set.

## What is intentionally pending

Audio upload/playback, waveforms and signal analysis, SignalR, external discovery, additional DJ export formats, subscriptions, notifications, richer artwork, favorites and recommendations depend on additional backend capabilities. The app does not simulate them. Set planning is deterministic; the local explanation provider is extractive rather than an LLM. Prompt preview can use the backend's Development-only Ollama option; see the backend README for setup.

Mobile production sign-in, native secure credential storage, mobile editing/quick-save and full native device testing are follow-up work. The native preview is development-only and deliberately blocks release mode until real authentication is integrated. Responsive web is functional separately from the native app.

Web OIDC requires your real authority, public client ID, scope/resource, backend audience and registered redirect `http://localhost:5173/auth/callback` (HTTPS on deployment). Account-provider login and renewal have not been verified against a live provider. Access tokens are not persisted; reloading requires sign-in again. Do not place secrets in `VITE_*` or `EXPO_PUBLIC_*` variables. AI provider credentials remain exclusively in the backend.

## Web sign-in configuration

Set `VITE_DEV_IDENTITY=false` for the OIDC shell. `VITE_OIDC_AUTHORITY` (for example `https://tenant.example.invalid`) and
`VITE_OIDC_CLIENT_ID` (public client, for example `mixpilot-web`) enable sign-in. A missing or blank value keeps the
not-configured screen; invalid configuration shows a fixed misconfiguration message and starts no redirect.
Authority must use HTTPS; HTTP is accepted only for `localhost` or `127.0.0.1`. Client secrets are never supported.

- `VITE_OIDC_SCOPE`: default `openid profile`. Include the provider's API scopes as needed and `offline_access` for refresh tokens.
- `VITE_OIDC_RESOURCE`: optional resource identifier, such as `api://example.invalid/api`.
- `VITE_OIDC_AUDIENCE`: optional authorize `audience`, such as the Auth0-style `https://api.example.invalid`.
- `VITE_OIDC_GOOGLE_PARAMS`: optional URL-encoded authorize parameters; enables **Continue with Google**. Examples:
  `connection=google-oauth2` or `domain_hint=google.com`. The provider decides their meaning; the app has no provider-specific branching.
  At most 8 total extra parameters, lowercase names up to 64 characters and values up to 256 characters are accepted.
  Reserved protocol parameters (`client_id`, `redirect_uri`, `response_type`, `scope`, `state`, `nonce`, `code_challenge*`, etc.) are rejected.

An Entra-style scope example is `openid profile offline_access api://example.invalid/api/access`.
These are placeholders and configuration examples, not provider registrations. Register the exact callback
`<origin>/auth/callback`, post-logout URL `<origin>/` and allowed web origin with the provider. Allow the frontend origin
in backend `Cors:AllowedOrigins` and ensure the backend's authority/audience and required claims match its token validation.
The original local path and query travel only in OIDC transaction state; after callback they are revalidated, with `/library`
as the fallback. Callback errors show fixed messages and remove callback parameters from the URL.

Access, refresh and ID tokens and the user object remain only in memory. Only temporary PKCE transaction state is in
`sessionStorage`, removed on every callback outcome. Reloading starts signed out. Renewal uses a refresh token only when
`offline_access` is configured and the provider issues one; enable refresh-token rotation on that provider. There is no silent
iframe or third-party-cookie fallback. Without a refresh token, sign in again after expiry. A renewal failure, expiry or 401
ends the local session and displays **Your session expired. Sign in again.** API calls cannot send expired tokens.
User sign-out clears the local user and query cache first, then uses the advertised `end_session_endpoint` with the in-memory
ID token hint and app origin; without that endpoint sign-out stays local. Expiry and 401 never redirect to provider logout.

Live-provider compatibility, renewal against a real provider, and the claims the API requires are all **unverified**.
No hosted provider, tenant or production claim mapping is selected or tested by this shell work.

Mock-provider browser tests use port **5174** (`identity`: existing identity regression plus `auth-shell.spec.ts`) and
**5175** (`identity-google`: Google entry and failing refresh). Desktop/mobile-web regression remains on **5173** and skips
both identity specs. Check all three ports are free before starting; never reuse another session's server. Run with `CI=1`
to disable server reuse, at most four workers. Repeat both identity projects five times before review, then the existing
desktop/mobile-web suite. These tests do not establish real-provider compatibility.

## Workspace

```text
apps/web/src/
  app/                  Routing and shell
  components/           Reused web controls and feedback
  core/                 Web session and query setup
  features/library/     Personal library workflows
  features/sets/        Set editor, charts and explanations
  features/workspace/   Dashboard, collections and profile
apps/mobile/            Expo Router screens and native presentation
packages/api-client/    OpenAPI snapshot, generated types, typed transport
packages/shared/        Pure validation, formatting and theme tokens
```

Share types and pure logic; keep browser/native presentation and session storage inside their apps. Additional packages and global state stores should be introduced only when an actual use case needs them.

## Contracts and checks

```powershell
# Import a freshly exported backend schema and regenerate the client.
$env:MIXPILOT_OPENAPI = '..\MixPilot\docs\openapi.json'
pnpm contracts:generate
pnpm contracts:check
pnpm check
pnpm exec playwright install chromium
pnpm test:e2e
pnpm --filter @mixpilot/mobile export:android
```

Unset `MIXPILOT_OPENAPI` when the backend checkout is unavailable. CI checks generated output against the committed snapshot; supplying this variable additionally checks the backend snapshot itself. Backend tests enforce a success-response schema on every operation. Do not edit `generated.ts` manually.

Browser tests intercept the API using test-only fixtures. They verify frontend workflows and responsive behavior, not a live PostgreSQL/API deployment. Unit tests cover transport, auth failures, conflict/field-error handling, cancellation, 204 deletes and input validation. Native export validates bundling, not device behavior.

## Dependency audit policy

`pnpm audit:policy` (also a CI step) reads `pnpm audit --json` for the whole workspace and for the production graph and classifies each finding: **web** (shipped web runtime: `apps/web`, `packages/shared`, `packages/api-client`), **tooling** (lint, test and build tools, development servers) or **mobile** (reached only through `apps/mobile`, the mobile preview, which is not part of the local v0.1 distribution). A high or critical finding in the web class and a critical finding in the tooling class fail the job unless `docs/audit-exceptions.json` holds a reviewed, unexpired exception for that advisory id, package and version; every other finding, including the mobile ones, is printed and never hidden. An audit that cannot be read fails closed. Advisories are never muted in the package manager settings. For a hosted beta the full high and critical graph, mobile included, becomes blocking.

## Mobile development

Run `pnpm mobile` or `scripts/Run.ps1 mobile`. Android emulator API default: `http://10.0.2.2:5290`. Physical devices need your PC's reachable LAN address in `EXPO_PUBLIC_API_URL`, a suitable backend listener and local firewall configuration. The default localhost-bound API cannot be reached from a physical device. This project has not changed firewall settings. Use an SDK-compatible Expo development environment; iOS native builds require a Mac or a configured build service.

## References

Implementation follows the supplied frontend guide's foundation-first roadmap, adapted to the actual MixPilot API and the user's preference for minimal abstractions. Current tooling compatibility was checked against [Vite](https://vite.dev/guide/), [Expo monorepos](https://docs.expo.dev/guides/monorepos/), [Expo's dependency manifest](https://unpkg.com/expo@57.0.27/bundledNativeModules.json) and [OpenAPI TypeScript](https://openapi-ts.dev/introduction).
