/* Support status and timeline, shared by the build (API, feeds) and the browser.
   LC comes from src/data/lifecycle.json (refreshed weekly from Microsoft Lifecycle) and is the
   single source of truth for GA and end-of-support dates: it overrides the dates in REL. */
REL.forEach(r=>{const l=LC.find(x=>x.v===r.v);if(l&&l.published){r.ga=l.ga;r.ms=l.mainstream_end;r.es=l.extended_end;if(l.esu_end)r.esu=l.esu_end}});
const TODAY=()=>new Date().toISOString().slice(0,10);
const LCN=l=>l.name.replace("Windows Server ","");
const lcId=l=>"ws-"+LCN(l).toLowerCase().replace(/\s+/g,"-");
/* k: mainstream | extended | esu | esu-azure | eos | preview | upcoming */
function supState(l,t=TODAY()){
  if(!l.published)return{k:"preview",label:"Preview · not supported in production",until:REL.find(r=>r.v===l.v)?.pv||null};
  if(t<l.ga)return{k:"upcoming",label:"Not released yet",until:l.ga};
  if(t<=l.mainstream_end)return{k:"mainstream",label:"Mainstream support",until:l.mainstream_end};
  if(t<=l.extended_end)return{k:"extended",label:"Extended support · security fixes only",until:l.extended_end};
  if(l.esu_end&&t<=l.esu_end)return{k:"esu",label:"Extended Security Updates (paid)",until:l.esu_end};
  if(l.esu_azure_end&&t<=l.esu_azure_end)return{k:"esu-azure",label:"ESU on Azure only",until:l.esu_azure_end};
  return{k:"eos",label:"End of support",until:l.esu_azure_end||l.esu_end||l.extended_end};
}
const SUPK={mainstream:["🟢","Mainstream"],extended:["🟡","Extended"],esu:["🟠","ESU"],"esu-azure":["🟠","ESU (Azure)"],eos:["⚫","Out of support"],preview:["🧪","Preview"],upcoming:["⏳","Upcoming"]};
const latestSupported=(t=TODAY())=>LC.filter(l=>l.published&&l.ga<=t&&t<=l.mainstream_end).sort((a,b)=>b.v-a.v)[0]||LC.filter(l=>l.published&&l.ga<=t).sort((a,b)=>b.v-a.v)[0];
/* Lifecycle milestones: GA, end of mainstream, end of extended, end of ESU */
function lcEvents(){
  return LC.filter(l=>l.published).flatMap(l=>[
    {date:l.ga,kind:"ga",l,t:`${l.name} released`},
    {date:l.mainstream_end,kind:"ms",l,t:`${l.name}: mainstream support ends`},
    {date:l.extended_end,kind:"es",l,t:`${l.name}: extended support ends`+(l.esu_end?" (paid ESU continues)":"")},
    ...(l.esu_end?[{date:l.esu_end,kind:"esu",l,t:`${l.name}: Extended Security Updates end`+(l.esu_azure_end&&l.esu_azure_end>l.esu_end?" (except on Azure)":"")}]:[]),
    ...(l.esu_azure_end&&l.esu_azure_end>(l.esu_end||"")?[{date:l.esu_azure_end,kind:"esu",l,t:`${l.name}: ESU on Azure ends`}]:[]),
  ]).sort((a,b)=>a.date.localeCompare(b.date));
}
/* Build number → release (UBR after the dot is optional) */
const BUILDMAP=[[6001,6003,2008],[7600,7601,2008.5],[9200,9200,2012],[9600,9600,2012.5],[14393,14393,2016],[17763,17763,2019],[20348,20348,2022],[26100,26100,2025]];
function buildToRelease(s){
  const m=String(s).match(/(\d{4,5})(?:\.(\d+))?/);if(!m)return null;
  const b=+m[1],ubr=m[2]!=null?+m[2]:null,hit=BUILDMAP.find(([a,z])=>b>=a&&b<=z);
  if(hit)return{v:hit[2],build:b,ubr};
  if(b>26100)return{v:2028,build:b,ubr,preview:true};
  return null;
}
/* Timeline events. kind: ga | support | preview | features | graveyard. date "TBA" = announced, no date yet */
const TLK={ga:["🚀","Releases"],support:["🛟","Support milestones"],preview:["🧪","Preview builds"],features:["🧩","New features"],graveyard:["🪦","Graveyard"]};
function timelineEvents(){
  const ev=[],gaOf=v=>(LC.find(l=>l.v===v&&l.published)||{}).ga||null;
  for(const e of lcEvents())ev.push({date:e.date,kind:e.kind==="ga"?"ga":"support",sub:e.kind,v:e.l.v,title:e.t,html:e.kind==="ga"?(REL.find(r=>r.v===e.l.v)?.tag||""):"",url:e.kind==="ga"&&[2019,2022,2025].includes(e.l.v)?`features.html#${e.l.v}`:`support.html#${lcId(e.l)}`});
  const r28=REL.find(r=>r.v===2028);
  if(!gaOf(2028)){
    ev.push({date:"TBA",kind:"ga",v:2028,title:"Windows Server 2028: general availability",html:"Microsoft hasn't announced a release date. The Almanac fills it in automatically when the lifecycle page appears.",url:"support.html#ws-2028"});
    if(r28.pv)ev.push({date:r28.pv,kind:"preview",sub:"expiry",v:2028,title:`Current vNext preview builds expire`,html:`Build ${r28.build} and earlier stop working after this date.`,url:"vnext.html"});
  }
  for(const p of PV)ev.push({date:p.d,kind:"preview",sub:"build",v:2028,title:`vNext preview build ${p.b}${p.m?" · milestone":""}`,html:p.h.join(" "),url:`vnext.html#b${p.b}`,b:String(p.b)});
  for(const v of [2019,2022,2025]){const fs=FX.filter(f=>f.ver===v);if(fs.length)ev.push({date:gaOf(v),kind:"features",v,title:`${fs.length} new features in Windows Server ${v}`,html:fs.map(f=>f.ic+" "+f.name).join(" · "),url:`features.html#${v}`,ids:fs.map(f=>f.id)})}
  const byB={};for(const f of F28){const b=(String(f.build).match(/\d{5}/)||[])[0],p=b&&PV.find(x=>String(x.b)===b);(byB[p?p.d:"TBA"]=byB[p?p.d:"TBA"]||[]).push(f)}
  for(const [d,fs] of Object.entries(byB))ev.push({date:d,kind:"features",v:2028,title:`${fs.length} vNext feature${fs.length>1?"s":""} ${d==="TBA"?"announced, not tied to a build":"first seen"}`,html:fs.map(f=>f.ic+" "+f.name).join(" · "),url:"features.html#2028",ids:fs.map(f=>f.id)});
  for(const v of [2016,2019,2022,2025,2028]){
    const L=x=>GY.filter(g=>(g.e[v]||"").split(",").includes(x));
    for(const [x,word] of [["r","removed"],["d","sunsetting (deprecated)"]]){const gs=L(x);if(gs.length)ev.push({date:v===2028?"TBA":gaOf(v),kind:"graveyard",sub:x==="r"?"removed":"deprecated",v,title:`${gs.length} ${word} in Windows Server ${v}${v===2028?" vNext":""}`,html:gs.map(g=>g.n).join(" · "),url:"graveyard.html",names:gs.map(g=>g.n)})}
  }
  return ev.filter(e=>e.date).sort((a,b)=>(a.date==="TBA")-(b.date==="TBA")||a.date.localeCompare(b.date)||Object.keys(TLK).indexOf(a.kind)-Object.keys(TLK).indexOf(b.kind));
}
