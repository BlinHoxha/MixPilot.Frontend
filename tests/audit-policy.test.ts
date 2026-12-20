import { describe, expect, it } from "vitest";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { classify, evaluate, exitCodeOf, findingsOf, isCalendarDate, parseAudit } from "../scripts/audit-policy.mjs";

type Item = { id: string; module: string; severity: string; version: string; paths: string[] };
let counter = 0;
function audit(items: Item[]) {
  const advisories: Record<string, unknown> = {};
  for (const it of items) {
    advisories[String(++counter)] = {
      github_advisory_id: it.id,
      module_name: it.module,
      severity: it.severity,
      patched_versions: ">=9.9.9",
      title: `${it.module} advisory`,
      findings: [{ version: it.version, paths: it.paths }],
    };
  }
  return { advisories };
}
const web = (severity: string, id = "GHSA-web1-aaaa-bbbb"): Item => ({ id, module: "react-router", severity, version: "7.0.0", paths: ["apps__web>react-router-dom>react-router"] });
const tooling = (severity: string, id = "GHSA-tool-aaaa-bbbb"): Item => ({ id, module: "vite", severity, version: "8.0.0", paths: ["apps__web>vite"] });
const mobile = (severity: string, id = "GHSA-mob1-aaaa-bbbb"): Item => ({ id, module: "node-forge", severity, version: "1.0.0", paths: ["apps__mobile>expo>node-forge"] });
const rootTool = (severity: string, id = "GHSA-root-aaaa-bbbb"): Item => ({ id, module: "cross-spawn", severity, version: "7.0.0", paths: [".>eslint>cross-spawn"] });
const today = "2026-12-20";

function run(all: Item[], prod: Item[], exceptions: object[] = []) {
  return evaluate(classify(audit(all), audit(prod)), exceptions, today);
}

describe("audit policy", () => {
  it("blocks a high or critical finding in the shipped web runtime", () => {
    expect(run([web("high")], [web("high")]).blocking).toHaveLength(1);
    expect(run([web("critical")], [web("critical")]).blocking).toHaveLength(1);
  });
  it("does not block a moderate finding in the shipped web runtime, but reports it", () => {
    const r = run([web("moderate")], [web("moderate")]);
    expect(r.blocking).toHaveLength(0);
    expect(r.reported).toHaveLength(1);
  });
  it("blocks a critical finding in active tooling and only reports a high one", () => {
    expect(run([tooling("critical")], []).blocking).toHaveLength(1);
    expect(run([rootTool("critical")], []).blocking).toHaveLength(1);
    const high = run([tooling("high")], []);
    expect(high.blocking).toHaveLength(0);
    expect(high.reported[0].cls).toBe("tooling");
  });
  it("reports mobile-preview-only findings without blocking, whatever their severity", () => {
    const r = run([mobile("critical")], [mobile("critical")]);
    expect(r.blocking).toHaveLength(0);
    expect(r.reported[0].cls).toBe("mobile");
  });
  it("classifies a finding reached through both web and mobile as shipped web", () => {
    const both = { ...web("high"), paths: ["apps__web>react-router-dom>react-router", "apps__mobile>expo>react-router"] };
    expect(classify(audit([both]), audit([both]))[0].cls).toBe("web");
  });
  it("accepts a reviewed, unexpired exception and never hides the finding", () => {
    const ex = [{ id: "GHSA-web1-aaaa-bbbb", package: "react-router", version: "7.0.0", reason: "reviewed", expires: "2027-01-01" }];
    const r = run([web("high")], [web("high")], ex);
    expect(r.blocking).toHaveLength(0);
    expect(r.reported[0].blockingButExcepted).toBe(true);
  });
  it("blocks again when the exception is expired, has no reason or names another version", () => {
    const base = { id: "GHSA-web1-aaaa-bbbb", package: "react-router", version: "7.0.0", reason: "reviewed", expires: "2027-01-01" };
    expect(run([web("high")], [web("high")], [{ ...base, expires: "2026-12-19" }]).blocking).toHaveLength(1);
    expect(run([web("high")], [web("high")], [{ ...base, reason: "" }]).blocking).toHaveLength(1);
    expect(run([web("high")], [web("high")], [{ ...base, version: "7.0.1" }]).blocking).toHaveLength(1);
  });
  it("lists exceptions that match no current finding as stale", () => {
    const ex = [{ id: "GHSA-gone-aaaa-bbbb", package: "x", version: "1.0.0", reason: "r", expires: "2027-01-01" }];
    expect(run([], [], ex).stale).toHaveLength(1);
  });
  it("counts one finding per advisory and installed version", () => {
    const two = { advisories: { 1: { github_advisory_id: "G", module_name: "m", severity: "low", patched_versions: "", title: "t", findings: [{ version: "1", paths: ["a"] }, { version: "2", paths: ["b"] }] } } };
    expect(findingsOf(two)).toHaveLength(2);
  });
  it("fails closed on audit output that is not the expected JSON", () => {
    expect(() => parseAudit("not json", "all")).toThrow();
    expect(() => parseAudit(JSON.stringify({ error: { code: "ERR_PNPM_AUDIT_BAD_RESPONSE" } }), "all")).toThrow(/no advisories/);
  });
});

