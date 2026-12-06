import { describe, expect, it, vi } from "vitest";
import {
  ApiError,
  createMixPilotApi,
  errorMessage,
  intentErrorMessage,
  jobErrorMessage,
  shouldRetry,
} from "../packages/api-client/src/index";
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
describe("shared API transport", () => {
  it("posts a live request without saving, unwraps results and passes auth", async () => {
    const body = { currentTrackId: "current", playedTrackIds: ["played"], energyDirection: "up", bpmWindow: 4,
      genre: "House", territory: "HU", limit: 5 };
    const data = { currentTrackId: "current", energyDirection: "up", eligibleCount: 1,
      items: [{ trackId: "next", title: "Lift", reasons: ["BPM +1", "Compatible key", "Energy 5 → 6"] }] };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      expect(request.method).toBe("POST");
      expect(new URL(request.url).pathname).toBe("/api/v1/live/next");
      expect(request.headers.get("Authorization")).toBe("Bearer test-token");
      expect(request.headers.get("Idempotency-Key")).toBeNull();
      expect(await request.json()).toEqual(body);
      return json({ succeeded: true, data });
    });
    await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport,
      getAccessToken: async () => "test-token" }).liveNext(body)).resolves.toEqual(data);
    expect(transport).toHaveBeenCalledOnce();
  });
  it.each([400, 404])("preserves live errors (%s) without retrying", async (status) => {
    const transport = vi.fn<typeof fetch>(async () => json({ code: "not_found", detail: "Track unavailable.", traceId: "live-trace" }, status));
    await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
      .liveNext({ currentTrackId: "current", playedTrackIds: [], energyDirection: "hold", territory: "HU" }))
      .rejects.toMatchObject({ status, code: "not_found", message: "Track unavailable.", traceId: "live-trace" });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("cancels a live request through the caller signal", async () => {
    const controller = new AbortController();
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        const abort = () => reject(new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      }) });
    const pending = api.liveNext({ currentTrackId: "current", playedTrackIds: [], energyDirection: "hold", territory: "HU" }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it("previews journeys without saving and sends the chosen variant to synchronous generation", async () => {
    const requirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126, territory: "HU", excludedTrackIds: [] };
    const drafts = [{ variant: "opening", label: "Different opening", tracks: [], healthScore: null, healthGrade: null,
      overlapWithBest: 0.5, warnings: ["Underfilled"], notes: ["Small library"] }];
    const requests: { path: string; body: unknown }[] = [];
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) => {
      const request = input as Request;
      expect(request.method).toBe("POST");
      expect(request.headers.get("Idempotency-Key")).toBeNull();
      const path = new URL(request.url).pathname;
      requests.push({ path, body: await request.json() });
      return json({ succeeded: true, data: path.endsWith("/journeys") ? { drafts } : { id: "saved-set" } });
    } });
    await expect(api.setJourneys(requirements)).resolves.toEqual({ drafts });
    await expect(api.generateSet({ name: "Chosen journey", requirements, variant: "opening" })).resolves.toEqual({ id: "saved-set" });
    expect(requests).toEqual([
      { path: "/api/v1/sets/journeys", body: requirements },
      { path: "/api/v1/sets/generate", body: { name: "Chosen journey", requirements, variant: "opening" } },
    ]);
  });
  it("cancels a journeys preview through the caller signal", async () => {
    const controller = new AbortController();
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        const abort = () => reject(new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      }),
    });
    const pending = api.setJourneys({ territory: "HU", excludedTrackIds: [] }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it("preserves journeys eligibility ProblemDetails without retrying", async () => {
    const transport = vi.fn<typeof fetch>(async () => json({ code: "no_eligible_tracks", detail: "No eligible tracks.", traceId: "journey-trace" }, 422));
    await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
      .setJourneys({ territory: "HU", excludedTrackIds: [] }))
      .rejects.toMatchObject({ status: 422, code: "no_eligible_tracks", message: "No eligible tracks.", traceId: "journey-trace" });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("reads latest or historical set health and preserves unknown scores and coverage warnings", async () => {
    const result = { setId: "set-1", version: 2, score: 72, grade: "good",
      subScores: [{ name: "harmonic", score: null, weight: 35, explanation: "Missing keys." }],
      warnings: ["No usable keys."], transitions: [], tracks: [] };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      expect(request.method).toBe("GET");
      expect(new URL(request.url).pathname).toBe("/api/v1/sets/set-1/health");
      return json({ succeeded: true, data: result });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    await expect(api.setHealth("set-1")).resolves.toEqual(result);
    await expect(api.setHealth("set-1", 1)).resolves.toEqual(result);
    expect(new URL((transport.mock.calls[0]![0] as Request).url).search).toBe("");
    expect(new URL((transport.mock.calls[1]![0] as Request).url).search).toBe("?version=1");
  });
  it("cancels a health request through the caller signal", async () => {
    const controller = new AbortController();
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        const abort = () => reject(new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      }),
    });
    const pending = api.setHealth("set-1", undefined, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it("preserves health ProblemDetails without retrying", async () => {
    const transport = vi.fn<typeof fetch>(async () => json({ code: "not_found", detail: "Unknown version.", traceId: "health-trace" }, 404));
    await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
      .setHealth("set-1", 9)).rejects.toMatchObject({ status: 404, code: "not_found", message: "Unknown version.", traceId: "health-trace" });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("posts eligibility requirements and unwraps cumulative filter counts", async () => {
    const requirements = { durationSeconds: 3600, minBpm: 120, maxBpm: 126,
      mood: "Deep", hasVocals: false, territory: "HU", excludedTrackIds: ["track-2"] };
    const result = { libraryCount: 20, eligibleCount: 0, blockingFilter: "mood",
      steps: [{ filter: "mood", description: "Mood 'Deep'", remainingCount: 0 }] };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      expect(request.method).toBe("POST");
      expect(new URL(request.url).pathname).toBe("/api/v1/sets/eligibility");
      expect(await request.json()).toEqual(requirements);
      expect(request.headers.get("Idempotency-Key")).toBeNull();
      return json({ succeeded: true, data: result });
    });
    await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
      .setEligibility(requirements)).resolves.toEqual(result);
    expect(transport).toHaveBeenCalledOnce();
  });
  it("cancels an eligibility request through the caller signal", async () => {
    const controller = new AbortController();
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        const abort = () => reject(new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      }),
    });
    const pending = api.setEligibility({ territory: "HU", excludedTrackIds: [] }, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it("deletes a set with its expected revision and handles the empty 204 response", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      expect(request.method).toBe("DELETE");
      const url = new URL(request.url);
      expect(url.pathname).toBe("/api/v1/sets/set-1");
      expect(Object.fromEntries(url.searchParams)).toEqual({ expectedRevision: "7" });
      expect(request.headers.get("Idempotency-Key")).toBeNull();
      expect(await request.text()).toBe("");
      return new Response(null, { status: 204 });
    });
    await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
      .deleteSet("set-1", 7)).resolves.toBeUndefined();
    expect(transport).toHaveBeenCalledOnce();
  });
  it.each([[404, "not_found"], [409, "revision_conflict"]] as const)(
    "preserves set deletion %s %s without retrying", async (status, code) => {
      const transport = vi.fn<typeof fetch>(async () => json({ code, detail: "Set changed.", traceId: "delete-trace" }, status));
      await expect(createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
        .deleteSet("set-1", 1)).rejects.toMatchObject({ status, code, message: "Set changed.", traceId: "delete-trace" });
      expect(transport).toHaveBeenCalledOnce();
    });
  it.each(["m3u8", "rekordbox"] as const)("exports %s with the optional version and parses file metadata", async (format) => {
    const result = { setId: "set-1", version: 2, format, fileName: "Été v2.xml",
      mediaType: "application/xml", content: "<DJ_PLAYLISTS />", includedCount: 1,
      skippedTracks: [{ position: 2, trackId: "track-2", artist: "夜", title: "Missing" }] };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      expect(request.method).toBe("GET");
      expect(new URL(request.url).pathname).toBe("/api/v1/sets/set-1/export");
      return json({ succeeded: true, data: result });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    await expect(api.exportSet("set-1", format)).resolves.toEqual(result);
    await expect(api.exportSet("set-1", format, 2)).resolves.toEqual(result);
    expect(Object.fromEntries(new URL((transport.mock.calls[0]![0] as Request).url).searchParams))
      .toEqual({ format });
    expect(Object.fromEntries(new URL((transport.mock.calls[1]![0] as Request).url).searchParams))
      .toEqual({ format, version: "2" });
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it.each([[422, "export_no_file_locations"], [404, "not_found"], [400, "validation_failed"]] as const)(
    "preserves export ProblemDetails for %s %s", async (status, code) => {
      const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async () =>
        new Response(JSON.stringify({ detail: "Export failed.", code, traceId: "export-trace",
          errors: { format: ["Check the format."] } }), {
          status, headers: { "Content-Type": "application/problem+json" },
        }),
      });
      await expect(api.exportSet("set-1", "m3u8")).rejects.toMatchObject({
        status, code, message: "Export failed.", traceId: "export-trace",
        fields: { format: ["Check the format."] },
      });
    });
  it("cancels an export request through the caller signal", async () => {
    const controller = new AbortController();
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        const abort = () => reject(new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      }),
    });
    const pending = api.exportSet("set-1", "m3u8", undefined, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it.each(["energy", "bpm", "key"] as const)("combines the missing %s filter with search and paging", async (missing) => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      expect(Object.fromEntries(new URL((input as Request).url).searchParams)).toEqual({
        Missing: missing, Search: "late night", Genre: "House", PageNumber: "2", PageSize: "20",
      });
      return json({ succeeded: true, data: { items: [], totalCount: 0, totalPages: 0 } });
    });
    await createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport })
      .tracks({ missing, search: "late night", genre: "House", pageNumber: 2, pageSize: 20 });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("omits the missing filter when no value is selected", async () => {
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) => {
      expect(new URL((input as Request).url).searchParams.has("Missing")).toBe(false);
      return json({ succeeded: true, data: { items: [] } });
    } });
    await api.tracks({ missing: undefined });
  });
  it.each(["string", "blob"])("uploads raw Rekordbox %s content with authorization and an explicit idempotency key", async (kind) => {
    const xml = '\uFEFF<?xml version="1.0" encoding="UTF-8"?><DJ_PLAYLISTS><COLLECTION><TRACK Name="Été &amp; 夜" /></COLLECTION></DJ_PLAYLISTS>';
    const bytes = new TextEncoder().encode(xml);
    const result = { createdCount: 1, skippedDuplicateCount: 2, skippedInvalidCount: 3,
      missingEnergyCount: 1, missingBpmCount: 0, missingKeyCount: 1, createdTrackIds: ["track-1"] };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      const url = new URL(request.url);
      expect(request.method).toBe("POST");
      expect(url.pathname).toBe("/api/v1/imports/rekordbox");
      expect(Object.fromEntries(url.searchParams)).toEqual({ authorizationConfirmed: "true" });
      expect(request.headers.get("Content-Type")).toBe("application/xml");
      expect(request.headers.get("Idempotency-Key")).toBe("xml-attempt-1");
      expect(request.headers.get("Authorization")).toBe("Bearer test-token");
      expect(request.headers.get("Accept")).toBe("application/json");
      expect(new Uint8Array(await request.arrayBuffer())).toEqual(bytes);
      return json({ succeeded: true, data: result });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test/", fetch: transport,
      getAccessToken: async () => "test-token" });
    await expect(api.importRekordbox(kind === "string" ? xml : new Blob([bytes], { type: "text/xml" }), "xml-attempt-1"))
      .resolves.toEqual(result);
    expect(transport).toHaveBeenCalledOnce();
  });
  it("generates a fresh idempotency key for each Rekordbox upload attempt", async () => {
    const keys: (string | null)[] = [];
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) => {
      keys.push((input as Request).headers.get("Idempotency-Key"));
      return json({ succeeded: true, data: { createdCount: 0 } });
    } });
    await api.importRekordbox("<DJ_PLAYLISTS />");
    await api.importRekordbox("<DJ_PLAYLISTS />");
    expect(keys[0]).toMatch(/^[a-f0-9-]{36}$/);
    expect(keys[1]).toMatch(/^[a-f0-9-]{36}$/);
    expect(keys[1]).not.toBe(keys[0]);
  });
  it.each([
    [400, "rekordbox_invalid"], [413, "request_too_large"],
    [422, "library_limit"], [422, "authorization_required"],
  ])("preserves Rekordbox ProblemDetails for %s %s without retrying", async (status, code) => {
    const transport = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({
      detail: "Import could not complete.", code, traceId: "xml-trace",
      errors: { file: ["Check the collection export."] },
    }), { status: Number(status), headers: { "Content-Type": "application/problem+json" } }));
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    await expect(api.importRekordbox("<DJ_PLAYLISTS />")).rejects.toMatchObject({
      status, code, message: "Import could not complete.", traceId: "xml-trace",
      fields: { file: ["Check the collection export."] },
    });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("sends exact metadata filters and descending release-date sort using generated query names", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      const url = new URL((input as Request).url);
      expect(url.pathname).toBe("/api/v1/tracks");
      expect(Object.fromEntries(url.searchParams)).toEqual({
        Subgenre: "Deep House", Tag: "warm & late", SortBy: "releaseDate", Direction: "desc",
      });
      return json({ succeeded: true, data: { items: [], totalCount: 0, totalPages: 0 } });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    await api.tracks({ subgenre: "Deep House", tag: "warm & late", sortBy: "releaseDate", direction: "desc" });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("reads position alternatives with an optional limit and unwraps their items", async () => {
    const item = { trackId: "replacement-1", title: "New horizon", score: 0.923 };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      expect(request.method).toBe("GET");
      const url = new URL(request.url);
      expect(url.pathname).toBe("/api/v1/sets/set-1/positions/2/alternatives");
      return json({ succeeded: true, data: { setId: "set-1", position: 2, items: [item] } });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    expect((await api.setAlternatives("set-1", 2)).items).toEqual([item]);
    expect(new URL((transport.mock.calls[0]![0] as Request).url).search).toBe("");
    expect((await api.setAlternatives("set-1", 2, 10)).items).toEqual([item]);
    expect(new URL((transport.mock.calls[1]![0] as Request).url).search).toBe("?limit=10");
  });
  it("cancels an alternatives request through the caller signal", async () => {
    const controller = new AbortController();
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        const abort = () => reject(new DOMException("Cancelled", "AbortError"));
        signal.addEventListener("abort", abort, { once: true });
        if (signal.aborted) abort();
      }),
    });
    const pending = api.setAlternatives("set-1", 2, undefined, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it("gives reload guidance only for revision conflicts", () => {
    expect(errorMessage(new ApiError(409, "Changed.", "revision_conflict")))
      .toBe("Changed. Reload the latest data before trying again.");
    expect(errorMessage(new ApiError(409, "Remove this track from its collections.", "resource_in_use")))
      .toBe("Remove this track from its collections.");
    expect(errorMessage(new ApiError(409, "Conflict.", "resource_conflict")))
      .toBe("Conflict.");
  });
  it("reads and deletes a collection with its current revision", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      const url = new URL(request.url);
      expect(url.pathname).toBe("/api/v1/collections/collection-1");
      if (request.method === "DELETE") {
        expect(url.searchParams.get("expectedRevision")).toBe("3");
        return new Response(null, { status: 204 });
      }
      expect(request.method).toBe("GET");
      return json({ succeeded: true, data: { id: "collection-1", name: "Warm-up", revision: 3, trackIds: [] } });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    expect((await api.collection("collection-1")).name).toBe("Warm-up");
    await expect(api.deleteCollection("collection-1", 3)).resolves.toBeUndefined();
    expect(transport).toHaveBeenCalledTimes(2);
  });
  it("uses generated query parameters, bearer authentication and unwraps paginated responses", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      const url = new URL(request.url);
      expect(url.searchParams.get("PageNumber")).toBe("2");
      expect(url.searchParams.get("Search")).toBe("a & b");
      expect(request.headers.get("Authorization")).toBe("Bearer test-token");
      return json({
        succeeded: true,
        data: { items: [], totalCount: 0, totalPages: 0 },
      });
    });
    const api = createMixPilotApi({
      baseUrl: "https://api.example.test",
      fetch: transport,
      getAccessToken: async () => "test-token",
    });
    expect(await api.tracks({ pageNumber: 2, search: "a & b" })).toMatchObject({
      items: [],
    });
    expect(transport).toHaveBeenCalledTimes(1);
  });
  it("supports 204 deletes and carries the expected revision", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      expect((input as Request).url).toContain("expectedRevision=7");
      return new Response(null, { status: 204 });
    });
    await expect(
      createMixPilotApi({
        baseUrl: "https://api.example.test",
        fetch: transport,
      }).deleteTrack("track-1", 7),
    ).resolves.toBeUndefined();
  });
  it("preserves field errors, conflict codes and trace IDs without retrying mutations", async () => {
    const transport = vi.fn<typeof fetch>(async () =>
      json(
        {
          detail: "The track has changed.",
          code: "revision_conflict",
          traceId: "trace-1",
          errors: { expectedRevision: ["Stale revision"] },
        },
        409,
      ),
    );
    const api = createMixPilotApi({
      baseUrl: "https://api.example.test",
      fetch: transport,
    });
    await expect(api.deleteTrack("track-1", 1)).rejects.toMatchObject({
      status: 409,
      code: "revision_conflict",
      traceId: "trace-1",
      fields: { expectedRevision: ["Stale revision"] },
    });
    expect(transport).toHaveBeenCalledTimes(1);
    expect(shouldRetry(0, new ApiError(409, "Conflict"))).toBe(false);
  });
  it("handles unauthenticated responses without requiring a JSON body", async () => {
    const onUnauthorized = vi.fn();
    const api = createMixPilotApi({
      baseUrl: "https://api.example.test",
      fetch: async () => new Response(null, { status: 401 }),
      onUnauthorized,
    });
    await expect(api.tracks()).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledOnce();
  });
  it("cancels pending requests through the caller signal", async () => {
    const controller = new AbortController();
    const transport: typeof fetch = async (input) =>
      new Promise((_resolve, reject) => {
        const signal = (input as Request).signal;
        signal.addEventListener("abort", () =>
          reject(new DOMException("Cancelled", "AbortError")),
        );
        if (signal.aborted) reject(new DOMException("Cancelled", "AbortError"));
      });
    const pending = createMixPilotApi({
      baseUrl: "https://api.example.test",
      fetch: transport,
    }).tracks({}, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it("uses 150 seconds for intent preview and 30 seconds for other calls", async () => {
    vi.useFakeTimers();
    try {
      const transport: typeof fetch = async (input) =>
        new Promise((_resolve, reject) => {
          (input as Request).signal.addEventListener("abort", () =>
            reject(new DOMException("Timed out", "AbortError")), { once: true });
        });
      const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
      const preview = api.interpretSetIntent({ prompt: "House", territory: "HU" });
      const tracks = api.tracks();
      const trackOutcome = tracks.catch((error: unknown) => error);
      const previewOutcome = preview.catch((error: unknown) => error);
      await vi.advanceTimersByTimeAsync(30_000);
      expect(await trackOutcome).toMatchObject({ code: "client_timeout" });
      let settled = false;
      void previewOutcome.then(() => { settled = true; });
      await vi.advanceTimersByTimeAsync(119_999);
      expect(settled).toBe(false);
      await vi.advanceTimersByTimeAsync(1);
      expect(await previewOutcome).toMatchObject({ code: "client_timeout" });
    } finally { vi.useRealTimers(); }
  });
  it("rejects a malformed success envelope", async () => {
    const api = createMixPilotApi({
      baseUrl: "https://api.example.test",
      fetch: async () => json({ items: [] }),
    });
    await expect(api.tracks()).rejects.toMatchObject({ status: 502 });
  });
  it("sends job idempotency keys, reads 202 envelopes, and approves with a revision", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      if (request.url.endsWith("/set-generation-jobs")) {
        expect(request.headers.get("Idempotency-Key")).toBe("one-submission-key");
        expect(await request.json()).toMatchObject({ name: "Evening flow" });
        return json({ succeeded: true, data: { id: "job-1", status: "queued" } }, 202);
      }
      expect(request.url).toContain("/sets/set-1/versions/2/approve");
      expect(await request.json()).toMatchObject({ expectedRevision: 7 });
      return json({ succeeded: true, data: { id: "set-1", approvedVersion: 2, status: "approved" } });
    });
    const api = createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport });
    await expect(api.createSetGenerationJob({ name: "Evening flow", requirements: {
      durationSeconds: 3600, territory: "HU", excludedTrackIds: [],
    } }, "one-submission-key")).resolves.toMatchObject({ id: "job-1", status: "queued" });
    await expect(api.approveSetVersion("set-1", 2, 7)).resolves.toMatchObject({ approvedVersion: 2 });
  });
  it("maps known prompt and job codes and includes unknown job codes", () => {
    expect(intentErrorMessage("prompt_not_interpretable")).toContain("could not be understood");
    expect(intentErrorMessage("ai_provider_timeout")).toContain("timed out");
    expect(jobErrorMessage("no_eligible_tracks")).toContain("No eligible tracks");
    expect(jobErrorMessage("new_failure_code")).toContain("new_failure_code");
  });
});
