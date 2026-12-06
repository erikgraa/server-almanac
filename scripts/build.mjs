// Builds the static site into dist/: HTML pages, feed.xml, feed.json and api/v1/*.json
// Usage: node scripts/build.mjs [baseUrl]   (or set ALMANAC_BASE; ALMANAC_OUT overrides the output dir)
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";
import { buildUpdates } from "./lib/kb-updates.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..");
const SRC = path.join(ROOT, "src");
const OUT = path.resolve(process.env.ALMANAC_OUT || path.join(ROOT, "dist"));
const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8")).version;
const REPO = "https://github.com/erikgraa/server-almanac";
let BASE = process.argv[2] || process.env.ALMANAC_BASE || "https://almanac.graa.dev/";
if (!BASE.endsWith("/")) BASE += "/";
const API = BASE + "api/v1/";
const SCHEMA = "1.0";
const NOW = new Date().toISOString();
const PREVIEW_DATE = "2026-12-02"; // first published date, used as the feed date for 2028 preview items

const rd = f => fs.readFileSync(path.join(SRC, f), "utf8").replace(/\r\n/g, "\n");
const PVJ = JSON.parse(rd("data/vnext-builds.json"));
const kb = JSON.parse(rd("data/kb.json"));
const previewKb = JSON.parse(rd("data/kb-preview.json"));
const servicingKb = JSON.parse(rd("data/kb-servicing.json"));
for (const i of previewKb.items) {
  i.firstSeenOn = previewKb.coverage.builds.find(b => b.build === i.listedIn[0])?.date;
}
for (const [id, rows] of Object.entries(servicingKb.curatedReleases)) {
  const i = kb.items.find(item => item.id === id);
  if (!i) throw new Error(`Unknown curated KB issue: ${id}`);
  for (const row of rows) {
    const existing = i.releases.find(r => r.version === row.version && (!row.role || r.role === row.role));
    if (existing) Object.assign(existing, {...row,...existing});
    else i.releases.push(row);
  }
}
kb.items.push(...servicingKb.items);
kb.fixes = Object.fromEntries([...new Set([...Object.keys(servicingKb.fixes),...Object.keys(kb.fixes)])]
  .map(id => [id,{...servicingKb.fixes[id],...kb.fixes[id]}]));
for (const row of servicingKb.coverage.ledger) {
  for (const observation of row.observations || []) {
    const i = kb.items.find(item => item.id === observation.id);
    if (i && (!i.earliestKbOn || row.date < i.earliestKbOn)) i.earliestKbOn = row.date;
  }
}
kb.items.push(...previewKb.items);
kb.coverage = {preview:{reviewed:previewKb.reviewed,...previewKb.coverage},servicing:{reviewed:servicingKb.reviewed,counts:servicingKb.coverage.counts}};
const kbWatchFile = path.join(ROOT,"history","kb-watch.json");
if (fs.existsSync(kbWatchFile)) {
  for (const r of Object.values(JSON.parse(fs.readFileSync(kbWatchFile,"utf8")))) {
    if (r.kb && r.articleUpdatedOn > r.date && r.articleUpdatedOn > (kb.articleRevisions[r.kb]?.updated || "")) {
      kb.articleRevisions[r.kb] = {published:r.date,updated:r.articleUpdatedOn};
    }
  }
}
const adLevels = JSON.parse(rd("data/active-directory.json"));
const LCJ = JSON.parse(rd("data/lifecycle.json"));
const LCLOG_F = path.join(ROOT, "history", "lifecycle-log.json");
const LCLOGJ = fs.existsSync(LCLOG_F) ? JSON.parse(fs.readFileSync(LCLOG_F, "utf8")) : [];
const dataCode = `const PV=${JSON.stringify(PVJ)};\nconst LC=${JSON.stringify(LCJ.releases)};\nconst LCLOG=${JSON.stringify(LCLOGJ)};\n` +
  rd("data/2028.js") + "\n" + rd("data/releases.js") + "\n" + rd("data/support.js") + "\n" + rd("data/almanac.js");

/* ---------- pages ---------- */
const P1 = rd("layout.html");
const pick = re => { const m = P1.match(re); if (!m) throw new Error("layout.html: missing " + re); return m[0]; };
const sec = id => pick(new RegExp(`<section id="${id}">[\\s\\S]*?</div></section>`));
const CSS = rd("base.css") + P1.slice(0, P1.indexOf("</style>")) + rd("theme.css") + rd("polish.css") + rd("pages.css") +
  `\n.srcl{padding-left:18px;columns:2;column-gap:30px;color:var(--mut);font-size:13.5px}.srcl li{margin:3px 0;break-inside:avoid;word-break:break-all}.srcl a{color:var(--mut)}\n@media(max-width:700px){.srcl{columns:1}}\n`;
const p4 = rd("app.js");
const JS = 'const ICO=(n,c="")=>\'<svg class="i\'+(c?" "+c:"")+\'" aria-hidden="true"><use href="#i-\'+n+\'"/></svg>\';\n' + `const BASE=${JSON.stringify(BASE)},VERSION=${JSON.stringify(VERSION)},KB=${JSON.stringify(kb)};\n` + dataCode + "\n" + rd("search.js") + "\n" + p4.slice(0, p4.lastIndexOf("</script>"));
const headTop = rd("head.html");
const adRows = Object.entries(adLevels).map(([year, ad]) =>
  `<tr class="vc-${year}"><th scope="row">${year}${year === "2028" ? ' vNext <i class="pvb">Preview</i>' : ""}</th>${[ad.schema_version, ad.highest_domain_level, ad.highest_forest_level].map(v => `<td>${v ?? "Not verified"}</td>`).join("")}</tr>`).join("\n");
