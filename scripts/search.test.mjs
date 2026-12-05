import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const source=readFileSync(new URL("../src/search.js",import.meta.url),"utf8");
const {featureSearchEntry,kbSearchEntry,updateSearchEntry,searchScore,searchWords}=runInNewContext(source+"\n;({featureSearchEntry,kbSearchEntry,updateSearchEntry,searchScore,searchWords})");
const entry=(name,sum,aliases=[])=>featureSearchEntry({name,sum,aliases,ver:2028,cat:"Security",ps:[]});
const score=(item,q)=>searchScore(item,searchWords(q));
test("catalog search recognizes a KB, build or release month without matching a different exact KB",()=>{
  const u=updateSearchEntry({id:"KB5044284",version:2025,build:"26100.2033",date:"2024-10-08",type:"Monthly security update",channels:["LTSC"]});
  for(const q of ["kb5044284","26100.2033","Oct 2024","2024-10","Server 2025 LTSC"])assert.ok(score(u,q),q);
  assert.equal(score(u,"KB504428"),0);
  const dec=updateSearchEntry({id:"KB1234567",version:2025,build:"26100.10",date:"2024-12-10",type:"B",channels:["LTSC"]});
  for(const q of ["2024-10","2024-10-08","Oct 2025"])assert.equal(score(dec,q),0);
});
test("symptom aliases distinguish mail getting stuck and two different WSUS failures",()=>{
  const kb=JSON.parse(readFileSync(new URL("../src/data/kb.json",import.meta.url)));
  const items=kb.items.map(i=>[i.id,kbSearchEntry(i,i.releases[0],kb.fixes)]);
  for(const [query,id] of [["mail stuck after patching","exchange-owa-outbox"],["WSUS sync times out","wsus-sync-timeout"],["WSUS won’t show me the error details","wsus-sync-error-details"]]){
    assert.deepEqual(items.filter(([,e])=>score(e,query)).map(([key])=>key),[id]);
  }
  assert.equal(items.some(([,e])=>score(e,"KB513108")),false);
});
test("an error matches across releases, but a fixing KB matches only its own release",()=>{
  const issue={id:"mail",title:"Mail delivery",symptoms:"Exchange reports 0x80004005",action:"Check the update on the host.",status:"Resolved"};
  const a=kbSearchEntry(issue,{version:2022,origin:"KB5126655",fix:"KB5131090",build:"20348.5761"},{"KB5131090":{build:"20348.5870"}});
  const b=kbSearchEntry(issue,{version:2025,origin:"KB5126646",fix:"KB5131080",build:"26100.33650"});
  const partial=kbSearchEntry(issue,{version:2022,partialFix:"KB5129237",partialScope:"Multichannel only"},{"KB5129237":{build:"20348.5631"}});
  for(const q of ["KB5129237","20348.5631","multichannel"]){assert.ok(score(partial,q));assert.equal(score(b,q),0)}
  assert.ok(score(a,"0x80004005") && score(b,"0x80004005"));
  for(const q of ["KB5131090","kb5126655","20348.5761","20348.5870"]){assert.ok(score(a,q));assert.equal(score(b,q),0)}
});

test("new records inherit broader topics without conflating specific algorithms",()=>{
  const signing=entry("ML-DSA enrollment",""),tls=entry("Hybrid TLS","Negotiates ML-KEM"),other=entry("Storage update","");
  for(const q of ["PQC","post quantum cryptography","post-quantum cryptography"]){
    assert.ok(score(signing,q)>0 && score(tls,q)>0);
    assert.equal(score(other,q),0);
  }
  assert.ok(score(entry("PQC certificates",""),"PQC")>score(signing,"PQC"));
  assert.equal(score(tls,"ML-DSA"),0);
  assert.equal(score(signing,"ML-KEM"),0);
});

test("accepted aliases and AD CS spellings are searchable without an ID list",()=>{
  const item=entry("Enrollment update","Active Directory Certificate Services",["Example Enrollment Name"]);
  for(const q of ["ADCS","AD CS","Example Enrollment Name"])assert.ok(score(item,q)>0);
  assert.ok(score(entry("ADCS update",""),"active directory certificate services")>0);
});
