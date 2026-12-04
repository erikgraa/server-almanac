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

function searchScore(e,words){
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
