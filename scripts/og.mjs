// Renders the 1200x630 social preview cards (Open Graph / Twitter) into src/og/*.png with headless Chrome or Edge.
// The PNGs are committed, so normal builds (and Docker) don't need a browser. Re-run after changing a page's title.
// Usage: node scripts/og.mjs   (set CHROME to the browser binary if it isn't found)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUT = path.join(ROOT, "src", "og");
export const CARDS = [
  ["active-directory", "ad", "Active Directory", "Compare schema versions, domain and forest functional levels, and the features those levels enable."],
  ["index", "home", "The Server Almanac", "Every Windows Server release: what's new, why it matters, PowerShell, and what was deprecated or removed."],
  ["features", "features", "What's new, release by release", "Every feature with its significance, before and after, and PowerShell to enable or disable it."],
  ["vnext", "vnext", "vNext build log", "Every Windows Server 2028 preview build, and what changed between them."],
  ["timeline", "timeline", "Timeline", "Releases, support milestones, preview builds, new features and removals in date order."],
  ["support", "support", "Support & lifecycle", "End-of-support countdowns, mainstream, extended and ESU dates, and the latest update for each release."],
  ["graveyard", "graveyard", "Sunset & Graveyard", "Every deprecated and removed Windows Server role and feature."],
  ["lineage", "lineage", "Lineage", "How Windows Server capabilities evolved from release to release."],
  ["trivia", "trivia", "Trivia", "Quiz yourself on Windows Server, from 2016 to 2028."],
  ["api", "api", "API & data", "Free static JSON API, RSS and JSON Feed. No keys, CORS open."],
];

const SPRITE = fs.readFileSync(path.join(ROOT, "src", "icons.svg"), "utf8");
const LOGO = fs.readFileSync(path.join(ROOT, "src", "icons", "logo.svg"), "utf8").replace("<svg ", '<svg width="46" height="46" ');
const esc = s => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const html = ([, icon, title, sub], home) => `<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box;margin:0}
html,body{width:1200px;height:630px;overflow:hidden}
body{font-family:"Segoe UI Variable Display","Segoe UI",Inter,system-ui,sans-serif;color:#e8ecf6;padding:64px 72px;position:relative;
background:radial-gradient(900px 500px at 105% -10%,#4cc9f033,transparent 60%),radial-gradient(800px 500px at -10% 115%,#a48bff33,transparent 60%),#070b16}
body:before{content:"";position:absolute;inset:0;background-image:linear-gradient(#ffffff08 1px,transparent 1px),linear-gradient(90deg,#ffffff08 1px,transparent 1px);background-size:48px 48px}
.top{display:flex;align-items:center;gap:16px;font-size:30px;font-weight:700;position:relative}
.top svg{display:block}
h1 .ic{width:84px;height:84px;flex:none;padding:14px;border-radius:22px;color:#64baff;background:#3b9eff1f;border:2px solid #3b9eff55}
h1 .ic svg{width:100%;height:100%;fill:none;stroke:currentColor;stroke-width:1.75;stroke-linecap:round;stroke-linejoin:round}
h1{font-size:${home ? 92 : 80}px;line-height:1.02;letter-spacing:-.035em;margin:${home ? 44 : 56}px 0 22px;font-weight:800;position:relative;display:flex;gap:26px;align-items:center}
h1 span{font-size:.9em}
p{font-size:31px;line-height:1.35;color:#a9b3c9;max-width:1000px;position:relative}
.vs{position:absolute;left:72px;right:72px;bottom:56px;display:flex;gap:14px;align-items:center}
.v{padding:9px 20px;border-radius:999px;font-size:26px;font-weight:700;border:2px solid currentColor;background:color-mix(in srgb,currentColor 12%,transparent)}
.d{margin-left:auto;font-size:26px;color:#7d89a3;font-weight:600}
</style><body>
${SPRITE}
<div class="top">${LOGO}The Server Almanac</div>
<h1>${home ? "" : `<span class="ic"><svg><use href="#i-${icon}"/></svg></span>`}${home ? `<div>Windows Server<br><span style="font-size:1em;background:linear-gradient(90deg,#4cc9f0,#3fd68b,#ffb547,#a48bff);-webkit-background-clip:text;color:transparent">2019 → 2028</span></div>` : esc(title)}</h1>
<p>${esc(sub)}</p>
<div class="vs"><span class="v" style="color:#4cc9f0">2019</span><span class="v" style="color:#3fd68b">2022</span><span class="v" style="color:#ffb547">2025</span><span class="v" style="color:#a48bff">2028 vNext</span><span class="d">almanac.graa.dev</span></div>`;

function browser() {
  const c = [process.env.CHROME, "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
    "C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"].filter(Boolean);
  const b = c.find(p => fs.existsSync(p));
  if (!b) throw new Error("No Chrome or Edge found. Set CHROME to the browser binary.");
  return b;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const bin = browser(), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "almanac-og-"));
  fs.mkdirSync(OUT, { recursive: true });
  for (const card of CARDS) {
    const src = path.join(tmp, card[0] + ".html"), png = path.join(OUT, card[0] + ".png");
    fs.writeFileSync(src, html(card, card[0] === "index"));
    execFileSync(bin, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--force-device-scale-factor=1", `--user-data-dir=${path.join(tmp, "profile")}`,
      "--window-size=1200,630", `--screenshot=${png}`, "file:///" + src.replace(/\\/g, "/")], { stdio: "ignore" });
    console.log(`og/${card[0]}.png ${fs.statSync(png).size} bytes`);
  }
  fs.rmSync(tmp, { recursive: true, force: true });
}
