// Weekly data watcher. Detects new Windows Server vNext preview builds and changes to the
// Microsoft Learn pages the Almanac is built from, then prepares a reviewable update.
//   - New builds are appended to src/data/vnext-builds.json (flagged ai:true until reviewed).
//   - GitHub Models (GITHUB_TOKEN with models:read) drafts highlights and feature proposals.
//     Without a token it falls back to the post's headings, so the pipeline never needs Copilot.
//   - Support dates (Microsoft Lifecycle) and latest updates (release information) are facts, so they
//     are applied straight to src/data/lifecycle.json and logged in history/lifecycle-log.json.
//   - Everything it found is written to .update/pr-body.md for the pull request.
// Usage: node scripts/update.mjs [--dry-run]
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { refreshLifecycle, LC_FILE } from "./lib/lifecycle.mjs";
import { watchKb } from "./lib/kb-watch.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const DRY = process.argv.includes("--dry-run");
const TOKEN = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
const MODEL = process.env.ALMANAC_MODEL || "openai/gpt-4.1";
const RSS = "https://techcommunity.microsoft.com/t5/s/gxcuf89792/rss/board?board.id=WindowsServerInsiders";
const LEARN = {
  "removed-deprecated": "https://learn.microsoft.com/en-us/windows-server/get-started/removed-deprecated-features-windows-server",
  "whats-new-2028": "https://learn.microsoft.com/en-us/windows-server/get-started/whats-new-windows-server-2028",
  "whats-new-2025": "https://learn.microsoft.com/en-us/windows-server/get-started/whats-new-windows-server-2025",
};
const BUILDS = path.join(ROOT, "src/data/vnext-builds.json");
const STATE = path.join(ROOT, "history/watch-state.json");
const CHANGELOG = path.join(ROOT, "CHANGELOG.md");
const OUTDIR = path.join(ROOT, ".update");
const LCLOG = path.join(ROOT, "history/lifecycle-log.json");

