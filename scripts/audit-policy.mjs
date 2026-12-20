// Dependency audit policy for the MixPilot frontend workspace (task MP-SEC-002).
//
// Classes (decided from the workspace that owns the dependency path):
//   web        : shipped web runtime. A finding reached by `pnpm audit --prod` through apps/web, packages/shared or packages/api-client.
//   mobile     : only reached through apps/mobile (the mobile preview, not distributed in the local v0.1 candidate).
//   tooling    : everything else (lint, test and build tooling, development servers).
// Blocking rules:
//   - a high or critical finding in class `web` fails the policy;
//   - a critical finding in class `tooling` fails the policy (the active web development and build workflow);
//   - every other finding is reported, never hidden.
// A blocking finding passes only through a reviewed, unexpired exception in docs/audit-exceptions.json.
// Every declared exception is checked for expiry, whatever its finding is: an exception is valid through its `expires`
// calendar date (UTC, YYYY-MM-DD) and expired from the next day. An expired exception, or one whose date is not a real
// YYYY-MM-DD calendar date, fails the policy (exit 1) even when its finding is not blocking, so no exception survives its expiry silently.
// The script fails closed: an audit that cannot be read or parsed is an error, never a pass.
/* global process, console, URL */
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const WEB_ROOTS = new Set(["apps__web", "packages__shared", "packages__api-client"]);
const RANK = { low: 1, moderate: 2, high: 3, critical: 4 };

export function parseAudit(text, label) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    throw new Error(`pnpm audit (${label}) did not return JSON`);
  }
  if (!json || typeof json !== "object" || !json.advisories || typeof json.advisories !== "object") {
    throw new Error(`pnpm audit (${label}) returned no advisories object (${json && json.error ? JSON.stringify(json.error) : "unexpected shape"})`);
  }
  return json;
}

// A real calendar date written YYYY-MM-DD (rejects 2027-02-30, 2027-13-01, 20270331, free text, non-strings).
export function isCalendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

const rootOf = (path) => String(path).split(">")[0];

export function findingsOf(audit) {
  const out = [];
  for (const advisory of Object.values(audit.advisories)) {
    for (const finding of advisory.findings ?? []) {
      out.push({
        id: advisory.github_advisory_id,
        module: advisory.module_name,
        severity: advisory.severity,
        version: finding.version,
        patched: advisory.patched_versions,
        title: advisory.title,
        paths: [...(finding.paths ?? [])],
      });
    }
  }
  return out;
}

export function classify(all, prod) {
  const shipped = new Set();
  for (const f of findingsOf(prod)) for (const p of f.paths) if (WEB_ROOTS.has(rootOf(p))) shipped.add(`${f.id}|${f.module}|${f.version}`);
  return findingsOf(all).map((f) => {
    const roots = new Set(f.paths.map(rootOf));
    const key = `${f.id}|${f.module}|${f.version}`;
    let cls = "tooling";
    if (roots.size > 0 && [...roots].every((r) => r === "apps__mobile")) cls = "mobile";
    else if (shipped.has(key)) cls = "web";
    return { ...f, cls, roots: [...roots].sort() };
  });
}

export function evaluate(classified, exceptions, today) {
  if (!isCalendarDate(today)) throw new Error(`evaluation date must be a YYYY-MM-DD calendar date, got ${JSON.stringify(today)}`);
  const blocking = [];
  const reported = [];
  const used = new Set();
  const rules = exceptions.map((e, i) => ({ ...e, i }));
  for (const f of classified) {
    const isBlocking = (f.cls === "web" && RANK[f.severity] >= RANK.high) || (f.cls === "tooling" && f.severity === "critical");
    const ex = rules.find((e) => e.id === f.id && e.package === f.module && e.version === f.version);
    if (ex) used.add(ex.i);
    if (!isBlocking) { reported.push({ ...f, exception: ex ?? null }); continue; }
    if (ex && isCalendarDate(ex.expires) && ex.expires >= today && ex.reason) { reported.push({ ...f, exception: ex, blockingButExcepted: true }); continue; }
    blocking.push({ ...f, exception: ex ?? null, expired: Boolean(ex) });
  }
  const stale = rules.filter((e) => !used.has(e.i));
  const invalid = rules.filter((e) => !isCalendarDate(e.expires));
  const expired = rules.filter((e) => isCalendarDate(e.expires) && e.expires < today);
  return { blocking, reported, stale, expired, invalid };
}

