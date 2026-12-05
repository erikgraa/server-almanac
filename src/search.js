const searchTopics=[
  {detect:/\b(?:pqc|post[- ]quantum|ml[- ]?(?:dsa|kem)(?:\d+)?)\b/i,terms:"pqc post-quantum post quantum cryptography"},
  {detect:/\b(?:ad ?cs|active directory certificate services)\b/i,terms:"adcs ad cs active directory certificate services"}
];
const strip=h=>String(h??"").replace(/<[^>]+>/g," ").replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/\s+/g," ").trim();
const searchWords=q=>q.trim().toLowerCase().split(/\s+/).filter(Boolean);

function indexSearch(e){
  const title=strip(e.t).toLowerCase(),meta=strip(`${e.s} ${e.k}`).toLowerCase();
  const body=strip(e.x).toLowerCase(),aliases=(e.aliases||[]).join(" ").toLowerCase();
  const topics=text=>searchTopics.filter(topic=>topic.detect.test(text)).map(topic=>topic.terms).join(" ");
  return {...e,title,meta,body,relatedTitle:topics(title),related:[aliases,topics(`${meta} ${body} ${aliases}`)].join(" ")};
}

function featureSearchEntry(f){
  return indexSearch({k:"Feature",i:f.ic||"✨",t:f.name,s:`${f.ver===2028?"2028 vNext":f.ver} · ${f.cat}`,
    x:[f.sum,f.why,...f.ps.map(p=>`${p.t} ${p.c}`)].join(" "),aliases:f.aliases,u:`features.html#f-${f.id}`});
}
function kbSearchEntry(issue,release,fixes={}){
  const fixTypes=[release.fix,release.hotpatch].map(k=>({OOB:"out-of-band OOB",B:"monthly security update"}[fixes[k]?.type]));
  const identifiers=[release.origin,release.fix,release.reportedIn,release.guidance,release.hotpatch,release.build,fixes[release.fix]?.build,fixes[release.hotpatch]?.build].filter(Boolean).map(s=>s.toLowerCase());
  return indexSearch({k:"Known Issues & Fixes",i:"🔎",t:issue.title,s:`Server ${release.version} · ${issue.status}`,identifiers,searchAliases:issue.searchAliases||[],
    x:[issue.symptoms,issue.action,release.origin,release.fix,release.hotpatch,release.guidance,release.reportedIn,release.build,issue.firstSeen,issue.resolution,fixes[release.fix]?.build,fixes[release.hotpatch]?.build,...fixTypes].filter(Boolean).join(" "),
    u:`kb.html?release=${release.version}#${issue.id}`});
}

function searchScore(e,words){
  if(e.identifiers)return kbMatch(e,words).score;
  return literalScore(e,words);
}
function literalScore(e,words){
  let n=0;
  for(const w of words){
    if(e.title.includes(w))n+=12;
    else if(e.meta.includes(w))n+=7;
    else if(e.relatedTitle.includes(w))n+=5;
    else if(e.body.includes(w))n+=3;
    else if(e.related.includes(w))n+=1;
    else return 0;
  }

  return n+(e.k==="Feature"?1:0);
}

const kbTokens=s=>s.toLowerCase().replace(/[’']/g,"").match(/[\p{L}\d]+(?:\.\d+)*/gu)||[];
const kbNoise=new Set("a an the in on after for to of me my is are gets".split(" "));
function kbMatch(e,words){
  const tokens=kbTokens(words.join(" ")).filter(w=>!kbNoise.has(w));
  if(!tokens.length)return {score:0};
  const exact=tokens.filter(w=>/^(?:kb\d+|0x[\da-f]+|\d{5}\.\d+)$/.test(w));
  const content=kbTokens(`${e.title} ${e.body} ${e.meta}`);
  if(exact.some(w=>!e.identifiers.includes(w)&&!content.includes(w)))return {score:0};
  const literal=literalScore(e,tokens);
  if(literal&&exact.length)return {score:10000+(exact.every(w=>e.identifiers.includes(w))?1000:0)+literal,reason:`Exact identifier: ${exact.join(", ")}`};
  const alias=e.searchAliases.find(a=>{const ts=kbTokens(a);return tokens.every(w=>ts.includes(w))});
  if(literal)return {score:100+literal,reason:tokens.every(w=>e.title.includes(w))?"Matched the issue title":"Matched the issue details"};
  return alias?{score:50+tokens.length,reason:`Matched symptom phrase: ${alias}`}:{score:0};
}