const readJson = (f, d) => fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : d;
const ent = { amp: "&", lt: "<", gt: ">", quot: '"', "#39": "'", nbsp: " " };
const text = h => String(h ?? "").replace(/<(br|\/p|\/li|\/h\d|\/tr)[^>]*>/gi, "\n").replace(/<[^>]+>/g, " ")
  .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ent[e]).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(n))
  .split("\n").map(l => l.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n");
const esc = s => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const tag = (x, t) => (x.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`)) || [])[1]?.replace(/^<!\[CDATA\[|\]\]>$/g, "") ?? "";
const unxml = s => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");

async function get(url) {
  const r = await fetch(url, { headers: { "user-agent": "server-almanac-watcher (+https://github.com/erikgraa/server-almanac)" } });
  if (!r.ok) throw Object.assign(new Error(`${r.status} ${url}`),{status:r.status});
  return r.text();
}

async function ask(system, user) {
  if (!TOKEN) return null;
  const r = await fetch("https://models.github.ai/inference/chat/completions", {
    method: "POST",
    headers: { authorization: `Bearer ${TOKEN}`, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ model: MODEL, temperature: 0.1, response_format: { type: "json_object" },
      messages: [{ role: "system", content: system }, { role: "user", content: user }] }),
  });
  if (!r.ok) { console.warn(`GitHub Models: ${r.status} ${(await r.text()).slice(0, 300)}`); return null; }
  try { return JSON.parse(JSON.parse(await r.text()).choices[0].message.content); } catch (e) { console.warn("GitHub Models: bad JSON", e.message); return null; }
}

const SYS_BUILD = `You extract facts from a Microsoft "Announcing Windows Server vNext Preview Build" post for a reference site.
Only state what the post says. Never invent features, dates or commands. Reply with JSON:
{"branding": "product name the build is branded as, e.g. Windows Server 2028",
 "expires": "YYYY-MM-DD preview expiry if stated, else null",
 "highlights": ["1-4 short plain-English sentences on what is new or changed in this build"],
 "new_features": [{"name": "...", "category": "Security|Storage|Networking|Hyper-V|Management|Identity|Platform|Other", "summary": "one sentence", "powershell": [{"title": "...", "code": "only if the post shows it"}]}],
 "deprecated_or_removed": [{"name": "...", "event": "deprecated|removed", "replacement": "if stated"}],
 "known_issues": ["short"]}`;
const SYS_LEARN = `You compare two versions of a Microsoft Learn page about Windows Server and list concrete changes for a reference site.
Only use the lines given. Reply with JSON: {"summary": "one or two sentences", "changes": [{"kind": "deprecated|removed|new-feature|clarification|other", "name": "feature or role", "version": "Windows Server version if clear", "detail": "short"}]}`;

// Fallback without a model: the sub-headings (or first sentences) of the post's "What's New" section.
function whatsNew(html) {
  const parts = html.split(/(?=<h[1-4][^>]*>)/i);
  const i = parts.findIndex(x => /^<h[1-4][^>]*>[\s\S]*?what.{0,8}s new/i.test(x));
  if (i < 0) return [];
  const lvl = +parts[i].match(/^<h([1-4])/i)[1], out = [];
  for (const part of parts.slice(i + 1)) {
    const l = +part.match(/^<h([1-4])/i)[1];
    if (l <= lvl) break;
    const h = text(part.match(/^<h[1-4][^>]*>([\s\S]*?)<\/h[1-4]>/i)[1]);
    const first = text(part.replace(/^<h[1-4][^>]*>[\s\S]*?<\/h[1-4]>/i, "")).split("\n")[0]?.match(/^.{20,220}?[.!](\s|$)/)?.[0]?.trim();
    if (h) out.push(first ? `<b>${esc(h)}</b>: ${esc(first)}` : `${esc(h)}.`);
  }
  if (!out.length) out.push(...text(parts[i]).split("\n").slice(1).filter(l => l.length > 30).slice(0, 3).map(l => esc(l.match(/^.{30,220}?[.!?](\s|$)/)?.[0]?.trim() || l.slice(0, 200).replace(/\s\S*$/, "") + "…")));
  return out.slice(0, 4);
}
const builds = readJson(BUILDS, []);
const state = readJson(STATE, { learn: {}, seen_posts: [] });
const latest = Math.max(...builds.map(b => +b.b));
const report = { builds: [], learn: [], notes: [] };

/* ---------- new preview builds ---------- */
try {
  const xml = await get(RSS);
  const posts = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(m => ({
    title: unxml(tag(m[1], "title")), link: unxml(tag(m[1], "link")).replace(/#.*$/, ""), date: new Date(tag(m[1], "pubDate")),
    html: unxml(tag(m[1], "description")),
  })).filter(p => /^announcing\b.*\bbuild\s+\d{5}/i.test(p.title));
  const fresh = posts.map(p => ({ ...p, b: p.title.match(/build\s+(\d{5})/i)[1] }))
    .filter(p => +p.b > latest && !builds.some(x => x.b === p.b))
    .sort((a, b) => +a.b - +b.b);
  for (const p of fresh) {
    const body = text(p.html).slice(0, 14000);
    const ai = await ask(SYS_BUILD, `Title: ${p.title}\nDate: ${p.date.toISOString().slice(0, 10)}\n\n${body}`);
    const heads = whatsNew(p.html);
    const entry = {
      b: p.b, d: p.date.toISOString().slice(0, 10),
      ...(ai?.branding && !/2025/.test(ai.branding) ? { br: ai.branding } : {}),
      h: (ai?.highlights?.length ? ai.highlights.map(esc) : heads.length ? heads : ["See the announcement for details."])
        .concat(ai?.expires ? [`Expires ${ai.expires}.`] : []),
      src: [p.link], ai: true,
    };
    builds.push(entry);
    report.builds.push({ ...entry, title: p.title, link: p.link, ai });
    console.log(`+ build ${p.b} (${entry.d})${ai ? " drafted with GitHub Models" : " (no model, headings only)"}`);
  }
  if (!fresh.length) console.log(`No new builds after ${latest}.`);
} catch (e) { report.notes.push(`Feed check failed: ${e.message}`); console.warn(e.message); }

/* ---------- Microsoft Learn pages ---------- */
for (const [key, url] of Object.entries(LEARN)) {
  try {
    const html = await get(url);
    const updated = (html.match(/<meta name="updated_at" content="([^"]+)"/) || [])[1] || null;
    const main = html.match(/<main[\s\S]*?<\/main>/)?.[0] || html;
    const lines = text(main.replace(/<(script|style|nav)[\s\S]*?<\/\1>/gi, "")).split("\n").filter(l => l.length > 2);
    const hash = crypto.createHash("sha256").update(lines.join("\n")).digest("hex").slice(0, 16);
    const prev = state.learn[key];
    if (prev && prev.hash !== hash) {
      const A = new Set(prev.lines), B = new Set(lines);
      const added = lines.filter(l => !A.has(l)), removed = prev.lines.filter(l => !B.has(l));
      const ai = await ask(SYS_LEARN, `Page: ${url}\n\nRemoved lines:\n${removed.slice(0, 80).join("\n")}\n\nAdded lines:\n${added.slice(0, 80).join("\n")}`);
      report.learn.push({ key, url, updated, from: prev.updated, added, removed, ai });
      console.log(`~ ${key} changed (+${added.length} −${removed.length})`);
    } else if (!prev) console.log(`= ${key} baseline recorded`);
    state.learn[key] = { url, updated, hash, checked: new Date().toISOString().slice(0, 10), lines };
  } catch (e) { report.notes.push(`${key}: ${e.message}`); console.warn(e.message); }
}

/* ---------- support lifecycle (applied automatically) ---------- */
let lifecycle = null;
report.lifecycle = [];
try {
  const r = await refreshLifecycle(readJson(LC_FILE, { releases: [] }));
  report.notes.push(...r.notes);
  report.lifecycle = r.changes;
  if (r.changes.length) lifecycle = r.lifecycle;
  console.log(r.changes.length ? r.changes.map(c => `~ ${c.detail}`).join("\n") : "Lifecycle data unchanged.");
} catch (e) { report.notes.push(`Lifecycle check failed: ${e.message}`); console.warn(e.message); }

/* ---------- write ---------- */
const kbState=path.join(ROOT,"history/kb-watch.json");
const kbObserved=path.join(ROOT,"history/kb-observed.json");
const reviewedKb=readJson(kbState,{});
const kbWatch=await watchKb(readJson(kbObserved,reviewedKb),get);
const newObservations=kbWatch.changes.length;
kbWatch.changes=Object.entries(kbWatch.records).filter(([key,r])=>JSON.stringify(r)!==JSON.stringify(reviewedKb[key])).map(([key,r])=>({key,...r}));
const proposalTitles=[...new Set(kbWatch.changes.filter(r=>!r.noLongerListed).flatMap(r=>r.titles))];
let kbDraft=null;
if(TOKEN&&proposalTitles.length){
  kbDraft=await ask("Suggest plain-language search phrases for the supplied Microsoft issue titles. Return JSON {\"items\":[{\"title\":\"exact supplied title\",\"aliases\":[\"short admin symptom phrase\"]}]}. Only rephrase the observed symptom or use familiar product names. Do not introduce causes, fixes, KB numbers, release versions, commands or status. This is a search-only draft for human review.",JSON.stringify(proposalTitles));
}
const changed = report.builds.length || report.learn.length || kbWatch.changes.length;
const md = [];
md.push(`## 🔄 Automated data update`, ``, `Found by the weekly watcher on ${new Date().toISOString().slice(0, 10)}. ${TOKEN ? `Drafted with GitHub Models (\`${MODEL}\`).` : "No model token, so entries use the post's headings."} **Review before merging.** Entries marked \`ai: true\` show an "AI-drafted" badge on the site until you remove the flag.`, ``);
if (report.lifecycle.length) md.push(`### 🛟 Support lifecycle (already applied)`, ``, `From [Microsoft Lifecycle](https://learn.microsoft.com/en-us/lifecycle/products/?terms=windows%20server) and [Windows Server release information](https://learn.microsoft.com/en-us/windows/release-health/windows-server-release-info). These are facts, so they were committed straight to \`main\` and the site was redeployed.`, ``, ...report.lifecycle.map(c => `- ${c.detail}`), ``);
for (const b of report.builds) {
  md.push(`### 🧪 Build ${b.b} · ${b.d}`, ``, `[${b.title}](${b.link})`, ``, ...b.h.map(h => `- ${h}`), ``);
  if (b.ai?.new_features?.length) md.push(`<details><summary>Proposed new features (${b.ai.new_features.length}), not applied</summary>`, ``, "```json", JSON.stringify(b.ai.new_features, null, 2), "```", `</details>`, ``);
  if (b.ai?.deprecated_or_removed?.length) md.push(`<details><summary>Proposed Graveyard changes (${b.ai.deprecated_or_removed.length}), not applied</summary>`, ``, "```json", JSON.stringify(b.ai.deprecated_or_removed, null, 2), "```", `</details>`, ``);
  if (b.ai?.known_issues?.length) md.push(`Known issues: ${b.ai.known_issues.join("; ")}`, ``);
}
for (const l of report.learn) {
  md.push(`### 📘 Learn page changed: [${l.key}](${l.url})`, ``, `Updated ${l.from || "?"} → ${l.updated || "?"}. ${l.ai?.summary || ""}`, ``);
  if (l.ai?.changes?.length) md.push(...l.ai.changes.map(c => `- **${c.kind}** · ${c.name}${c.version ? ` (${c.version})` : ""}: ${c.detail}`), ``);
  md.push(`<details><summary>Raw diff (+${l.added.length} −${l.removed.length})</summary>`, ``, "```diff", ...l.removed.slice(0, 60).map(x => `- ${x}`), ...l.added.slice(0, 60).map(x => `+ ${x}`), "```", `</details>`, ``);
}
if (report.notes.length) md.push(`### ⚠️ Notes`, ``, ...report.notes.map(n => `- ${n}`), ``);
if (kbWatch.changes.length) md.push("### Troubleshooting sources to review","",
  "Check new or revised known issues against `src/data/kb.json`. Merge duplicate reports, record the source, and verify the fixing update and its servicing channel before publishing.","",
  ...kbWatch.changes.map(r=>`- [${r.key}](${r.url})${r.noLongerListed?" · No longer listed; prior observation retained":""}${r.channel?` · ${r.channel} · ${r.build}`:""}: ${r.titles.join("; ")||"Review the known-issues section."}`),"");
if(Array.isArray(kbDraft?.items)){
  const suggestions=kbDraft.items.filter(x=>proposalTitles.includes(x?.title)&&Array.isArray(x.aliases)&&x.aliases.every(a=>typeof a==="string"&&a.length<=150));
  if(suggestions.length)md.push("### Draft search enrichment (not published)","","Review the phrases for each symptom. Add only accepted phrases to the corresponding `searchAliases` in `src/data/kb.json`.","","```json",JSON.stringify(suggestions,null,2),"```","");
}
md.push(`---`, `Proposals are not applied automatically. Edit \`src/data/*.js\` to accept them, or assign this PR to Copilot.`);

if (!DRY) {
  if(newObservations)fs.writeFileSync(kbObserved,JSON.stringify(kbWatch.records,null,2)+"\n");
  if (kbWatch.changes.length) fs.writeFileSync(kbState,JSON.stringify(kbWatch.records,null,2)+"\n");
  fs.writeFileSync(BUILDS, JSON.stringify(builds, null, 2) + "\n");
  state.lastRun = new Date().toISOString(); // shown as the "Up to date" badge in the site footer
  fs.writeFileSync(STATE, JSON.stringify(state, null, 2) + "\n");
  if (lifecycle) {
    fs.writeFileSync(LC_FILE, JSON.stringify(lifecycle, null, 2) + "\n");
    const log = readJson(LCLOG, []);
    log.push({ date: new Date().toISOString().slice(0, 10), changes: report.lifecycle });
    fs.mkdirSync(path.dirname(LCLOG), { recursive: true });
    fs.writeFileSync(LCLOG, JSON.stringify(log, null, 2) + "\n");
  }
  if ((report.builds.length||report.learn.length) && fs.existsSync(CHANGELOG)) {
    const lines = [...report.builds.map(b => `- 🧪 vNext preview build ${b.b} (${b.d}) added to the build log.`),
      ...report.learn.map(l => `- 📘 Microsoft Learn \`${l.key}\` changed; see the update PR for proposals.`)];
    let c = fs.readFileSync(CHANGELOG, "utf8");
    if (!/## \[Unreleased\]/.test(c)) c = c.replace(/\n## /, `\n## [Unreleased]\n\n## `);
    c = c.replace(/## \[Unreleased\]\n+(### Data\n+)?/, m => `## [Unreleased]\n\n### Data\n\n${lines.join("\n")}\n` + (m.includes("### Data") ? "" : "\n"));
    fs.writeFileSync(CHANGELOG, c);
  }
}
fs.mkdirSync(OUTDIR, { recursive: true });
fs.writeFileSync(path.join(OUTDIR, "pr-body.md"), md.join("\n") + "\n");
const title = [report.builds.length && `vNext build${report.builds.length > 1 ? "s" : ""} ${report.builds.map(b => b.b).join(", ")}`, report.learn.length && `Learn changes (${report.learn.map(l => l.key).join(", ")})`,kbWatch.changes.length&&"Troubleshooting sources"].filter(Boolean).join(" + ");
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `changed=${changed ? "true" : "false"}\nlifecycle=${report.lifecycle.length ? "true" : "false"}\ntitle=🔄 Data update: ${title || "no changes"}\n`);
console.log(changed ? `Update ready: ${title}` : "Nothing new for review.");
if (report.lifecycle.length) console.log(`${report.lifecycle.length} lifecycle change(s) applied.`);
