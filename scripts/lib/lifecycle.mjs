// Reads Windows Server support dates from Microsoft's structured pages. No AI involved:
//   - learn.microsoft.com/lifecycle/products/<slug>  → start, mainstream end, extended end, ESU years
//   - Windows Server release information           → latest cumulative update and build per release
// Lifecycle end times are published as "6:59:59 AM" UTC on the day after the Pacific end date,
// so those are shifted back one day to match the dates Microsoft shows elsewhere.
// Run directly to refresh src/data/lifecycle.json: node scripts/lib/lifecycle.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const PRODUCTS = [
  [2008, "windows-server-2008", "Windows Server 2008"],
  [2008.5, "windows-server-2008-r2", "Windows Server 2008 R2"],
  [2012, "windows-server-2012", "Windows Server 2012"],
  [2012.5, "windows-server-2012-r2", "Windows Server 2012 R2"],
  [2016, "windows-server-2016", "Windows Server 2016"],
  [2019, "windows-server-2019", "Windows Server 2019"],
  [2022, "windows-server-2022", "Windows Server 2022"],
  [2025, "windows-server-2025", "Windows Server 2025"],
  [2028, "windows-server-2028", "Windows Server 2028"],
];
export const LC_URL = s => `https://learn.microsoft.com/en-us/lifecycle/products/${s}`;
export const RELEASE_INFO = "https://learn.microsoft.com/en-us/windows/release-health/windows-server-release-info";
export const LC_FILE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/data/lifecycle.json");

const UA = { "user-agent": "server-almanac-watcher (+https://github.com/erikgraa/server-almanac)" };
const cell = h => h.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const rows = html => [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].map(m => [...m[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(c => c[1])).filter(r => r.length);

export function lcDate(s, isEnd) {
  const m = String(s).match(/(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}):(\d{2})\s*(AM|PM))?/);
  if (!m) return null;
  const d = new Date(Date.UTC(+m[3], +m[1] - 1, +m[2]));
  if (isEnd && m[4] && +m[4] < 8 && m[7] === "AM") d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}

export async function fetchProduct([v, slug, name]) {
  const r = await fetch(LC_URL(slug), { headers: UA });
  if (r.status === 404) return { v, slug, name, published: false, source: LC_URL(slug) };
  if (!r.ok) throw new Error(`${r.status} ${LC_URL(slug)}`);
  const html = await r.text(), rs = rows(html).map(r => r.map(cell));
  const main = rs.find(r => r.length >= 4 && r[0].toLowerCase().startsWith(name.toLowerCase()));
  if (!main) throw new Error(`No support dates table on ${LC_URL(slug)}`);
  const esu = rs.filter(r => /extended security update|^esu/i.test(r[0])).map(r => ({ label: r[0], start: lcDate(r[1]), end: lcDate(r[2], true), azure_only: /azure only/i.test(r[0]) }))
    .sort((a, b) => a.start.localeCompare(b.start));
  const paid = esu.filter(e => !e.azure_only), az = esu.filter(e => e.azure_only);
  return {
    v, slug, name, published: true,
    ga: lcDate(main[1]), mainstream_end: lcDate(main[2], true), extended_end: lcDate(main[3], true),
    ...(paid.length ? { esu_end: paid.at(-1).end, esu_years: paid.length } : {}),
    ...(az.length ? { esu_azure_end: az.at(-1).end } : {}),
    policy: /Modern Lifecycle Policy/i.test(html) ? "Modern" : "Fixed",
    source: LC_URL(slug),
  };
}

export async function fetchReleaseInfo() {
  const r = await fetch(RELEASE_INFO, { headers: UA });
  if (!r.ok) throw new Error(`${r.status} ${RELEASE_INFO}`);
  const html = await r.text();
  const out = {};
  for (const c of rows(html)) {
    if (c.length < 9) continue;
    const name = cell(c[0]), y = (name.match(/Windows Server (\d{4})/) || [])[1];
    if (!y || out[y]) continue;
    const link = (c[6].match(/href="([^"]+)"/) || [])[1] || null;
    out[y] = { channel: cell(c[1]), editions: cell(c[2]), latest_update: cell(c[6]) || null, latest_update_url: link && link.replace(/&amp;/g, "&"), latest_update_date: cell(c[7]) || null, latest_build: cell(c[8]) || null };
  }
  return { updated: (html.match(/<meta name="updated_at" content="([^"]+)"/) || [])[1] || null, releases: out };
}

const KEEP = ["channel", "editions", "latest_update", "latest_update_url", "latest_update_date", "latest_build", "release_info"];

// Returns { lifecycle, changes[], notes[] }; lifecycle is the new src/data/lifecycle.json content.
export async function refreshLifecycle(prev = { releases: [] }) {
  const old = new Map((prev.releases || []).map(r => [r.v, r]));
  const releases = [], notes = [];
  for (const p of PRODUCTS) {
    try { releases.push(await fetchProduct(p)); }
    catch (e) { notes.push(`${p[2]}: ${e.message}`); if (old.has(p[0])) releases.push(old.get(p[0])); }
  }
  try {
    const info = await fetchReleaseInfo();
    for (const r of releases) {
      const i = info.releases[String(r.v)];
      if (i) Object.assign(r, i, { release_info: RELEASE_INFO });
      else for (const k of KEEP) if (old.get(r.v)?.[k] != null) r[k] = old.get(r.v)[k];
    }
  } catch (e) {
    notes.push(`Release information: ${e.message}`);
    for (const r of releases) for (const k of KEEP) if (old.get(r.v)?.[k] != null) r[k] = old.get(r.v)[k];
  }
  const changes = [];
  const F = { published: "lifecycle page", ga: "start date", mainstream_end: "mainstream end", extended_end: "extended end", esu_end: "ESU end", esu_azure_end: "Azure ESU end", latest_update: "latest update", latest_build: "latest build" };
  for (const r of releases) {
    const o = old.get(r.v);
    if (!o) { if (prev.releases?.length) changes.push({ v: r.v, name: r.name, field: "new", detail: `${r.name} added` }); continue; }
    for (const [k, label] of Object.entries(F)) if ((o[k] ?? null) !== (r[k] ?? null))
      changes.push({ v: r.v, name: r.name, field: k, from: o[k] ?? null, to: r[k] ?? null, detail: `${r.name}: ${label} ${o[k] ?? "–"} → ${r[k] ?? "–"}` });
  }
  return { lifecycle: { source: "Microsoft Lifecycle and Windows Server release information", releases }, changes, notes };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const prev = fs.existsSync(LC_FILE) ? JSON.parse(fs.readFileSync(LC_FILE, "utf8")) : undefined;
  const { lifecycle, changes, notes } = await refreshLifecycle(prev);
  fs.writeFileSync(LC_FILE, JSON.stringify(lifecycle, null, 2) + "\n");
  console.log(changes.map(c => c.detail).join("\n") || "No lifecycle changes.", notes.length ? "\n" + notes.join("\n") : "");
}