const PAGES = [
  { f: "features.html", ic: "features", short: "Features", nav: "Features", t: "Features", d: "What's new in Windows Server 2019, 2022, 2025 and 2028 vNext (preview), with before and after, caveats and PowerShell.", body: () => sec("features") },
  { f: "vnext.html", ic: "vnext", short: "vNext", nav: "vNext", t: "vNext build log", d: "Every Windows Server 2028 vNext preview build, what it brought, and how the data changed between builds.", body: () => sec("vnext") },
  { f: "timeline.html", ic: "timeline", short: "Timeline", nav: "Timeline", t: "Timeline", d: "Every Windows Server release, support milestone, preview build, feature wave and removal on one timeline, 2008 to 2028 vNext (preview).", body: () => sec("timeline") },
  { f: "support.html", ic: "support", short: "Support", nav: "Support", t: "Support & lifecycle", d: "Which Windows Server releases are still supported, when mainstream, extended and ESU support end, and the latest cumulative update for each.", body: () => sec("support").replace("<!-- Patch timeline preview -->", () => rd("patch-history.html")) },
  { f: "kb.html", ic: "kb", short: "Issues", nav: "Known Issues &amp; Fixes", t: "Known Issues & Fixes", d: "Search Windows Server symptoms, errors, known issues and fixing updates.", body: () => sec("kb") },
  { f: "active-directory.html", ic: "ad", short: "AD", nav: "Active Directory", t: "Active Directory", d: "Compare AD schema versions, domain and forest functional levels, and the features those levels enable.", body: () => sec("active-directory").replace("<!-- AD release rows -->", adRows) },
  { f: "graveyard.html", ic: "graveyard", short: "Sunset", nav: "Sunset &amp; Graveyard", t: "Sunset & Graveyard", d: "Every deprecated (sunsetting) and removed Windows Server role and feature, 2016 to 2028 vNext (preview).", body: () => sec("graveyard") },
  { f: "lineage.html", ic: "lineage", short: "Lineage", nav: "Lineage", t: "Lineage", d: "How Windows Server capabilities evolved from 2019 to 2028 vNext (preview).", body: () => sec("lineage") },
  { f: "trivia.html", ic: "trivia", short: "Trivia", nav: "Trivia", t: "Trivia", d: "Test your Windows Server knowledge and browse the full collection of facts.", body: () => sec("quiz") + sec("didyouknow") },
  { f: "api.html", ic: "api", short: "API", nav: "API &amp; data", t: "API & data", d: "JSON API, RSS and JSON Feed for The Server Almanac, plus sources.", body: () => sec("api") +
    `<section id="sources"><div class="wrap"><h2>Sources</h2><p class="sub">Facts come from Microsoft Learn, Microsoft Tech Community and Microsoft Support. Windows Server 2028 is in preview and details can change.</p><ol class="srcl" id="src"></ol></div></section>` },
];
const ICO = (n, c = "") => `<svg class="i${c ? " " + c : ""}" aria-hidden="true"><use href="#i-${n}"/></svg>`;
const SPRITE = rd("icons.svg");
const TABS = PAGES.filter(p => p.f !== "api.html");
const navHtml = cur => `<nav><div class="wrap">${pick(/<div class="logo">[\s\S]*?<\/div>/).replace(/^<div class="logo">([\s\S]*)<\/div>$/, '<a class="logo" href="index.html">$1</a>')}<span class="tagline">Windows Server, from shipped to vNext.</span><span class="nsp"></span><button class="sbtn" onclick="openSearch()" title="Search (/ or Ctrl+K)" aria-label="Search">${ICO("search")}<span class="sl">Search</span><kbd>/</kbd></button><button class="sbtn tbtn" onclick="toggleTheme()" title="Light or dark theme (t)" aria-label="Toggle light or dark theme"><span class="t-dk">${ICO("moon")}</span><span class="t-lt">${ICO("sun")}</span></button>${pick(/<button class="btn" onclick="openShow[\s\S]*?<\/button>/)}</div><div class="pnav"><div class="wrap" role="navigation" aria-label="Pages">${TABS.map(p => `<a href="${p.f}" title="${p.nav}" class="ch-${p.ic}${p.f === cur ? " on" : ""}"${p.f === cur ? ` aria-current="page"` : ""}><span class="pi">${ICO(p.ic)}</span><span class="nav-label">${p.nav}</span><span class="nav-short" aria-hidden="true">${p.short}</span></a>`).join("")}</div></div></nav>`;
const watchState = JSON.parse(fs.readFileSync(path.join(ROOT, "history", "watch-state.json"), "utf8"));
const pipelineRun = watchState.lastRun || Object.values(watchState.learn || {}).map(v => v.checked).filter(Boolean).sort().at(-1) || "";
const pipelineDay = pipelineRun.slice(0, 10);
const freshness = pipelineDay ? `<a class="fresh" id="fresh" data-checked="${pipelineDay}" href="${REPO}/actions/workflows/update.yml" title="The weekly pipeline checks Microsoft Learn, Windows Server Insider announcements, lifecycle dates and servicing information."><i class="fd" aria-hidden="true"></i><b>Pipeline check</b><span>${new Date(pipelineDay + "T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})}</span></a>` : "";
const kbUpdated = [kb.reviewed, previewKb.reviewed, servicingKb.reviewed].sort().at(-1);
const footer = f => `<footer><div class="wrap">${f === "kb.html" ? `<p class="kb-update">KB index updated <time datetime="${kbUpdated}">${new Date(kbUpdated).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"})}</time></p>` : ""}<p>The Server Almanac is an independent community project. It is not affiliated with or endorsed by Microsoft. Facts come from Microsoft Learn, Tech Community and Support (see <a href="api.html#sources">sources</a>). Windows Server 2028 is in preview and details can change.</p>
<p class="fver"><span class="fstat"><a class="version-badge" href="${REPO}/blob/main/CHANGELOG.md" title="View changelog" aria-label="Version ${VERSION}: view changelog"><small>Version</small><b>v${VERSION}</b></a>${freshness}</span>
<a class="repo-link" href="${REPO}"><span aria-hidden="true">${rd("icons/mark-github.svg")}</span>${REPO.replace("https://","")}</a>
<a href="https://blog.graa.dev">blog.graa.dev</a><a href="api.html">API &amp; data</a><a href="feed.xml">RSS</a><a href="feed.json">JSON Feed</a><a href="#" onclick="openKeys();return false">Shortcuts <kbd>?</kbd></a></p></div></footer>`;
const tail = P1.slice(P1.indexOf('<div class="modal"'));
const doc = (f, title, desc, main) => headTop.replace(/<title>[\s\S]*?<\/title>/, `<title>${esc(title)}</title>
<script>try{document.documentElement.dataset.theme=localStorage.getItem("almanac-theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark")}catch(e){}</script>
<meta name="color-scheme" content="dark light">
<meta name="description" content="${esc(desc).replace(/"/g, "&quot;")}">${FAV}${ogMeta(f, title, desc)}
<link rel="stylesheet" href="assets/almanac.css">
<link rel="alternate" type="application/rss+xml" title="The Server Almanac (RSS)" href="feed.xml">
<link rel="alternate" type="application/feed+json" title="The Server Almanac (JSON Feed)" href="feed.json">
<link rel="alternate" type="application/json" title="The Server Almanac API" href="api/v1/index.json">`) +
  `</head>\n<body>\n${SPRITE}\n${navHtml(f)}\n${main}\n${footer(f)}\n${tail}\n<script src="assets/${f === "kb.html" ? "kb-updates" : "kb-update-search"}.js"></script>\n<script src="assets/almanac.js"></script>\n</body>\n</html>\n`;
const home = pick(/<header class="hero">[\s\S]*?<\/header>/) +
  "\n" + sec("didyouknow") +
  "\n" + sec("releases") +
  `\n<section id="explore"><div class="wrap"><h2>Explore the Almanac</h2><p class="sub">Nine chapters, one reference. Or press <kbd>s</kbd> for the guided slideshow.</p><div class="tiles" id="tiles"></div></div></section>`;
const pagerLink = (p, next = false) => `<a class="ch-${p.ic}${next ? " nx" : ""}" href="${p.f}"><small>${next ? "Next →" : "← Previous"}</small>${ICO(p.ic)} ${p.nav}</a>`;
const SITE = [["index.html", "The Server Almanac · Windows Server 2019 → 2028", "Every Windows Server release since 2019: what's new, why it matters, how to enable it, and what was deprecated or removed.", home],
  ...PAGES.map((p, i) => [p.f, `${p.t} · The Server Almanac`, p.d,
    `<main class="page">\n${p.body()}\n${TABS.includes(p)?`<div class="wrap pager">${pagerLink(TABS[i-1] || {f:"index.html",ic:"home",nav:"Home"})}${i < TABS.length - 1 ? pagerLink(TABS[i + 1], true) : ""}</div>`:""}\n</main>`])];
const FAV = `
<link rel="icon" type="image/svg+xml" href="icons/logo.svg">
<link rel="icon" type="image/png" sizes="32x32" href="icons/favicon-32.png">
<link rel="apple-touch-icon" href="icons/apple-touch-icon.png">
<link rel="manifest" href="manifest.webmanifest">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#070b14">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f5f7fb">`;

