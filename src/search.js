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
  const identifiers=[release.origin,release.fix,release.partialFix,release.reportedIn,release.guidance,release.hotpatch,release.build,fixes[release.fix]?.build,fixes[release.partialFix]?.build,fixes[release.hotpatch]?.build].filter(Boolean).map(s=>s.toLowerCase());
  return indexSearch({k:"Known Issues & Fixes",i:"🔎",t:issue.title,s:`Server ${release.version} · ${issue.status}`,identifiers,searchAliases:issue.searchAliases||[],
    x:[issue.symptoms,issue.action,release.resolution,release.partialScope,...identifiers,issue.firstSeen,issue.resolution,...fixTypes].filter(Boolean).join(" "),
    u:`kb.html?release=${release.version}#${issue.id}`});
}

const updateTypeLabel=t=>({B:"Monthly security (B)",C:"Preview (C)",D:"Preview (D)",OOB:"Out-of-band (OOB)"}[t]||t);
function updateSearchEntry(u){
  const title=u.id.startsWith("preview-")?`Insider build ${u.build}`:u.id;
  const month=u.date?new Date(u.date).toLocaleDateString("en-US",{month:"long",year:"numeric",timeZone:"UTC"}):"";
  return indexSearch({k:"Update",i:"📦",t:title,s:`Server ${u.version} · ${updateTypeLabel(u.type)}`,updateDate:u.date,
    identifiers:[u.id,u.build].filter(Boolean).map(s=>String(s).toLowerCase()),searchAliases:[],
    x:[u.build,u.date,month,...u.channels].filter(Boolean).join(" "),u:`kb.html?view=updates#${u.id}`});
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
  if(e.updateDate){
    const query=words.join(" ");
    const iso=query.match(/\b\d{4}-\d{2}(?:-\d{2})?\b/);
    if(iso&&!e.updateDate.startsWith(iso[0]))return {score:0};
    const named=query.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{4})\b/i);
    if(named){
      const month="jan feb mar apr may jun jul aug sep oct nov dec".split(" ").indexOf(named[1].slice(0,3).toLowerCase())+1;
      if(!e.updateDate.startsWith(`${named[2]}-${String(month).padStart(2,"0")}`))return {score:0};
    }
  }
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
