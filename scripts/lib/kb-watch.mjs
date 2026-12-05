import { createHash } from "node:crypto";
import { RELEASE_INFO } from "./lifecycle.mjs";

const text = html => html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/gi, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const digest = s => createHash("sha256").update(s).digest("hex").slice(0, 20);
const references=s=>[...new Set(text(s).match(/\b(?:KB\d{6,8}|\d{5}\.\d+|0x[\da-f]+)\b/gi)||[])];

export function servicingUpdates(html) {
  const updates = [];
  for (const [,row] of html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const c = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => text(m[1]));
    if (c.length===5 && /^(?:17763|20348|26100)\.\d+$/.test(c[3]) && /^KB\d+$/.test(c[4]) && c[2]>="2026-11-01")
      updates.push({kb:c[4],date:c[2],build:c[3],channel:c[1]});
  }
  if (!updates.length) throw new Error("No Server 2019, 2022 or 2025 servicing rows found");
  return updates;
}

export function kbSection(html) {
  const section=html.match(/<h2\b[^>]*>\s*Known issues in this update\s*<\/h2>([\s\S]*?)(?=<h2\b|<\/article>)/i)?.[1];
  if (!section || !text(section)) throw new Error("Missing known-issues section");
  const changes=html.match(/>\s*Change log\s*<[\s\S]*?<table\b[^>]*>([\s\S]*?)<\/table>/i)?.[1]||"";
  const dates=[...changes.matchAll(/<tr\b[^>]*>\s*<td\b[^>]*>([\s\S]*?)<\/td>/gi)]
    .map(m=>text(m[1])).filter(s=>/^[A-Z][a-z]+ \d{1,2}, \d{4}$/.test(s)&&Number.isFinite(Date.parse(s+" UTC")))
    .map(s=>new Date(s+" UTC").toISOString().slice(0,10)).sort();
  return {hash:digest(text(section)),titles:[...section.matchAll(/<summary\b[^>]*>([\s\S]*?)<\/summary>/gi)].map(m=>text(m[1])),references:references(section),...(dates.length?{articleUpdatedOn:dates.at(-1)}:{})};
}

// Preserve previous observations when entries roll off Microsoft's lists.
export async function watchKb(previous,get,today=new Date().toISOString().slice(0,10)) {
  const records={...previous},changes=[],seen=new Set();
  function observe(key,value) {
    seen.add(key);
    const {history=[],observedOn,...old}=previous[key]||{};
    if(JSON.stringify(old)===JSON.stringify(value))return;
    const next={...value,observedOn:today};
    if(previous[key])next.history=[...history,{...old,...(observedOn?{observedOn}:{})}];
    changes.push({key,...next});records[key]=next;
  }
  for (const [prefix,slug] of [["","windows-server-2025"],["2022/","windows-server-2022"],["2019/","windows-10-1809-and-windows-server-2019"]]) for (const page of ["status","resolved-issues"]) {
    const url=`https://learn.microsoft.com/en-us/windows/release-health/${page}-${slug}`;
    const html=await get(url);
    const rows=[...html.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map(m=>m[1]);
    const incidents=rows.filter(row=>/href="#\d+msgdesc"/.test(row));
    if (!incidents.length && !/no (?:current )?known issues/i.test(text(html))) throw new Error(`Missing incident list: ${url}`);
    for (const row of incidents) {
      const [,anchor,label]=row.match(/href="#(\d+msgdesc)"[^>]*>([\s\S]*?)<\/a>/i);
      observe(`${prefix}${page}/${anchor}`,{url:`${url}#${anchor}`,hash:digest(text(row)),titles:[text(label)],references:references(row)});
    }
  }
  for (const u of servicingUpdates(await get(RELEASE_INFO))) {
    const url=`https://support.microsoft.com/help/${u.kb.slice(2)}`;
    try { observe(u.kb,{url,...u,...kbSection(await get(url))}); }
    catch(e){
      if(previous[u.kb]&&[404,410].includes(e.status))continue;
      throw new Error(`${u.kb}: ${e.message}`,{cause:e});
    }
  }
  for(const [key,{history,observedOn,...old}] of Object.entries(previous)){
    if(!seen.has(key)&&!old.noLongerListed)observe(key,{...old,noLongerListed:true});
  }
  return {records,changes};
}