// F1 (MP-SEC-002 review): an expired exception must never survive silently, whatever its finding is.
// The evaluation date is an explicit argument, so none of these tests depends on the machine's clock.
describe("audit policy exception expiry", () => {
  const nonBlocking = (): Item => ({ id: "GHSA-g3hv-75wg-m249", module: "minimatch", severity: "moderate", version: "10.2.6", paths: [".>eslint>minimatch"] });
  const exception = (over: object = {}) => ({ id: "GHSA-g3hv-75wg-m249", package: "minimatch", version: "10.2.6", reason: "reviewed", expires: "2027-03-31", ...over });
  const at = (date: string, all: Item[], prod: Item[], exceptions: object[]) => evaluate(classify(audit(all), audit(prod)), exceptions, date);

  it("keeps a non-blocking exception valid before its expiry date without failing", () => {
    const r = at("2027-03-30", [nonBlocking()], [], [exception()]);
    expect(r.expired).toHaveLength(0);
    expect(r.invalid).toHaveLength(0);
    expect(r.reported).toHaveLength(1);
    expect(exitCodeOf(r)).toBe(0);
  });
  it("keeps the exception valid through its expiry date", () => {
    const r = at("2027-03-31", [nonBlocking()], [], [exception()]);
    expect(r.expired).toHaveLength(0);
    expect(exitCodeOf(r)).toBe(0);
  });
  it("fails the day after the expiry date although the finding is not blocking", () => {
    const r = at("2027-04-01", [nonBlocking()], [], [exception()]);
    expect(r.blocking).toHaveLength(0);
    expect(r.expired).toHaveLength(1);
    expect(r.expired[0].id).toBe("GHSA-g3hv-75wg-m249");
    expect(exitCodeOf(r)).toBe(1);
    expect(exitCodeOf(at("2028-01-01", [nonBlocking()], [], [exception()]))).toBe(1);
  });
  it("checks every declared exception, also one that matches no current finding", () => {
    const r = at("2027-04-01", [], [], [exception()]);
    expect(r.stale).toHaveLength(1);
    expect(r.expired).toHaveLength(1);
    expect(exitCodeOf(r)).toBe(1);
  });
  it("still blocks, and reports the expiry, when the expired exception is on a blocking finding", () => {
    const r = at("2027-04-01", [web("high")], [web("high")], [exception({ id: "GHSA-web1-aaaa-bbbb", package: "react-router", version: "7.0.0" })]);
    expect(r.blocking).toHaveLength(1);
    expect(r.expired).toHaveLength(1);
    expect(exitCodeOf(r)).toBe(1);
  });
  it("rejects expiry values that are not real YYYY-MM-DD calendar dates", () => {
    for (const bad of ["2027-02-30", "2027-13-01", "2027-00-10", "2027-3-31", "20270331", "31/03/2027", "tomorrow", "", " 2027-03-31", 20270331, null, undefined]) {
      expect(isCalendarDate(bad)).toBe(false);
      const r = at("2026-12-20", [nonBlocking()], [], [exception({ expires: bad })]);
      expect(r.invalid).toHaveLength(1);
      expect(exitCodeOf(r)).toBe(1);
    }
    expect(isCalendarDate("2027-03-31")).toBe(true);
    expect(isCalendarDate("2028-02-29")).toBe(true);
    expect(isCalendarDate("2027-02-29")).toBe(false);
  });
  it("does not let an invalid expiry date excuse a blocking finding", () => {
    const base = { id: "GHSA-web1-aaaa-bbbb", package: "react-router", version: "7.0.0" };
    for (const bad of ["2027-13-45", "9999-99-99", "never"]) {
      const r = at("2026-12-20", [web("high")], [web("high")], [exception({ ...base, expires: bad })]);
      expect(r.blocking).toHaveLength(1);
      expect(exitCodeOf(r)).toBe(1);
    }
  });
  it("refuses an evaluation date that is not a calendar date, instead of passing", () => {
    expect(() => at("2027-4-1", [], [], [])).toThrow(/evaluation date/);
  });
  it("keeps the baseline blocking behavior and a clean pass unchanged", () => {
    expect(exitCodeOf(at("2026-12-20", [web("high")], [web("high")], []))).toBe(1);
    expect(exitCodeOf(at("2026-12-20", [tooling("critical")], [], []))).toBe(1);
    expect(exitCodeOf(at("2026-12-20", [nonBlocking(), mobile("critical")], [mobile("critical")], []))).toBe(0);
    expect(at("2026-12-20", [mobile("critical")], [mobile("critical")], []).reported[0].cls).toBe("mobile");
  });
  it("exits 2 (fails closed) when the audit cannot be retrieved", () => {
    const script = fileURLToPath(new URL("../scripts/audit-policy.mjs", import.meta.url));
    const missing = fileURLToPath(new URL("./no-such-pnpm-entry.cjs", import.meta.url));
    // Windows environment names are case-insensitive: drop every spelling of npm_execpath so only the missing entry can be used.
    const env = Object.fromEntries(Object.entries(process.env).filter(([name]) => name.toLowerCase() !== "npm_execpath"));
    const r = spawnSync(process.execPath, [script], { encoding: "utf8", env: { ...env, npm_execpath: missing } });
    expect(r.status).toBe(2);
    expect(r.stderr).toContain("fails closed");
  });
});