const attr = s => esc(s).replace(/"/g, "&quot;");
const ogMeta = (f, title, desc) => {
  const img = `${BASE}og/${f === "kb.html" ? "support" : f.replace(/\.html$/, "")}.png`, url = BASE + (f === "index.html" ? "" : f);
  return `
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="The Server Almanac">
<meta property="og:title" content="${attr(title)}">
<meta property="og:description" content="${attr(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="${attr(title)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${attr(title)}">
<meta name="twitter:description" content="${attr(desc)}">
<meta name="twitter:image" content="${img}">`;
};

/* ---------- data ---------- */
const D = vm.runInNewContext(dataCode + "\n;({S,STATUS,F28,REL,FX,LIN,GY,GYV,QUIZ2,DYK2,DYKC,PV,LC,LCLOG,supState,latestSupported,lcEvents,timelineEvents,lcId,LCN,TLK})");
const { S, STATUS, REL, LIN, GY, GYV, QUIZ2, DYK2, DYKC, PV, LC, LCLOG, supState, latestSupported, lcEvents, timelineEvents, lcId, LCN, TLK } = D;
const T0 = NOW.slice(0, 10);
const su = k => /^https?:/.test(k) ? k : S[k];
D.F28.forEach(f => { f.ver = 2028; f.prev = f.v25; f.now = f.v28; });
const ALL = [...D.FX, ...D.F28];
const VERS = [2019, 2022, 2025, 2028];
const PREV = { 2019: "Windows Server 2016", 2022: "Windows Server 2019", 2025: "Windows Server 2022", 2028: "Windows Server 2025" };
const EVN = { d: "deprecated", r: "removed", o: "off-by-default", f: "moved-to-fod" };
const EVL = { deprecated: "🌅 Sunsetting", removed: "🪦 Removed", "off-by-default": "⏻ Off by default", "moved-to-fod": "🧩 Moved to Feature on Demand" };

const ent = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const text = h => String(h ?? "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "")
  .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ent[e]).replace(/\s+/g, " ").trim();
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const rel = v => REL.find(r => r.v === v);
const relDate = v => rel(v).ga === "TBA" ? PREVIEW_DATE : rel(v).ga;
const vlabel = v => v === 2028 ? "Windows Server 2028 vNext (preview)" : `Windows Server ${v}`;

const feature = f => ({
  id: f.id, version: f.ver, name: f.name, icon: f.ic, category: f.cat,
  status: f.status, status_label: STATUS[f.status][0],
  ...(f.available_from ? { available_from: f.available_from } : {}),
  ...(f.build && f.build !== "n/a" ? { build: f.build } : {}),
  summary: text(f.sum), summary_html: f.sum, why_html: f.why,
  before: { release: f.beforeLabel || PREV[f.ver], html: f.prev }, after: { release: f.afterLabel || `Windows Server ${f.ver}`, html: f.now },
  notes_html: f.notes,
  powershell: f.ps.map(p => ({ title: p.t, code: p.c, verified: !!p.v })),
  sources: f.src.map(su).filter(Boolean),
  url: `${BASE}features.html#f-${f.id}`, api_url: `${API}features/${f.id}.json`,
});
const timeline = g => Object.fromEntries(Object.entries(g.e).map(([v, t]) => [v, t.split(",").map(x => EVN[x])]));
const grave = g => {
  const tl = timeline(g), all = Object.values(tl).flat();
  return {
    id: slug(g.n), name: g.n, category: g.c,
    state: all.includes("removed") ? "removed" : all.includes("deprecated") ? "deprecated" : all[0],
    timeline: tl, explanation_html: g.x, replacement: text(g.rep), url: `${BASE}graveyard.html#gy-${slug(g.n)}`,
  };
};
const events = GY.flatMap(g => Object.entries(g.e).flatMap(([v, t]) => t.split(",").map(x => ({
  id: `${slug(g.n)}-${v}-${EVN[x]}`, name: g.n, category: g.c, version: +v, event: EVN[x],
  date: relDate(+v), replacement: text(g.rep), explanation_html: g.x, url: `${BASE}graveyard.html#gy-${slug(g.n)}`,
})))).sort((a, b) => b.version - a.version || a.name.localeCompare(b.name));
const release = r => ({
  active_directory: adLevels[r.v],
  version: r.v, name: r.name, channel: "LTSC", state: r.ga === "TBA" ? "preview" : "ga",
  ga: r.ga === "TBA" ? null : r.ga, build: r.build, servicing_version: r.ver || null,
  mainstream_end: r.ms || null, extended_end: r.es || null, preview_expires: r.pv || null,
  tagline: r.tag ? text(r.tag) : null, blurb: r.blurb ? text(r.blurb) : null,
  headlines: (r.head || []).map(text),
  esu_end: r.esu || null,
  support_state: supState(LC.find(l => l.v === r.v), T0).k,
  feature_count: ALL.filter(f => f.ver === r.v).length,
  support_url: `${API}support.json`,
  url: r.hidden ? `${BASE}graveyard.html` : `${BASE}features.html#${r.v}`, api_url: `${API}releases/${r.v}.json`,
});

const meta = { schema_version: SCHEMA, almanac_version: VERSION, generated: NOW, home: BASE, license_note: "Facts summarised from Microsoft Learn, Tech Community and Support. Windows Server 2028 data is preview and may change." };
const wrap = (o) => ({ ...meta, ...o });
const FEATS = ALL.map(feature), GRAVE = GY.map(grave), RELS = REL.map(release);

/* ---------- support & timeline ---------- */
const supportItem = l => {
  const s = supState(l, T0), r = rel(l.v);
  return {
    id: lcId(l).slice(3), release: LCN(l), name: l.name, policy: l.policy || null,
    state: s.k, state_label: s.label, state_until: s.until,
    ga: l.ga || null, mainstream_end: l.mainstream_end || null, extended_end: l.extended_end || null,
    esu_end: l.esu_end || null, esu_years: l.esu_years || null, esu_azure_end: l.esu_azure_end || null,
    ...(l.published ? {} : { preview_expires: r?.pv || null, preview_build: r?.build || null }),
    latest_update: l.latest_build ? { name: l.latest_update, date: l.latest_update_date, build: l.latest_build, url: l.latest_update_url || null } : null,
    lifecycle_url: l.source, release_info_url: l.release_info || null, url: `${BASE}support.html#${lcId(l)}`,
  };
};
const LS = latestSupported(T0);
const NEXT = lcEvents().find(e => e.date > T0 && e.kind !== "ga");
const SUPPORT = {
  as_of: T0,
  latest_supported: LS ? { release: LCN(LS), name: LS.name, mainstream_end: LS.mainstream_end, extended_end: LS.extended_end } : null,
  next_milestone: NEXT ? { date: NEXT.date, release: LCN(NEXT.l), event: { ms: "mainstream-end", es: "extended-end", esu: "esu-end" }[NEXT.kind], title: NEXT.t } : null,
  count: LC.length, items: [...LC].sort((a, b) => b.v - a.v).map(supportItem),
  changes: LCLOG,
  conventions: "state is computed on the as_of date: mainstream, extended, esu, esu-azure, eos (end of support), preview or upcoming. Dates come from Microsoft Lifecycle; end dates are the last day of support. latest_update comes from Windows Server release information. changes records every lifecycle data change the weekly watcher has seen.",
};
const TL = timelineEvents().map(e => ({
  date: e.date === "TBA" ? null : e.date, date_tba: e.date === "TBA", kind: e.kind, ...(e.sub ? { subkind: e.sub } : {}),
  release: Number.isInteger(e.v) ? e.v : LCN(LC.find(l => l.v === e.v)),
  title: e.title, detail: text(e.html), upcoming: e.date === "TBA" || e.date > T0, url: BASE + e.url,
}));

/* ---------- vNext snapshots ----------
   Every build of the site snapshots the 2028 data into build/history/vnext/<build>.json.
   Snapshots are never overwritten: a data change within the same build is saved as <build>-r2.json, -r3 ...
   Consecutive snapshots are diffed so no preview-era data point is lost. */
const HIST = path.join(ROOT, "history", "vnext");
fs.mkdirSync(HIST, { recursive: true });
const r28 = rel(2028);
const arr = x => x == null ? [] : Array.isArray(x) ? x : [x];
const snapNow = {
  build: String(r28.build),
  release: { build: String(r28.build), servicing_version: r28.ver, preview_expires: r28.pv || null, tagline: text(r28.tag), headlines: (r28.head || []).map(text) },
  features: D.F28.map(f => ({
    id: f.id, name: f.name, status: f.status, build: f.build || null, category: f.cat, summary: text(f.sum), now: text(f.now),
    notes: arr(f.notes).map(text), powershell: f.ps.map(p => ({ title: p.t, code: p.c, verified: !!p.v })),
  })),
  graveyard: GY.filter(g => g.e[2028]).map(g => ({ id: slug(g.n), name: g.n, events: g.e[2028].split(",").map(x => EVN[x]) })),
};
const snapKey = f => f.replace(".json", "").split("-r").map(Number);
const snapFiles = () => fs.readdirSync(HIST).filter(f => /^\d+(-r\d+)?\.json$/.test(f))
  .sort((a, b) => { const [x, y] = [snapKey(a), snapKey(b)]; return x[0] - y[0] || (x[1] || 1) - (y[1] || 1); });
const loadSnap = f => JSON.parse(fs.readFileSync(path.join(HIST, f), "utf8"));
const snapBody = s => JSON.stringify({ build: s.build, release: s.release, features: s.features, graveyard: s.graveyard });
{
  const fl = snapFiles(), last = fl.length ? loadSnap(fl.at(-1)) : null;
  if (!last || snapBody(last) !== snapBody(snapNow)) {
    const same = fl.filter(f => f.split(/[-.]/)[0] === snapNow.build).length;
    const name = same ? `${snapNow.build}-r${same + 1}.json` : `${snapNow.build}.json`;
    fs.writeFileSync(path.join(HIST, name), JSON.stringify({ ...snapNow, captured: NOW }, null, 2) + "\n");
    console.log("  new vNext snapshot", name);
  }
}
const SNAPS = snapFiles().map(f => ({ file: f, ...loadSnap(f) }));
const FLD = { name: "Name", category: "Category", build: "First build", summary: "Summary", now: "What 2028 does" };
const stl = s => STATUS[s]?.[0] || s;
function diffSnap(a, b) {
  const out = [], A = new Map(a.features.map(f => [f.id, f])), B = new Map(b.features.map(f => [f.id, f]));
  const add = (type, kind, id, name, detail, extra = {}) => out.push({ type, kind, id, name, detail, ...extra });
  for (const [id, f] of B) {
    const o = A.get(id);
    if (!o) { add("added", "feature", id, f.name, `New feature: <b>${f.name}</b> (${stl(f.status)})`); continue; }
    if (o.status !== f.status) add("changed", "feature", id, f.name, `<b>${f.name}</b>: status ${stl(o.status)} → ${stl(f.status)}`, { field: "status", from: o.status, to: f.status });
    for (const k of Object.keys(FLD)) if ((o[k] ?? null) !== (f[k] ?? null))
      add("changed", "feature", id, f.name, `<b>${f.name}</b>: ${FLD[k].toLowerCase()} changed`, { field: k, from: o[k] ?? null, to: f[k] ?? null });
    if (JSON.stringify(o.notes) !== JSON.stringify(f.notes)) add("changed", "feature", id, f.name, `<b>${f.name}</b>: caveats updated`, { field: "notes", from: o.notes, to: f.notes });
    const P = ps => new Map(ps.map(p => [p.title, p]));
    const [po, pn] = [P(o.powershell), P(f.powershell)];
    for (const [t, p] of pn) {
      if (!po.has(t)) add("added", "powershell", id, f.name, `<b>${f.name}</b>: new command "${esc(t)}"`, { to: p });
      else if (JSON.stringify(po.get(t)) !== JSON.stringify(p)) add("changed", "powershell", id, f.name, `<b>${f.name}</b>: command "${esc(t)}" changed${po.get(t).verified !== p.verified ? (p.verified ? ", now verified" : ", no longer verified") : ""}`, { from: po.get(t), to: p });
    }
    for (const [t, p] of po) if (!pn.has(t)) add("removed", "powershell", id, f.name, `<b>${f.name}</b>: command "${esc(t)}" dropped`, { from: p });
  }
  for (const [id, o] of A) if (!B.has(id)) add("removed", "feature", id, o.name, `Feature dropped from the preview: <b>${o.name}</b>`, { from: o });
  const G = g => new Map(g.map(x => [x.id, x]));
  const [ga, gb] = [G(a.graveyard), G(b.graveyard)];
  for (const [id, g] of gb) {
    const o = ga.get(id);
    if (!o) add("added", "graveyard", id, g.name, `Graveyard: <b>${g.name}</b> is now ${g.events.join(" and ")} in 2028`);
    else if (o.events.join() !== g.events.join()) add("changed", "graveyard", id, g.name, `Graveyard: <b>${g.name}</b> changed from ${o.events.join(" and ")} to ${g.events.join(" and ")}`, { from: o.events, to: g.events });
  }
  for (const [id, o] of ga) if (!gb.has(id)) add("removed", "graveyard", id, o.name, `Graveyard: <b>${o.name}</b> no longer listed for 2028`, { from: o.events });
  for (const k of ["build", "preview_expires", "tagline"]) if (a.release[k] !== b.release[k])
    add("changed", "release", "2028", "Windows Server 2028", `Release ${k.replace("_", " ")}: ${esc(a.release[k] ?? "–")} → ${esc(b.release[k] ?? "–")}`, { field: k, from: a.release[k], to: b.release[k] });
  return out;
}
const PVDIFF = SNAPS.slice(1).map((s, i) => ({ build: s.build, snapshot: s.file, from_build: SNAPS[i].build, from_snapshot: SNAPS[i].file, captured: s.captured, changes: diffSnap(SNAPS[i], s) }));
const PVD = { snapshots: SNAPS.map(s => ({ build: s.build, file: s.file, captured: s.captured, features: s.features.length, graveyard: s.graveyard.length })), diffs: PVDIFF };
const fbuild = f => (String(f.build || "").match(/\d{5}/) || [])[0];
PV.forEach(p => { p.b = String(p.b); });
const VNEXT = PV.map(p => ({
  build: p.b, date: p.d, milestone: !!p.m, branding: p.br || "Windows Server 2025",
  highlights: p.h.map(text), highlights_html: p.h,
  features: D.F28.filter(f => fbuild(f) === p.b).map(f => ({ id: f.id, name: f.name, first_seen: /≤/.test(f.build) ? "by this build" : "this build", url: `${BASE}features.html#f-${f.id}` })),
  tracked_changes: PVDIFF.filter(d => d.build === p.b),
  sources: p.src.map(su).filter(Boolean), ai_drafted: !!p.ai, url: `${BASE}vnext.html#b${p.b}`,
}));
const inventoryFile = "data/kb-update-inventory.json";
const reviewedBuilds = previewKb.coverage.builds;
const builds = [...reviewedBuilds];
for (const {build,date,sources} of VNEXT) {
  if (builds.some(b => b.build === build)) continue;
  const source = sources.find(s => /^https:\/\/techcommunity\.microsoft\.com\/[^?#]*announcing-[^?#]*build-/i.test(s));
  if (source) builds.push({build,date,source}); // Announcement only; not an issue review.
}
const updates = buildUpdates({ledger:servicingKb.coverage.ledger,
  inventory:fs.existsSync(path.join(SRC,inventoryFile)) ? JSON.parse(rd(inventoryFile)) : [],
  supplements:JSON.parse(rd("data/kb-update-supplements.json")), builds, issues:kb.items, fixes:kb.fixes});
// A Server advisory can prescribe a package not listed as a Server OS update.
const updateIds = new Set(updates.map(u => u.id));
const referencedFixes = Object.entries(kb.fixes).filter(([id,f]) => !updateIds.has(id) && f.provenance && f.url)
  .map(([id,f]) => ({id,source:f.url,provenance:f.provenance,issues:kb.items.flatMap(i =>
    i.releases.filter(r => r.fix === id || r.partialFix === id || r.hotpatch === id)
      .map(r => ({id:i.id,version:r.version,relation:r.partialFix === id ? "partial" : "fixed"})))}));

/* ---------- write ---------- */
fs.rmSync(OUT, { recursive: true, force: true });
const w = (p, s) => { const f = path.join(OUT, p); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, s); };
const wj = (p, o) => w(p, JSON.stringify(o, null, 2) + "\n");
for (const [f, t, d, m] of SITE) w(f, doc(f, t, d, m));
fs.cpSync(path.join(SRC, "og"), path.join(OUT, "og"), { recursive: true });
fs.cpSync(path.join(SRC, "icons", "app"), path.join(OUT, "icons"), { recursive: true });
fs.copyFileSync(path.join(SRC, "icons", "logo.svg"), path.join(OUT, "icons", "logo.svg"));
fs.copyFileSync(path.join(SRC, "icons", "app", "favicon.ico"), path.join(OUT, "favicon.ico"));
w("manifest.webmanifest", JSON.stringify({
  name: "The Server Almanac", short_name: "Almanac", description: "Windows Server, from shipped to vNext.",
  start_url: "./", scope: "./", display: "standalone", background_color: "#070b14", theme_color: "#070b14",
  icons: [
    { src: "icons/logo.svg", sizes: "any", type: "image/svg+xml" },
    { src: "icons/icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" }
  ]
}, null, 2) + "\n");
w("assets/almanac.css", CSS);
w("assets/octicons-LICENSE.txt", rd("icons/octicons-LICENSE"));
const host = new URL(BASE).hostname;
if (!/github\.io$|^localhost$|^127\./.test(host) && process.env.ALMANAC_CNAME !== "0") w("CNAME", host + "\n");
w(".nojekyll", "");
w("version.json", JSON.stringify({ version: VERSION, generated: NOW, latest_vnext_build: PV.at(-1).b }) + "\n");
w("assets/almanac.js", `const PVD=${JSON.stringify(PVD)};\n` + JS);
w("assets/kb-updates.js", `const KB_UPDATES=${JSON.stringify(updates)};\n`);
// Other pages need only identifiers and labels for global search. Avoid shipping the evidence graph twice.
const searchUpdates = updates.map(u => [u.id,u.version,u.date,u.build,u.type,u.channels]);
w("assets/kb-update-search.js", `const KB_UPDATES=${JSON.stringify(searchUpdates)}.map(([id,version,date,build,type,channels])=>({id,version,date,build,type,channels}));\n`);
wj("api/v1/vnext.json", wrap({
  release: 2028, aliases: ["vNext", "Windows Server vNext", "Windows Server 2028 (preview)"], state: "preview",
  count: VNEXT.length, latest_build: PV.at(-1).b, builds: [...VNEXT].reverse(),
  snapshots: PVD.snapshots.map(s => ({ ...s, api_url: `${API}vnext/snapshots/${s.file}` })),
  conventions: "builds are newest first. tracked_changes lists differences between consecutive Almanac data snapshots, with from/to values kept.",
}));
for (const s of SNAPS) wj(`api/v1/vnext/snapshots/${s.file}`, wrap({ ...s, file: undefined }));
wj("api/v1/almanac.json", wrap({ releases: RELS, features: FEATS, graveyard: GRAVE, lineage: lineage(), trivia: trivia(), support: SUPPORT, timeline: TL }));
wj("api/v1/support.json", wrap(SUPPORT));
wj("api/v1/kb.json", wrap(kb));
wj("api/kb.json", wrap(kb));
wj("api/v1/updates.json", wrap({count:updates.length, items:updates, referencedFixes}));
wj("api/v1/timeline.json", wrap({ count: TL.length, kinds: Object.keys(TLK), items: TL,
  conventions: "Oldest first. date is null and date_tba true when Microsoft has announced something without a date. upcoming is relative to the build date." }));
wj("api/v1/releases.json", wrap({ count: RELS.length, items: RELS }));
for (const r of RELS) wj(`api/v1/releases/${r.version}.json`, wrap({
  ...r, features: FEATS.filter(f => f.version === r.version), graveyard_events: events.filter(e => e.version === r.version),
}));
wj("api/v1/releases/vnext.json", wrap({ ...RELS.find(r => r.version === 2028), alias_of: `${API}releases/2028.json`,
  features: FEATS.filter(f => f.version === 2028), graveyard_events: events.filter(e => e.version === 2028), preview_builds: `${API}vnext.json` }));
wj("api/v1/features.json", wrap({ count: FEATS.length, items: FEATS }));
for (const f of FEATS) wj(`api/v1/features/${f.id}.json`, wrap(f));
wj("api/v1/graveyard.json", wrap({ count: GRAVE.length, versions: GYV, items: GRAVE }));
wj("api/v1/graveyard/events.json", wrap({ count: events.length, items: events }));
wj("api/v1/lineage.json", wrap(lineage()));
wj("api/v1/trivia.json", wrap(trivia()));
wj("api/v1/index.json", wrap({
  feeds: { rss: BASE + "feed.xml", json_feed: BASE + "feed.json" },
  endpoints: {
    almanac: API + "almanac.json", releases: API + "releases.json", release: API + "releases/{version}.json",
    features: API + "features.json", feature: API + "features/{id}.json",
    graveyard: API + "graveyard.json", graveyard_events: API + "graveyard/events.json",
    lineage: API + "lineage.json", trivia: API + "trivia.json",
    support: API + "support.json", kb: API + "kb.json", updates: API + "updates.json", timeline: API + "timeline.json",
    vnext: API + "vnext.json", vnext_release: API + "releases/vnext.json", vnext_snapshot: API + "vnext/snapshots/{file}",
  },
  versions: RELS.map(r => r.version), feature_ids: FEATS.map(f => f.id),
  conventions: "Fields ending in _html contain HTML; others are plain text. Dates are ISO 8601. Graveyard events: deprecated, removed, off-by-default, moved-to-fod.",
}));
function lineage() { return { columns: ["capability", ...VERS.map(String)], items: LIN.map(r => ({ capability: text(r[0]), ...Object.fromEntries(VERS.map((v, i) => [v, r[i + 1] === "–" ? null : text(r[i + 1])])) })) }; }
function trivia() { return { quiz: QUIZ2.map(([q, o, a, ex]) => ({ question: text(q), options: o.map(text), answer: a, explanation: text(ex) })), facts: [...DYK2.map(d => [...d, 0]), ...DYKC()].map(([v, h, c]) => ({ version: v || null, text: text(h), text_html: h, computed: !!c })) }; }

/* ---------- feeds ---------- */
const items = [
  ...kb.items.filter(i => i.firstSeenOn || i.earliestKbOn).map(i => ({
    id:`almanac:issue:${i.id}`, url:`${BASE}kb.html#${i.id}`, date:i.firstSeenOn || i.earliestKbOn,
    title:`Known issues: ${i.title}`, tags:["known-issue",i.status,...new Set(i.releases.map(r => String(r.version)))],
    html:`<p>${esc(i.symptoms)}</p><p>${esc(i.action)}</p><p><a href="${attr(i.source)}">Microsoft guidance</a></p>`,
    summary:i.symptoms,
  })),
  ...RELS.filter(r => VERS.includes(r.version)).map(r => ({
    id: `almanac:release:${r.version}`, url: `${BASE}features.html#${r.version}`, date: relDate(r.version),
    title: `${vlabel(r.version)}: ${r.tagline}`, tags: ["release", String(r.version)],
    html: `<p>${r.blurb}</p><ul>${r.headlines.map(h => `<li>${esc(h)}</li>`).join("")}</ul><p>GA: ${r.ga || "TBA"} · Build ${r.build}${r.mainstream_end ? ` · Mainstream until ${r.mainstream_end} · Extended until ${r.extended_end}` : ` · Preview expires ${r.preview_expires}`}</p>`,
    summary: r.blurb,
  })),
  ...FEATS.map(f => ({
    id: `almanac:feature:${f.id}`, url: f.url, date: f.available_from || relDate(f.version),
    title: `${f.icon} ${f.name} · ${vlabel(f.version)}`, tags: ["feature", String(f.version), f.category, f.status_label],
    html: `<p>${f.summary_html}</p><h4>Why it matters</h4><p>${f.why_html}</p><h4>Before (${f.before.release})</h4><p>${f.before.html}</p><h4>Now (${f.after.release})</h4><p>${f.after.html}</p>${f.powershell.length ? `<h4>PowerShell</h4>${f.powershell.map(p => `<p><b>${esc(p.title)}</b>${p.verified ? "" : " (unverified)"}</p><pre><code>${esc(p.code)}</code></pre>`).join("")}` : ""}`,
    summary: f.summary,
  })),
  ...VNEXT.map(p => ({
    id: `almanac:vnext:${p.build}`, url: p.url, date: p.date,
    title: `🧪 vNext preview build ${p.build}${p.milestone ? " (milestone)" : ""}`, tags: ["vnext", "preview-build", "2028"],
    html: `<p>Branded ${p.branding}.</p>${p.highlights.length ? `<ul>${p.highlights_html.map(h => `<li>${h}</li>`).join("")}</ul>` : "<p>No headline features recorded.</p>"}${p.features.length ? `<p><b>Features first seen:</b> ${p.features.map(f => esc(f.name)).join(", ")}</p>` : ""}${p.tracked_changes.map(d => `<p><b>Tracked data changes since ${d.from_build}:</b></p><ul>${d.changes.map(c => `<li>${c.type}: ${c.detail}</li>`).join("")}</ul>`).join("")}`,
    summary: `${p.branding} preview build ${p.build}. ${p.highlights.join(" ")}`.trim(),
  })),
  ...events.filter(e => e.event === "deprecated" || e.event === "removed").map(e => ({
    id: `almanac:graveyard:${e.id}`, url: e.url, date: e.date,
    title: `${EVL[e.event]} in ${vlabel(e.version)}: ${e.name}`, tags: ["graveyard", e.event, String(e.version), e.category],
    html: `<p>${e.explanation_html}</p><p><b>Use instead:</b> ${esc(e.replacement)}</p>`,
    summary: `${e.name} is ${e.event} in ${vlabel(e.version)}. Use instead: ${e.replacement}`,
  })),
  ...lcEvents().filter(e => e.kind !== "ga" && e.date <= T0 && e.date >= "2020-01-01").map(e => ({
    id: `almanac:support:${lcId(e.l).slice(3)}-${e.kind}`, url: `${BASE}support.html#${lcId(e.l)}`, date: e.date,
    title: `🛟 ${e.t}`, tags: ["support", e.kind, LCN(e.l)],
    html: `<p>${esc(e.t)} on ${e.date}.</p><p><a href="${e.l.source}">Microsoft Lifecycle: ${esc(e.l.name)}</a></p>`,
    summary: `${e.t} on ${e.date}.`,
  })),
].sort((a, b) => b.date.localeCompare(a.date) || a.title.localeCompare(b.title));

function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }
const xml = s => esc(s).replace(/"/g, "&quot;");
const cdata = s => `<![CDATA[${String(s).replace(/]]>/g, "]]]]><![CDATA[>")}]]>`;
const rfc822 = d => new Date(d + "T12:00:00Z").toUTCString();
const TITLE = "The Server Almanac", DESC = "What's new, sunsetting and removed in every Windows Server release, from 2019 to the 2028 preview (vNext).";

w("feed.xml", `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
<title>${TITLE}</title>
<link>${xml(BASE)}</link>
<description>${xml(DESC)}</description>
<language>en</language>
<lastBuildDate>${new Date(NOW).toUTCString()}</lastBuildDate>
<generator>The Server Almanac ${VERSION}</generator>
<atom:link href="${xml(BASE)}feed.xml" rel="self" type="application/rss+xml"/>
${items.map(i => `<item>
<title>${xml(i.title)}</title>
<link>${xml(i.url)}</link>
<guid isPermaLink="false">${xml(i.id)}</guid>
<pubDate>${rfc822(i.date)}</pubDate>
${i.tags.map(t => `<category>${xml(t)}</category>`).join("")}
<description>${cdata(i.html)}</description>
</item>`).join("\n")}
</channel>
</rss>
`);
wj("feed.json", {
  version: "https://jsonfeed.org/version/1.1", title: TITLE, home_page_url: BASE, feed_url: BASE + "feed.json",
  description: DESC, language: "en",
  items: items.map(i => ({ id: i.id, url: i.url, title: i.title, content_html: i.html, summary: i.summary, date_published: i.date + "T12:00:00Z", tags: i.tags })),
});

console.log(`Built The Server Almanac v${VERSION} → ${OUT}\n  base ${BASE}\n  ${FEATS.length} features · ${RELS.length} releases · ${GRAVE.length} graveyard · ${events.length} events · ${items.length} feed items`);
