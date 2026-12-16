import { describe, expect, it, vi } from "vitest";
import { ApiError, createMixPilotApi } from "../packages/api-client/src/index";

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const api = (transport: typeof fetch) => createMixPilotApi({ baseUrl: "https://api.example.test", fetch: transport, getAccessToken: async () => "token-a" });

describe("library insights client", () => {
  it("sends the summary parameters, unwraps the envelope and passes the token", async () => {
    const data = { basis: "savedSets", scope: "approved" };
    const transport = vi.fn<typeof fetch>(async (input) => {
      const request = input as Request;
      const url = new URL(request.url);
      expect(request.method).toBe("GET");
      expect(url.pathname).toBe("/api/v1/insights/library/summary");
      expect(Object.fromEntries(url.searchParams)).toEqual({ From: "2026-11-14T23:00:00.000Z", To: "2026-12-01T23:00:00.000Z",
        Scope: "approved", ForgottenDays: "45", RecentImportDays: "10", Top: "5" });
      expect(request.headers.get("Authorization")).toBe("Bearer token-a");
      return json({ succeeded: true, data });
    });
    await expect(api(transport).insightsSummary({ from: "2026-11-14T23:00:00.000Z", to: "2026-12-01T23:00:00.000Z",
      scope: "approved", forgottenDays: 45, recentImportDays: 10, top: 5 })).resolves.toEqual(data);
    expect(transport).toHaveBeenCalledOnce();
  });
  it("omits parameters that are not set and sends the track list controls", async () => {
    const transport = vi.fn<typeof fetch>(async (input) => {
      const url = new URL((input as Request).url);
      expect(url.pathname).toBe("/api/v1/insights/library/tracks");
      expect(Object.fromEntries(url.searchParams)).toEqual({ Scope: "eligible", ForgottenDays: "90", RecentImportDays: "30",
        PageNumber: "2", PageSize: "20", Status: "forgotten", SortBy: "lastSavedSetAt", Direction: "asc" });
      return json({ succeeded: true, data: { tracks: { items: [] } } });
    });
    await api(transport).insightsTracks({ scope: "eligible", forgottenDays: 90, recentImportDays: 30, pageNumber: 2, pageSize: 20,
      status: "forgotten", sortBy: "lastSavedSetAt", direction: "asc" });
    const plain = vi.fn<typeof fetch>(async (input) => {
      expect([...new URL((input as Request).url).searchParams.keys()]).toEqual([]);
      return json({ succeeded: true, data: {} });
    });
    await api(plain).insightsSummary();
  });
  it("passes the abort signal so a superseded request is cancelled", async () => {
    const controller = new AbortController();
    const transport = vi.fn<typeof fetch>((input) => new Promise<Response>((_resolve, reject) => {
      const signal = (input as Request).signal;
      const fail = () => reject(new DOMException("Aborted", "AbortError"));
      if (signal.aborted) fail(); else signal.addEventListener("abort", fail, { once: true });
    }));
    const pending = api(transport).insightsTracks({}, controller.signal);
    controller.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
  });
  it.each([400, 404])("surfaces %s as an ApiError without retrying", async (status) => {
    const transport = vi.fn<typeof fetch>(async () => json({ code: "validation_failed", detail: "from must not be in the future.", traceId: "trace-1" }, status));
    await expect(api(transport).insightsSummary({ from: "2999-01-01T00:00:00Z" })).rejects.toBeInstanceOf(ApiError);
    expect(transport).toHaveBeenCalledOnce();
  });
  it("treats an unsuccessful envelope as an unexpected response", async () => {
    const transport = vi.fn<typeof fetch>(async () => json({ succeeded: false, data: null }));
    await expect(api(transport).insightsSummary()).rejects.toMatchObject({ status: 502 });
  });
});
