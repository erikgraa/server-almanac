import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import test from "node:test";

const source=readFileSync(new URL("../src/search.js",import.meta.url),"utf8");
const {featureSearchEntry,searchScore,searchWords}=runInNewContext(source+"\n;({featureSearchEntry,searchScore,searchWords})");
const entry=(name,sum,aliases=[])=>featureSearchEntry({name,sum,aliases,ver:2028,cat:"Security",ps:[]});
const score=(item,q)=>searchScore(item,searchWords(q));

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
