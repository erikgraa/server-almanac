import {readFile,writeFile} from "node:fs/promises";
import {pathToFileURL} from "node:url";
import {feed,releaseRows} from "./lib/kb-backfill.mjs";

export function retainNewUpdates(reviewed,previous,current){
  const key=r=>`${r.version}/${r.channel}/${r.kb}`;
  const archived=new Set(reviewed.map(key));
  const unique=new Map();
  for(const row of [...previous,...current]){
    if(!/^KB\d+$/.test(row.kb)||archived.has(key(row)))continue;
    if(!row.url||new URL(row.url).origin!=="https://support.microsoft.com")throw Error(`Missing Microsoft Support URL for ${row.kb}`);
    unique.set(key(row),row);
  }
  return [...unique.values()].sort((a,b)=>a.date.localeCompare(b.date)||key(a).localeCompare(key(b)));
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const file=new URL("../src/data/kb-update-inventory.json",import.meta.url);
  const previous=JSON.parse(await readFile(file,"utf8"));
  const {coverage}=JSON.parse(await readFile(new URL("../src/data/kb-servicing.json",import.meta.url),"utf8"));
  const response=await fetch(feed,{signal:AbortSignal.timeout(30000)});
  if(!response.ok)throw Error(`Microsoft release table: HTTP ${response.status}`);
  const next=retainNewUpdates(coverage.ledger,previous,releaseRows(await response.text()));
  if(JSON.stringify(next)!==JSON.stringify(previous))await writeFile(file,JSON.stringify(next,null,2)+"\n");
  console.log(`${next.length} supplemental update rows retained`);
}