export function exitCodeOf(result) {
  return result.blocking.length > 0 || result.expired.length > 0 || result.invalid.length > 0 ? 1 : 0;
}

function run(args) {
  const viaPnpm = Boolean(process.env.npm_execpath);
  const command = viaPnpm ? process.execPath : "pnpm";
  const full = viaPnpm ? [process.env.npm_execpath, ...args] : args;
  const r = spawnSync(command, full, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024, shell: !viaPnpm && process.platform === "win32" });
  if (r.error) throw new Error(`could not run pnpm: ${r.error.message}`);
  return r.stdout ?? ""; // pnpm audit exits non-zero when it finds advisories; the JSON on stdout is what counts
}

function line(f) {
  return `${f.severity.padEnd(8)} ${f.module}@${f.version} -> ${f.patched} ${f.id} [${f.roots.join("+")}] ${f.title}`;
}

export function main() {
  const exceptions = JSON.parse(readFileSync(fileURLToPath(new URL("../docs/audit-exceptions.json", import.meta.url)), "utf8"));
  if (!Array.isArray(exceptions)) throw new Error("docs/audit-exceptions.json must be an array");
  const all = parseAudit(run(["audit", "--json"]), "all");
  const prod = parseAudit(run(["audit", "--prod", "--json"]), "prod");
  const classified = classify(all, prod);
  const today = new Date().toISOString().slice(0, 10);
  const result = evaluate(classified, exceptions, today);
  const { blocking, reported, stale, expired, invalid } = result;
  const counts = {};
  for (const f of classified) counts[f.cls] = (counts[f.cls] ?? 0) + 1;
  console.log(`audit policy: ${classified.length} findings (${Object.entries(counts).map(([k, v]) => `${k} ${v}`).join(", ") || "none"})`);
  console.log("exceptions file entries:", exceptions.length);
  for (const e of exceptions) console.log(`  exception ${e.id} ${e.package}@${e.version} ${e.severity} [${e.class}] expires ${e.expires}: ${e.reason}`);
  console.log("reported, not blocking:");
  for (const f of reported.sort((a, b) => RANK[b.severity] - RANK[a.severity])) console.log(`  [${f.cls}] ${line(f)}${f.exception ? " (exception)" : ""}${f.blockingButExcepted ? " (blocking class, excepted)" : ""}`);
  for (const e of stale) console.log(`  warning: exception ${e.id} ${e.package}@${e.version} matches no current finding`);
  for (const e of expired) console.error(`EXPIRED exception ${e.id} ${e.package}@${e.version}: expired after ${e.expires} (today ${today}); renew it after review or remove it`);
  for (const e of invalid) console.error(`INVALID exception ${e.id} ${e.package}@${e.version}: expires ${JSON.stringify(e.expires)} is not a YYYY-MM-DD calendar date`);
  if (blocking.length > 0) {
    console.error("BLOCKING findings:");
    for (const f of blocking) console.error(`  [${f.cls}] ${line(f)}${f.expired ? " (exception missing its reason, expired or with an invalid date)" : ""}`);
  }
  if (exitCodeOf(result) !== 0) return 1;
  console.log("audit policy passed: no blocking finding, no expired exception");
  return 0;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  try {
    process.exitCode = main();
  } catch (e) {
    console.error(`audit policy error (fails closed): ${e.message}`);
    process.exitCode = 2;
  }
}
