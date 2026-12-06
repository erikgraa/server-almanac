const su=k=>/^https?:/.test(k)?k:S[k];

F28.forEach(f=>{f.ver=2028;f.prev=f.v25;f.now=f.v28});
const ALL=[...FX,...F28];
const featureIndex=new Map(ALL.map(f=>[f,featureSearchEntry(f)]));
const VERS=[2019,2022,2025,2028];
const R=v=>REL.find(r=>r.v===v);
/* 2028 is both "vNext" and "preview" until GA */
const VL=v=>+v===2028?`2028 vNext <i class="pvb">preview</i>`:String(v);
// Shared across pages: renderers whose target is absent write into a detached element.
const $=s=>document.querySelector(s)||document.createElement("div");
const esc=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
const RIP=(s=16)=>`<svg class="ico" width="${s}" height="${s}" viewBox="0 0 96 96"><path d="M22 90V40a26 26 0 0 1 52 0v50z" fill="#2a3550" stroke="#94a3c0" stroke-width="5"/><text x="48" y="64" text-anchor="middle" font-family="Segoe UI,system-ui" font-weight="900" font-size="24" fill="#e6ecf7">RIP</text><path d="M8 90h80" stroke="#3fd68b" stroke-width="8" stroke-linecap="round"/></svg>`;
const SUN=(s=16)=>`<svg class="ico" width="${s}" height="${s}" viewBox="0 0 96 96"><path d="M18 66a30 30 0 0 1 60 0z" fill="#ffb547"/><g stroke="#ffb547" stroke-width="6" stroke-linecap="round"><path d="M48 18v12M18 36l8 8M78 36l-8 8M6 56h10M80 56h10"/></g><path d="M6 70h84M20 80h56" stroke="#ff8a5c" stroke-width="6" stroke-linecap="round"/></svg>`;
const EV={d:"Deprecated",r:"Removed",o:"Off by default",f:"Moved to Feature on Demand"};

/* support helpers (LC, supState, latestSupported come from data/support.js) */
const fmtD=d=>d?new Date(d+"T12:00:00Z").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"TBA";
const dDays=d=>Math.round((new Date(d+"T00:00:00Z")-new Date(TODAY()+"T00:00:00Z"))/864e5);
const rel2=n=>{const a=Math.abs(n),s=a>=730?Math.round(a/365.25)+" years":a>=60?Math.round(a/30.44)+" months":a+" day"+(a===1?"":"s");return n===0?"today":n>0?"in "+s:s+" ago"};
const vcl=l=>[2016,2019,2022,2025,2028].includes(l.v)?"vc-"+l.v:"vc-old";
const spill=s=>`<span class="spill sp-${s.k}"><i class="pd" aria-hidden="true"></i>${SUPK[s.k][1]}</span>`;
const LS=latestSupported();
if(LS)document.querySelector(`#active-directory .ad-table .vc-${LS.v} th`)?.insertAdjacentHTML("beforeend",' <span class="lsbadge" title="Latest supported release">LATEST</span>');
const lcOf=v=>LC.find(l=>l.v===+v);

function hl(code){
  return esc(code).split("\n").map(l=>{
    const i=l.indexOf("#");
    let body=i>=0?l.slice(0,i):l, com=i>=0?l.slice(i):"";
    body=body.replace(/("[^"]*"|'[^']*')/g,'<span class="c-str">$1</span>')
      .replace(/(\$[\w:]+)/g,'<span class="c-var">$1</span>')
      .replace(/(^|\s|\()([A-Z][a-z]+-[A-Za-z]+)/g,'$1<span class="c-cmd">$2</span>')
      .replace(/(\s)(-[A-Za-z]+)/g,'$1<span class="c-par">$2</span>');
    return body+(com?'<span class="c-com">'+com+'</span>':"");
  }).join("\n");
}
let CODES=[];
function codeBlock(p){const id=CODES.push(p.c)-1;const badge=p.v==null?"":` &nbsp;<span class="ver ${p.v?"y":"n"}">${p.v?"VERIFIED":"UNVERIFIED"}</span>`;return `<div class="code"><div class="hd"><span>${p.t}${badge}</span><button class="copy" onclick="cp(this,${id})">Copy</button></div><pre>${hl(p.c)}</pre></div>`}
const forestCommands=document.querySelector("#forest-check pre");
if(forestCommands)forestCommands.outerHTML=codeBlock({t:"PowerShell · ActiveDirectory module",c:forestCommands.textContent});
function cp(b,i){navigator.clipboard.writeText(CODES[i]).then(()=>{b.textContent="Copied ✓";b.classList.add("done");setTimeout(()=>{b.textContent="Copy";b.classList.remove("done")},1500)})}
const tag=f=>`<span class="vtag vc-${f.ver}">${f.afterLabel||VL(f.ver)}</span><span class="tag ${STATUS[f.status][1]}">${STATUS[f.status][0]}</span><span class="tag">${f.cat}</span>${f.build&&f.build!=="n/a"?(f.ver===2028&&/\d{5}/.test(f.build)?`<a class="tag" href="vnext.html#b${f.build.match(/\d{5}/)[0]}" onclick="event.stopPropagation()" title="Open in the vNext build log">Build ${f.build}</a>`:`<span class="tag">Build ${f.build}</span>`):""}`;
const prevName=v=>({2019:"Windows Server 2016",2022:"Windows Server 2019",2025:"Windows Server 2022",2028:"Windows Server 2025"})[v];

/* stats */
const nD=GY.filter(g=>Object.values(g.e).some(t=>t.includes("d"))).length, nR=GY.filter(g=>Object.values(g.e).some(t=>t.includes("r"))).length;
$("#feature-count").textContent=`${ALL.length} `;

/* releases */
$("#rel").innerHTML=REL.filter(r=>!r.hidden).map(r=>`<div class="vc-${r.v}" onclick="location.href='features.html#${r.v}'"><div class="yr">${r.v}</div><b>${r.tag}</b><dl>${lcOf(r.v)?`<dt>Status</dt><dd>${spill(supState(lcOf(r.v)))}${LS&&LS.v===r.v?` <span class="lsbadge">LATEST</span>`:""}</dd>`:""}<dt>GA</dt><dd>${r.ga}</dd><dt>Build</dt><dd>${r.build}${r.ver?` (${r.ver})`:""}</dd>${r.ms?`<dt>Mainstream</dt><dd>until ${r.ms}</dd><dt>Extended</dt><dd>until ${r.es}</dd>`:`<dt>Preview</dt><dd>expires ${r.pv}</dd>`}</dl><p>${r.blurb}</p>${r.v===2028?`<a class="tag" href="vnext.html" onclick="event.stopPropagation()" style="margin-top:8px;display:inline-block">🧪 ${PV.length} preview builds · build log →</a>`:""}</div>`).join("");

/* features */
const defaultRelease="2028";
let curV=defaultRelease,cur="All",q="";
if(LS)$("#lsb").innerHTML=`${ICO("check","lsb-i")}<span style="color:var(--tx)">Latest supported release: <b>${LS.name}</b></span><span>Mainstream support until ${fmtD(LS.mainstream_end)}, security updates until ${fmtD(LS.extended_end)}</span><a href="support.html">Support for every release →</a>`;
$("#vtabs").innerHTML=`<button class="vtab${curV==="all"?" on":""}" data-v="all">All releases</button>`+VERS.map(v=>`<button class="vtab vc-${v}${curV===String(v)?" on":""}" data-v="${v}">${VL(v)}<small>${ALL.filter(f=>f.ver===v).length}</small>${LS&&LS.v===v?`<em class="lsbadge" title="Latest supported release">LATEST</em>`:""}</button>`).join("");
const supLine=v=>{const l=lcOf(v);if(!l)return "";const s=supState(l);return `<span class="sup"><a href="support.html#${lcId(l)}" onclick="event.stopPropagation()" title="${s.label}">${spill(s)} ${s.k==="preview"?"not for production":s.k==="eos"?"ended "+fmtD(s.until):"until "+fmtD(s.until)}</a></span>`};
$("#vtabs").addEventListener("click",e=>{const b=e.target.closest(".vtab");if(b)pickVer(b.dataset.v)});
function pickVer(v){curV=String(v);document.querySelectorAll(".vtab").forEach(b=>b.classList.toggle("on",b.dataset.v===curV));renderFilters();renderGrid()}
function renderFilters(){
  const pool=ALL.filter(f=>curV==="all"||f.ver==curV);
  const categories=["All",...[...new Set(pool.map(f=>f.cat))].sort((a,b)=>a.localeCompare(b,"en"))];
  const words=searchWords(q);
  if(cur!=="All"&&!pool.some(f=>f.cat===cur&&(!words.length||searchScore(featureIndex.get(f),words))))cur="All";
  $("#filters").innerHTML=categories.map(c=>`<button class="chip ${c===cur?"on":""}" aria-pressed="${c===cur}" data-c="${c}">${c}</button>`).join("")+`<input class="search" placeholder="Search features…" oninput="q=this.value;renderGrid()">`;
  const input=document.querySelector("#filters input");if(input)input.value=q;
}
$("#filters").addEventListener("click",e=>{if(!e.target.dataset.c)return;cur=e.target.dataset.c;document.querySelectorAll("#filters .chip").forEach(c=>{const active=c.dataset.c===cur;c.classList.toggle("on",active);c.setAttribute("aria-pressed",String(active))});renderGrid()});
function renderGrid(){
  const vs=curV==="all"?[...VERS].reverse():[+curV];
  const words=searchWords(q);
  const out=vs.map(v=>{
    let list=ALL.filter(f=>f.ver===v&&(cur==="All"||f.cat===cur));
    if(words.length)list=list.map(f=>[searchScore(featureIndex.get(f),words),f]).filter(([n])=>n).sort((a,b)=>b[0]-a[0]).map(([,f])=>f);
    if(!list.length)return "";
    const r=R(v);
    return `<div class="vgroup vc-${v}"><h3>Windows Server ${VL(v)}</h3><span>${r.tag} · ${list.length} feature${list.length>1?"s":""}</span>${supLine(v)}</div><div class="grid">`+
      list.map(f=>`<div class="card vc-${v}" onclick="openModal('${f.id}')"><div class="ic">${f.ic}</div><h3>${f.name}</h3><p>${f.sum}</p><div class="tags">${tag(f)}</div></div>`).join("")+`</div>`;
  }).join("");
  $("#grid").innerHTML=out||`<p class="sub">No matches.</p>`;
}
renderFilters();renderGrid();

function detail(f,inSlide){
  return `<div class="tags">${tag(f)}</div>
  ${inSlide?`<div class="ic">${f.ic}</div><h2>${f.name}</h2>`:`<h3>${f.ic} ${f.name}</h3>`}
  <p class="${inSlide?"big":""}">${f.sum}</p>
  <h5>Why it matters</h5><p>${f.why}</p>
  <div class="kv"><div class="v25"><h4>Before · ${f.beforeLabel||prevName(f.ver)}</h4>${f.prev}</div><div class="v28"><h4 style="color:var(--v${f.ver})">Now · ${f.afterLabel||"Windows Server "+f.ver}</h4>${f.now}</div></div>
  ${f.notes.length&&!inSlide?`<h5>Caveats &amp; notes</h5><ul class="clean">${f.notes.map(n=>`<li>${n}</li>`).join("")}</ul>`:""}
  ${f.ps.length?`<h5>PowerShell</h5>${(inSlide?f.ps.slice(0,1):f.ps).map(codeBlock).join("")}`:(inSlide?"":`<h5>PowerShell</h5><p class="sub" style="margin:0">No feature-specific commands are documented.</p>`)}
  ${inSlide?"":`<h5>Sources</h5><ul class="clean">${f.src.map(s=>`<li><a href="${su(s)}" target="_blank" rel="noopener">${su(s).replace(/^https:\/\//,"").slice(0,90)}…</a></li>`).join("")}</ul>`}`;
}
function openModal(id){const f=ALL.find(x=>x.id===id);$("#mbox").innerHTML=`<button class="x" onclick="closeModal()">✕</button>`+detail(f);$("#modal").classList.add("open");document.body.style.overflow="hidden"}
function closeModal(){$("#modal").classList.remove("open");document.body.style.overflow=""}

/* lineage */
const LINX=LIN.map(([name,...cells])=>({name,text:(name+" "+cells.join(" ")).replace(/<[^>]+>/g,"").toLowerCase(),cells:cells.map((c,i)=>{
  if(c==="–")return {state:"none",detail:""};
  const state=c===cells[i-1]?"Continues":c.startsWith("Introduced")?"Introduced":
    ["Removed","Role removed","Shielded VMs removed → Trusted Launch VMs"].includes(c)?"Removed":i===0?"Baseline":"Update";
  return {state,detail:state==="Introduced"?c.replace(/^Introduced(?: · )?\s*/,""):c};
})}));
const LINV=["2019","2022","2025","2028"],LINS=["Baseline","Introduced","Update","Continues","Removed"];
for(const r of LINX){const intro=r.cells.findIndex(c=>c.state==="Introduced");r.cells.forEach((c,i)=>{if(c.state==="none")c.gap=intro>i?"Not yet available":i===LINV.length-1?"Nothing announced yet":"No change documented"})}
let linF="all";
function renderLin(){
  if(!document.getElementById("lin"))return;
  const q=$("#linq").value.trim().toLowerCase();
  const rows=LINX.filter(r=>(!q||r.text.includes(q))&&(linF==="all"||(linF==="2028"?["Introduced","Update","Removed"].includes(r.cells[3].state):r.cells.some(c=>c.state===linF))));
  const cell=(c,i)=>c.state==="none"?`<td class="ls-none${c.gap==="Not yet available"?" ls-pre":""}"><span class="lgap">${c.gap}</span></td>`:`<td class="ls-${c.state.toLowerCase()}"><small class="linstate ${c.state.toLowerCase()}">${c.state}</small>${c.detail}</td>`;
  $("#lin").innerHTML=rows.map(r=>`<tr><th scope="row">${r.name}</th>${r.cells.map(cell).join("")}</tr>`).join("");
  $("#lincards").innerHTML=rows.map(r=>`<article class="lincard"><h3>${r.name}</h3><ol>${r.cells.map((c,i)=>`<li class="vc-${LINV[i]} ls-${c.state.toLowerCase()}"><span class="ly">${LINV[i]==="2028"?"2028 vNext":LINV[i]}</span><div>${c.state==="none"?`<span class="lnone">${c.gap}</span>`:`<small class="linstate ${c.state.toLowerCase()}">${c.state}</small>${c.detail}`}</div></li>`).join("")}</ol></article>`).join("");
  $("#linnone").hidden=rows.length>0;
  document.querySelector(".linwrap").hidden=!rows.length;
}
if(document.getElementById("lin")){
  const n=k=>LINX.reduce((a,r)=>a+r.cells.filter(c=>c.state===k).length,0);
  $("#linlegend").innerHTML=LINS.map(k=>`<li><i class="linstate-dot ${k.toLowerCase()}"></i>${k} <small>${n(k)}</small></li>`).join("");
  const opts=[["all",`All ${LIN.length}`],["2028","Changed in 2028 vNext"],["Introduced","Has an introduction"],["Removed","Has a removal"]];
  $("#linf").innerHTML=opts.map(([v,l])=>`<button type="button" class="chip${v===linF?" on":""}" data-v="${v}" aria-pressed="${v===linF}">${l}</button>`).join("");
  $("#linf").addEventListener("click",e=>{const b=e.target.closest("[data-v]");if(!b)return;linF=b.dataset.v;$("#linf").querySelectorAll(".chip").forEach(x=>{x.classList.toggle("on",x===b);x.setAttribute("aria-pressed",x===b)});renderLin()});
  $("#linq").addEventListener("input",renderLin);
  renderLin();
}

/* graveyard */
const has=(g,t)=>Object.values(g.e).some(x=>x.includes(t));
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"");
const gyGroups=[["alive","Still shipping, deprecated","sunset"],["optional","Still shipping, optional","toggle"],["r","Removed","graveyard"]];
const gyGroup=g=>has(g,"r")?"r":has(g,"d")?"alive":"optional";
const gyChoices=(name,choices)=>choices.map(([v,label,cls=""])=>`<label class="${cls}"><input type="radio" name="${name}" value="${v}" ${v===""?"checked":""}><span>${label}</span></label>`).join("");
$("#gyrelease").innerHTML=gyChoices("release",[["","All releases"],...GYV.map(v=>{
  const tag=LS?.v===+v?"Latest":lcOf(v)?.published===false?"Preview":"";
  return [String(v),`<span class="gyv">${v}${tag?` <small>${tag}</small>`:""}</span><em data-n="${v}"></em>`,`vc-${v}`];
})]);
$("#gystatus").innerHTML=gyChoices("status",[["",`<span class="gst"><i class="gsi">${ICO("chart")}</i><b data-n="">0</b><span>All entries</span></span>`],...gyGroups.map(([k,l,ic])=>["".concat(k),`<span class="gst"><i class="gsi">${ICO(ic)}</i><b data-n="${k}">0</b><span>${l}</span></span>`,"gs-"+k])]);
if(document.getElementById("gyf"))$("#gyf").elements.release.value=defaultRelease;
$("#gyf").addEventListener("input",renderGY);
const gyTrack=g=>{
  const idx=Object.keys(g.e).map(v=>GYV.indexOf(+v)),a=Math.min(...idx),b=gyGroup(g)==="r"?Math.max(...idx):GYV.length-1;
  return `<span class="gytrack gt-${gyGroup(g)}" role="img" aria-label="${Object.entries(g.e).map(([v,ts])=>ts.split(",").map(t=>EV[t]).join(" and ")+" in "+(v==="2028"?"2028 preview":v)).join("; ")}"><span class="life" style="grid-column:${a+1}/${b+2};margin-left:calc(50% / ${b-a+1});margin-right:${gyGroup(g)==="r"?`calc(50% / ${b-a+1})`:"0"}"></span>${GYV.map((v,i)=>`<span class="gc" style="grid-column:${i+1}" data-y="${v===2028?"2028":"’"+String(v).slice(2)}">${(g.e[v]||"").split(",").filter(Boolean).map(t=>`<i class="mk mk-${t}" title="${EV[t]} · ${v===2028?"2028 preview":v}"></i>`).join("")}</span>`).join("")}</span>`;
};
function renderGY(){
  if(!document.getElementById("gy"))return;
  const {release,status}=$("#gyf").elements,q=$("#gysearch").value.trim().toLowerCase();
  const first=g=>Math.min(...Object.keys(g.e).map(Number));
  const byQ=g=>[g.n,g.c,g.x,g.rep].join(" ").toLowerCase().includes(q),byR=(g,r=release.value)=>!r||g.e[r],byS=g=>!status.value||gyGroup(g)===status.value;
  document.querySelectorAll("#gystatus [data-n]").forEach(b=>b.textContent=GY.filter(g=>byQ(g)&&byR(g)&&(!b.dataset.n||gyGroup(g)===b.dataset.n)).length);
  document.querySelectorAll("#gyrelease [data-n]").forEach(b=>b.textContent=GY.filter(g=>byQ(g)&&byS(g)&&g.e[b.dataset.n]).length);
  const list=GY.filter(g=>byR(g)&&byS(g)&&byQ(g)).sort((a,b)=>first(a)-first(b)||a.n.localeCompare(b.n));
  const rl=release.value?(release.value==="2028"?"2028 preview":release.value):"";
  $("#gycount").innerHTML=`Showing <b>${list.length}</b> of ${GY.length} roles and features${rl?` with a milestone in <b>${rl}</b>`:""}.${release.value||status.value||q?` <button type="button" class="linkbtn" id="gyall">Show everything</button>`:""}`;
  document.getElementById("gyall")?.addEventListener("click",()=>{$("#gyf").reset();$("#gyf").elements.release.value="";renderGY()});
  $("#gy").innerHTML=gyGroups.map(([k,label,ic])=>{
    const items=list.filter(g=>gyGroup(g)===k);
    if(!items.length)return "";
    return `<h3 class="gyh gh-${k}">${ICO(ic)}${label} <small>${items.length} ${items.length===1?"entry":"entries"}</small></h3><div class="gyhead" aria-hidden="true"><span>Role or feature</span><span class="gyyears">${GYV.map(v=>`<span class="vc-${v}">${v===2028?"2028<small>preview</small>":v}</span>`).join("")}</span><span>Replacement or next step</span></div>`+items.map(g=>{
      const missing=g.rep==="–"||g.rep==="None";
      const guidance=g.rep==="–"?"Not documented":g.rep==="None"?"No replacement":g.rep;
      const detail=`${ICO(g.securitySource?"shield":"note")}<div><b>${g.securitySource?"Security context":"Field note"}</b> · ${g.c}<br>${g.x}${g.securitySource?` <a href="${g.securitySource}">Source</a>`:""}</div>`;
      const m=g.migration;
      const recommendations=m?.recommendations?`<h4>Microsoft recommends</h4><ol class="gyoptions">${m.recommendations.map((text,i)=>`<li><span aria-hidden="true">${i+1}</span><div>${text}</div></li>`).join("")}</ol><a href="${m.recommendationSource}">Microsoft’s WSUS deprecation guidance</a>`:"";
      const plan=m?`<div class="gyplan">${recommendations}<h4>Plan your migration</h4><ol>${m.steps.map(step=>`<li>${step}</li>`).join("")}</ol>${m.preview?`<p class="gypreview"><b>In development: disconnected patching</b><br>${m.preview}</p>`:""}<a href="${m.guide}">${m.label}</a></div>`:"";
      return `<details class="gyentry" id="gy-${slug(g.n)}"><summary><span class="gyname"><strong>${g.n}</strong><small>${g.c}${m?` · <span class="gymig">Migration plan</span>`:""}</small></span>${gyTrack(g)}<span class="gyrep${missing?" missing":""}"><span class="gyreplabel">Next step: </span>${guidance}</span></summary>${plan}<div class="gynote">${detail}</div></details>`;
    }).join("");
  }).join("")||`<p class="sub">No matches. Try another release, status or search term.</p>`;
}
renderGY();

/* quiz */
let qi=0,score=0;
function renderQ(){
  if(qi>=QUIZ2.length){const accuracy=score/QUIZ2.length;$("#qz").innerHTML=`<div class="result"><b>${score}/${QUIZ2.length}</b><p class="sub" style="margin:8px auto">${accuracy>=12/14?"Almanac archivist. 🏆":accuracy>=8/14?"Seasoned sysadmin. 💪":"Time for a re-read. 📖"}</p><button class="btn" onclick="qi=0;score=0;renderQ()">Play again</button></div>`;return}
  const [qq,o,a,ex]=QUIZ2[qi];
  $("#qz").innerHTML=`<div class="qbar"><i style="width:${qi/QUIZ2.length*100}%"></i></div><div class="qmeta"><span>Question ${qi+1} of ${QUIZ2.length}</span><span>Score ${score}</span></div><p class="qq">${qq}</p><div class="opts">${o.map((t,i)=>`<button class="opt" data-i="${i}">${t}</button>`).join("")}</div><div class="expl" id="ex">${ex}</div><div class="qnav"><button class="btn" id="qn" style="display:none" onclick="qi++;renderQ()">Next →</button></div>`;
  document.querySelectorAll("#qz .opt").forEach(b=>b.onclick=()=>{
    const i=+b.dataset.i;document.querySelectorAll("#qz .opt").forEach((x,j)=>{x.disabled=true;if(j===a)x.classList.add("right")});
    if(i===a)score++;else b.classList.add("wrong");$("#ex").style.display="block";$("#qn").style.display="inline-block";
  });
}
renderQ();
/* did you know */
const DYK=[...DYK2.map(d=>[...d,0]),...DYKC()];
const landingFacts=DYK.filter(([v])=>v===0||String(v)===defaultRelease);
let dkF="all",dkI=DYK.indexOf(landingFacts[Math.floor(Math.random()*landingFacts.length)]);
const dkList=()=>DYK.filter(([v,,c])=>dkF==="all"||(dkF==="data"?c:String(v)===dkF));
const dkLbl=(v,c)=>(v?`<span class="vtag vc-${v}">${VL(v)}</span>`:`<span class="tag">All releases</span>`)+(c?`<span class="tag">${ICO("chart")}From the data</span>`:"");
function renderDYK(){
  const L=dkList();dkI=(dkI+L.length)%L.length;const [v,t,c]=L[dkI];
  $("#dykhero").className="dykhero"+(v?" vc-"+v:"");
  $("#dykhero").innerHTML=`<div class="bulb">${ICO("bulb")}</div><div class="dm">${dkLbl(v,c)}</div><div class="dt">${t}</div><div class="dc"><button class="btn ghost" onclick="dkI--;renderDYK()">← Previous</button><button class="btn ghost" onclick="dkI++;renderDYK()">Next →</button><button class="btn" onclick="dkShuffle()">${ICO("shuffle")}Shuffle</button><small>Fact ${dkI+1} of ${L.length}</small></div>`;
  $("#dyk").innerHTML=L.map(([v,t,c],i)=>`<div class="${v?"vc-"+v:""}${i===dkI?" on":""}" data-i="${i}"><span>${t}</span><small>${v?VL(v):"All releases"}${c?" · from the data":""}</small></div>`).join("");
}
function dkShuffle(){const n=dkList().length;if(n<2)return;let r;do r=Math.floor(Math.random()*n);while(r===dkI);dkI=r;renderDYK()}
function dkToggle(){const x=$("#did-you-know");x.classList.toggle("all");$("#dyktg").textContent=x.classList.contains("all")?"Hide the list ↑":`Show all ${DYK.length} facts`}
$("#dyktg").textContent=`Show all ${DYK.length} facts`;
if(document.getElementById("quiz"))dkToggle();
$("#dykf").innerHTML=[["all","All"],...VERS.map(v=>[String(v),VL(v)]),["0","General"],["data","From the data"]].map(([k,l])=>`<button class="chip ${k==="all"?"on":""}" data-k="${k}">${l}</button>`).join("");
$("#dykf").addEventListener("click",e=>{if(!e.target.dataset.k)return;dkF=e.target.dataset.k;dkI=0;document.querySelectorAll("#dykf .chip").forEach(c=>c.classList.toggle("on",c.dataset.k===dkF));renderDYK()});
$("#dyk").addEventListener("click",e=>{const c=e.target.closest("[data-i]");if(!c)return;dkI=+c.dataset.i;renderDYK();$("#dykhero").scrollIntoView({behavior:"smooth",block:"center"})});
renderDYK();

/* vNext build log */
(function(){
  if(!document.getElementById("pvlog"))return;
  const pilots=[...document.querySelectorAll("#pvpilots li")];
  while(pilots.length>2)pilots.splice(Math.floor(Math.random()*pilots.length),1)[0].remove();
  const day=d=>new Date(d+"T00:00:00Z"),dd=(a,b)=>Math.round((day(b)-day(a))/864e5);
  const fmt=d=>day(d).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
  const fb=f=>(String(f.build||"").match(/\d{5}/)||[])[0];
  const gaps=PV.slice(1).map((p,i)=>dd(PV[i].d,p.d));
  const nT=PVD.diffs.reduce((n,d)=>n+d.changes.length,0);
  $("#pvstats").innerHTML=[[PV.length,"preview builds"],[Math.round(gaps.reduce((a,b)=>a+b,0)/gaps.length)+" days","average gap between builds"],[PV[0].b+"–"+PV.at(-1).b,"first → latest build"],[PVD.snapshots.length,"data snapshots"],[nT,"tracked data changes"]].map(([b,s])=>`<div><b>${b}</b><span>${s}</span></div>`).join("");
  $("#pvstrip").innerHTML=PV.map(p=>`<a href="#b${p.b}" class="${p.m?"m":""}" title="${p.m?"Milestone build":"Preview build"}"><b>${p.b}</b>${fmt(p.d).replace(/ \d{4}$/,"")}<br>${p.d.slice(0,4)}</a>`).join("");
  const T={added:["add","Added"],changed:["chg","Changed"],removed:["del","Removed"]};
  function snapshotRows(changes){
    const rows=[],features=new Map();
    const labels={name:"name",category:"category",build:"first build",summary:"summary",now:"release details",notes:"caveats"};
    for(const c of changes){
      if(c.kind!=="powershell"&&(c.kind!=="feature"||c.type!=="changed")){rows.push(c);continue}
      let row=features.get(c.id);
      if(!row){row={type:"changed",name:c.name,fields:new Set()};features.set(c.id,row);rows.push(row)}
      row.fields.add(c.kind==="powershell"?"PowerShell commands":c.field==="status"?`status: ${STATUS[c.from]?.[0]||c.from} → ${STATUS[c.to]?.[0]||c.to}`:labels[c.field]||c.field);
    }
    return rows.map(r=>`<li><span class="dl ${T[r.type][0]}">${T[r.type][1]}</span>${r.fields?`<b>${esc(r.name)}</b>: ${esc([...r.fields].join(", "))}`:r.detail}</li>`).join("")||"<li>No differences.</li>";
  }
  $("#pvlog").innerHTML=[...PV].reverse().map(p=>{
    const i=PV.indexOf(p),gap=i?dd(PV[i-1].d,p.d):null;
    const fs=F28.filter(f=>fb(f)===String(p.b));
    const tr=PVD.diffs.filter(d=>String(d.build)===String(p.b));
    return `<article class="pvb2${p.m?" m":""}" id="b${p.b}"><div class="ph"><h3>Build ${p.b}</h3><span class="d">${fmt(p.d)}${gap!=null?` · ${gap} days after ${PV[i-1].b}`:" · first public preview"}</span>${p.m?`<span class="tag" style="color:var(--v2028)">★ Milestone</span>`:""}<span class="tag">Branded ${p.br||"Windows Server 2025"}</span>${p.ai?`<span class="tag" title="Drafted automatically from the announcement with GitHub Models; pending human review">🤖 AI-drafted</span>`:""}${i===PV.length-1?`<span class="vtag vc-2028">Latest</span>`:""}</div>
${p.h.length?`<ul class="hl">${p.h.map(h=>`<li>${h}</li>`).join("")}</ul>`:`<p class="hl" style="color:var(--mut)">No headline changes recorded for this build.</p>`}
${fs.length?`<h4>Features first seen</h4><div class="pvch">${fs.map(f=>`<a class="tag" href="features.html#f-${f.id}" title="${/≤/.test(f.build)?"Present by this build":"First appeared in this build"}">${f.ic||""} ${f.name}${/≤/.test(f.build)?" (≤)":""}</a>`).join("")}</div>`:""}
${tr.map(d=>`<h4>Tracked data changes since snapshot ${d.from_snapshot.replace(".json","")}</h4><ul>${snapshotRows(d.changes)}</ul>`).join("")}
${p.src.length?`<div class="src">Sources: ${p.src.filter(k=>su(k)).map(k=>`<a href="${su(k)}" target="_blank" rel="noopener" title="${su(k)}">${decodeURIComponent(su(k).replace(/[?#].*$/,"").replace(/\/$/,"").split("/").filter(s=>!/^(\d+|ba-p|bc-p|m-p)$/.test(s)).pop()).replace(/[-_]+/g," ").replace(/\.\w+$/,"").slice(0,60)}</a>`).join(" · ")}</div>`:""}</article>`;
  }).join("");
  $("#pvsnap").innerHTML=PVD.snapshots.map(s=>`<a class="tag" href="api/v1/vnext/snapshots/${s.file}" target="_blank">🗄️ ${s.file.replace(".json","")} · ${s.captured.slice(0,10)} · ${s.features} features, ${s.graveyard} graveyard</a>`).join("")+`<span class="tag" style="opacity:.7">Snapshot tracking started at build ${PVD.snapshots[0]?.build||PV.at(-1).b}. Earlier builds are reconstructed from release notes.</span>`;
  const h=location.hash.slice(1);if(h)setTimeout(()=>document.getElementById(h)?.scrollIntoView({block:"start"}),50);
})();

/* sources */
$("#src").innerHTML=Object.values(S).map(u=>`<li><a href="${u}" target="_blank" rel="noopener">${u.replace(/^https:\/\//,"")}</a></li>`).join("");

/* slideshow */
const SL=[],CH=[];
const wrap=(v,h)=>`<div class="slide${v?" vc-"+v:""}">${h}</div>`;
CH.push(["Intro",0,""]);
SL.push(()=>wrap(0,`<svg width="90" height="90" viewBox="0 0 96 96"><path d="M48 22C38 14 22 14 10 18v58c12-4 28-4 38 4 10-8 26-8 38-4V18c-12-4-28-4-38 4z" fill="#111a2e" stroke="#3b9eff" stroke-width="3"/><path d="M48 22v58" stroke="#3b9eff" stroke-width="3"/><rect x="18" y="32" width="11" height="11" rx="2" fill="#4cc9f0"/><rect x="31" y="32" width="11" height="11" rx="2" fill="#3fd68b"/><rect x="18" y="45" width="11" height="11" rx="2" fill="#ffb547"/><rect x="31" y="45" width="11" height="11" rx="2" fill="#a48bff"/><path d="M56 34h22M56 42h22M56 50h16M56 58h20" stroke="#94a3c0" stroke-width="3" stroke-linecap="round"/></svg><h2>The <span class="grad">Server Almanac</span></h2><p class="big">Every Windows Server release since 2019: what's new, why it matters, and how to turn it on.</p><div class="hlg">${VERS.map(v=>`<div class="vc-${v}" style="border-left-color:var(--v${v})"><b style="color:var(--v${v});font-size:26px">${v}</b><br>${R(v).tag}</div>`).join("")}</div>`));
VERS.forEach(v=>{
  const r=R(v);CH.push([String(v),SL.length,v]);
  SL.push(()=>wrap(v,`<div class="hlv">${v}<small>${v===2028?"vNext · preview · build "+r.build:"build "+r.build}</small></div><h2 style="margin-top:6px;font-size:clamp(26px,3.4vw,44px)">${r.tag}</h2><p class="big">${r.blurb}</p><div class="meta"><span class="vtag vc-${v}">GA ${r.ga}</span>${r.ms?`<span class="tag">Mainstream → ${r.ms}</span><span class="tag">Extended → ${r.es}</span>`:`<span class="tag">Preview expires ${r.pv}</span>`}</div><div class="hlg">${r.head.map(h=>`<div>${h}</div>`).join("")}</div>`));
  ALL.filter(f=>f.ver===v).forEach(f=>SL.push(()=>wrap(v,detail(f,true))));
  const d=GY.filter(g=>g.e[v]&&g.e[v].includes("d")),x=GY.filter(g=>g.e[v]&&g.e[v].includes("r"));
  SL.push(()=>wrap(v,`<div class="ic">🌅🪦</div><h2>Sunset &amp; Graveyard · ${v}</h2><p class="big">${d.length} feature${d.length===1?"":"s"} started sunsetting, ${x.length} ${x.length===1?"was":"were"} laid to rest.</p><div class="gcol"><div><h4 style="color:var(--warn)">${SUN(26)} Sunsetting</h4><ul>${d.map(g=>`<li>${g.n}<small>→ ${g.rep}</small></li>`).join("")||"<li>None</li>"}</ul></div><div><h4 style="color:var(--bad)">${RIP(26)} R.I.P.</h4><ul>${x.map(g=>`<li>${g.n}<small>→ ${g.rep}</small></li>`).join("")||"<li>None</li>"}</ul></div></div>`));
});
CH.push(["Did you know?",SL.length,""]);
SL.push(()=>{const [v,t,c]=DYK[Math.floor(Math.random()*DYK.length)];return wrap(v,`<div class="ic">💡</div><h2>Did you know?</h2><p class="big">${t}</p><div class="meta">${dkLbl(v,c)}</div><div class="cta" style="display:flex;gap:12px;margin-top:20px"><button class="btn" onclick="renderS()">🔀 Another one</button><button class="btn ghost" onclick="location.href='index.html#did-you-know'">💡 All ${DYK.length} facts</button></div>`)});
CH.push(["End",SL.length,""]);
SL.push(()=>wrap(0,`<div class="ic">🎓</div><h2>That's the Almanac</h2><p class="big">Four releases, ${ALL.length} features, ${nR} removals and ${nD} sunsets. Test yourself with the quiz, or browse the full Graveyard.</p><div class="cta" style="display:flex;gap:12px;margin-top:20px"><button class="btn" onclick="location.href='trivia.html'">🧠 Take the quiz</button><button class="btn ghost" onclick="location.href='graveyard.html'">🌅🪦 Open the Graveyard</button></div>`));
$("#chap").innerHTML=CH.map(([l,i,v])=>`<button class="${v?"vc-"+v:""}" data-s="${i}">${l}</button>`).join("");
$("#chap").addEventListener("click",e=>{if(e.target.dataset.s){si=+e.target.dataset.s;renderS()}});
let si=0;
function renderS(){
  $("#stage").innerHTML=SL[si]();$("#sln").textContent=`${si+1} / ${SL.length}`;$("#slp").style.width=`${(si+1)/SL.length*100}%`;$("#stage").scrollTop=0;
  const c=[...CH].reverse().find(c=>c[1]<=si);document.querySelectorAll("#chap button").forEach(b=>b.classList.toggle("on",+b.dataset.s===c[1]));
  $("#slt").textContent="The Server Almanac"+(c[2]?" · Windows Server "+c[2]:"");
}
function openShow(i){si=i;$("#show").classList.add("open");document.body.style.overflow="hidden";renderS()}
function closeShow(){$("#show").classList.remove("open");document.body.style.overflow="";if(document.fullscreenElement)document.exitFullscreen()}
function go(d){si=Math.max(0,Math.min(SL.length-1,si+d));renderS()}
function toggleFS(){document.fullscreenElement?document.exitFullscreen():$("#show").requestFullscreen?.()}
document.addEventListener("keydown",e=>{
  if(document.querySelector("#kb-detail[open]"))return;
  if($("#show").classList.contains("open")){
    if(["ArrowRight"," ","PageDown"].includes(e.key)){e.preventDefault();go(1)}
    else if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();go(-1)}
    else if(e.key==="Escape")closeShow();
    else if(e.key.toLowerCase()==="f")toggleFS();
  }else if(e.key==="Escape")closeModal();
  else if(e.key==="ArrowLeft"||e.key==="ArrowRight"){
    if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||
      e.target.isContentEditable||e.target.closest?.("input,textarea,select,[role=slider],[role=tablist]")||
      document.querySelector(".modal.open,.smodal.open"))return;
    const here=document.querySelector('.pnav a[aria-current="page"]');
    const dest=e.key==="ArrowLeft"?(here&&(here.previousElementSibling||document.querySelector("nav .logo"))):(here?here.nextElementSibling:document.querySelector("#explore")&&document.querySelector(".pnav a"));
    if(dest){e.preventDefault();dest.click()}
  }
});
let tx=0;$("#show").addEventListener("touchstart",e=>tx=e.touches[0].clientX);$("#show").addEventListener("touchend",e=>{const d=e.changedTouches[0].clientX-tx;if(Math.abs(d)>50)go(d<0?1:-1)});
/* support page */
const kbIndex=KB.items.flatMap(issue=>issue.releases.map(release=>({issue,release,entry:kbSearchEntry(issue,release,KB.fixes)})));
const updateIndex=KB_UPDATES.map(update=>({update,entry:updateSearchEntry(update)}));
const updateById=new Map(KB_UPDATES.map(u=>[u.id,u]));
(function(){
  const query=document.getElementById("kb-query");if(!query)return;
  const dialog=$("#kb-detail");
  const params=new URLSearchParams(location.search);
  const versions=[...new Set(kbIndex.map(r=>String(r.release.version)))].sort().reverse();
  const dateOf=i=>i.firstSeenOn||i.earliestKbOn||"";
  const years=[...new Set([...KB.items.map(dateOf),...KB_UPDATES.map(u=>u.date)].filter(Boolean).map(d=>d.slice(0,4)))].sort().reverse();
  const groups={release:["Release",["All",...versions],"kb-releases"],status:["Status",["All","Unfixed","Fixed","Not affected","Historical listing","Preview listing","Guide"],"kb-status"],kind:["Cause",["All","Update regression","Other cause"],"kb-kind"],source:["Source",["All","Release Health","Support KB","Insider notes","Learn guide"],"kb-source"],type:["Type",["All",...new Set(KB_UPDATES.map(u=>u.type))],"kb-type"],year:["Year",["All",...years],"kb-year"]};
  let view=updateById.has(location.hash.slice(1))||params.get("view")==="updates"?"updates":"issues";
  const selected=Object.fromEntries(Object.entries(groups).map(([key,[,options]])=>[key,options.includes(params.get(key))?params.get(key):"All"]));
  const status=i=>({"Confirmed":"Unfixed","Resolved":"Fixed","Troubleshooting guide":"Guide"}[i.status]||i.status);
  const kind=(i,r)=>i.cause?"Other cause":i.regression||r.origin?"Update regression":null;
  const primarySource=i=>i.source.startsWith("https://techcommunity.microsoft.com/")?"Insider notes":i.source.startsWith("https://support.microsoft.com/")?"Support KB":i.status==="Troubleshooting guide"?"Learn guide":"Release Health";
  const icons={Release:"📦",Status:"🚦",Cause:"🔎",Source:"🔗","Release Health":"📡","Support KB":"🧾","Learn guide":"📖","Insider notes":"🧪","Preview listing":"🧪","Historical listing":"🗃️",All:"▦",Unfixed:"⚠️",Fixed:"✓","Not affected":"🛡️",Guide:"📖","Update regression":"↩","Other cause":"◇"};
  const icon=label=>icons[label]?`<span aria-hidden="true">${icons[label]}</span> `:"";
  const badge=(label,tone="")=>`<span class="kb-badge ${tone}">${icon(label)}${esc(label)}</span>`;
  query.value=params.get("q")||"";
  const sourceLink=(url,label)=>`<a href="${esc(url)}" target="_blank" rel="noopener" title="Opens in a new tab">${label}</a>`;
  const updateHref=id=>`kb.html?view=updates#${encodeURIComponent(id)}`;
  const link=(k,label=esc(k))=>updateById.has(k)?`<a href="${updateHref(k)}">${label}</a>`:sourceLink(`https://support.microsoft.com/help/${k.slice(2)}`,label);
  const field=(label,value)=>`<dt>${label}</dt><dd>${value}</dd>`;
  const fixLine=k=>{
    const {build,date,type}=KB.fixes[k],timing={OOB:"Out-of-band",B:"Monthly security"}[type];
    const details=[date&&fmtD(date),timing].filter(Boolean).join(" · ");
    return `${link(k)}${build?` · <code>${esc(build)}</code>`:""}${details?` <small>${details}</small>`:""}`;
  };
  const batchSize=10,more=document.getElementById("kb-more");
  let limit=batchSize;
  function page(items,noun){
    const target=items.findIndex(i=>"#"+i.id===location.hash);
    if(target>=limit)limit=batchSize*Math.ceil((target+1)/batchSize);
    const visible=items.slice(0,limit),remaining=items.length-visible.length;
    more.hidden=!remaining;
    more.textContent=`Show ${Math.min(remaining,batchSize)} more`;
    $("#kb-count").textContent=`${remaining?"Showing "+visible.length+" of ":""}${items.length} ${noun}${items.length===1?"":noun==="match"?"es":"s"}`;
    return visible;
  }
  const issuesById=new Map(KB.items.map(i=>[i.id,i]));
  function updateRow(u){
    const preview=u.id.startsWith("preview-"),title=preview?`Insider build ${u.build}`:u.id;
    const labels={reported:"Reported in this update",introduced:"Introduced by this update",fixed:"Fixed by this update",partial:"Partially fixed",guidance:"Guidance","not affected":"Server not affected","upgrade offer":"Upgrade offer"};
    const related=new Map();
    for(const {id,relation} of u.issues){
      if(!related.has(id))related.set(id,[]);
      related.get(id).push(labels[relation]||relation);
    }
    const relations=[...related].map(([id,roles])=>`<li><strong>${esc(roles.join(" / "))}</strong> · <a href="kb.html?release=${u.version}#${encodeURIComponent(id)}">${esc(issuesById.get(id).title)}</a></li>`).join("");
    const metadata=[u.date&&fmtD(u.date),u.build&&!preview&&`Build ${u.build}`].filter(Boolean).join(" · ");
    return `<button type="button" class="kb-hit" id="${u.id}" aria-haspopup="dialog"><span class="vtag vc-${u.version}">${u.version}</span><span class="kb-item"><b>${esc(title)}</b><small>${esc(metadata)}</small></span>${badge(updateTypeLabel(u.type))}<span aria-hidden="true">›</span></button><template>
      <p><strong>Server ${u.version}</strong> · ${esc([...new Set([updateTypeLabel(u.type),...u.channels])].join(" · "))}</p>
      <dl>${u.date?field("Released",`<time datetime="${u.date}">${fmtD(u.date)}</time>`):""}${u.build?field("OS build",esc(String(u.build))):""}</dl>
      <div class="kb-labels">${sourceLink(u.source,preview?"Insider announcement ↗":"Microsoft Support ↗")}${u.catalogUrl?sourceLink(u.catalogUrl,"Microsoft Update Catalog ↗"):""}</div>
      <h3>Related known issues</h3>${relations?`<ul>${relations}</ul>`:"<p>No linked issues in this collection. This does not mean the update had no known issues.</p>"}</template>`;
  }
  function render(){
    const words=searchWords(query.value);
    const accepts=(key,v)=>selected[key]==="All"||selected[key]===v;
    const updates=view==="updates";
    $("#kb-query-label").textContent=updates?"Find an update or Insider build":"What are you seeing?";
    query.placeholder=updates?"e.g. KB5044284, 20348.5870 or October 2026":"e.g. RDP, 0x80004005 or KB5126655";
    $("#kb-year-label").textContent=`${updates?"Update year":"Issue year"}: ${selected.year}`;
    for(const b of $("#kb-views").querySelectorAll("button")){
      const on=b.dataset.view===view;b.classList.toggle("on",on);b.setAttribute("aria-pressed",String(on));
    }
    for(const [key,[label,options,id]] of Object.entries(groups)){
      const group=$("#"+id);group.hidden=updates?["status","kind","source"].includes(key):key==="type";
      if(!group.hidden)group.innerHTML=`<strong>${label}</strong>`+options.map(v=>`<button data-filter="${key}" data-v="${esc(v)}" class="chip ${key==="release"&&v!=="All"?"kb-os vc-"+v:""} ${v===selected[key]?"on":""}" aria-pressed="${v===selected[key]}">${esc(key==="type"?updateTypeLabel(v):v)}</button>`).join("");
    }
    const exact=query.value.trim().toLowerCase(),shortcut=$("#kb-update-shortcut");
    const found=!updates&&exact&&KB_UPDATES.find(u=>(u.id.toLowerCase()===exact||String(u.build)===exact)&&accepts("release",String(u.version)));
    shortcut.hidden=!found;
    if(found)shortcut.innerHTML=`Update catalog: <a href="${updateHref(found.id)}">${esc(found.id)} · Server ${found.version}</a>`;
    if(updates){
      const pool=updateIndex.filter(({update:u})=>accepts("release",String(u.version))&&accepts("year",u.date?.slice(0,4))&&accepts("type",u.type));
      const ranked=pool.map(r=>({...r,score:words.length?searchScore(r.entry,words):1})).filter(r=>r.score).sort((a,b)=>b.score-a.score||(b.update.date||"").localeCompare(a.update.date||"")||a.update.id.localeCompare(b.update.id));
      $("#kb-results").innerHTML=page(ranked.map(r=>r.update),"update").map(updateRow).join("")||"<p>No updates match these filters.</p>";
      return;
    }
    const candidates=kbIndex.filter(r=>accepts("release",String(r.release.version))&&accepts("year",dateOf(r.issue).slice(0,4))&&accepts("status",status(r.issue))&&accepts("kind",kind(r.issue,r.release))&&(accepts("source",primarySource(r.issue))||(selected.source==="Support KB"&&r.release.reportedIn)));
    const matches=words.length?candidates.map(r=>({...r,...kbMatch(r.entry,words)})).filter(r=>r.score).sort((a,b)=>b.score-a.score):candidates;
    const issues=[...new Set(matches.map(r=>r.issue))];
    if(!words.length)issues.sort((a,b)=>dateOf(b).localeCompare(dateOf(a))||a.title.localeCompare(b.title));
    $("#kb-results").innerHTML=page(issues,"match").map(i=>{
      const rows=matches.filter(r=>r.issue===i).map(r=>r.release);
      const state=status(i),tone=state==="Fixed"?"fixed":state==="Unfixed"?"unfixed":"info";
      const cause=kind(i,rows[0])==="Update regression"?"Update regression":i.cause;
      const causeBadge=cause?badge(cause,`kb-cause ${cause==="Update regression"?"regression":"other"}`):"";
      const dates=`${i.firstSeenOn?"First seen":i.earliestKbOn?"Earliest KB":"First seen"}: ${dateOf(i)?`<time datetime="${dateOf(i)}">${fmtD(dateOf(i))}</time>`:"Not documented"}`;
      const releaseTags=[...new Set(rows.map(r=>r.version))].map(v=>`<span class="vtag vc-${v}">${v}${v===2028?" Preview":""}</span>`).join("");
      const trail=rows.map(r=>{
        const start=r.build||i.firstSeen;
        const fields=[
          start||r.origin?field("First seen",[r.origin&&link(r.origin),start&&esc(start)].filter(Boolean).join(" · ")):!["Guide","Not affected"].includes(state)?field("First seen","Build not listed"):"",
          r.partialFix?field("Partial fix",`${fixLine(r.partialFix)}${r.partialScope?" · "+esc(r.partialScope):""}`):"",
          r.fix?field(r.hotpatch?"Standard fix":"Fixed in",fixLine(r.fix)):(r.resolution||i.resolution)?field("Resolution",esc(r.resolution||i.resolution)):state==="Unfixed"?field("Fix","No fixing build listed"):"",
          r.hotpatch?field("Hotpatch fix",fixLine(r.hotpatch)):"",
          r.guidance?field("Guidance",link(r.guidance)):"",
          r.source?field("Source",sourceLink(r.source,`Server ${r.version} Release Health`)):""
        ].join("");
        return `<div class="kb-release vc-${r.version}"><b class="vtag">Server ${r.version}${r.version===2028?" Preview":""}</b>${r.role?` · ${esc(r.role)}`:""}${fields?`<dl>${fields}</dl>`:""}</div>`;
      }).join("");
      const primary=primarySource(i),reported=[...new Set(rows.map(r=>r.reportedIn).filter(Boolean))];
      const listings=[...reported,...(i.listedIn||[]).map(b=>`preview-${b}`)].filter(id=>updateById.has(id));
      const articleKb=primary==="Support KB"&&i.source.match(/(?:kb|\/help\/)(\d{6,8})\b/i)?.[1];
      const revision=articleKb&&KB.articleRevisions["KB"+articleKb];
      const enrichment=i.searchAliases?.length?`<small class="kb-enriched" title="Reviewed symptom phrases added for search">✦ Search enriched</small>`:"";
      const reason=matches.find(r=>r.issue===i).reason;
      return `<button type="button" class="kb-hit ${tone}" id="${i.id}" aria-haspopup="dialog">${badge(state,tone)}<span class="kb-item"><b>${esc(i.title)}</b><small>${dates} ${releaseTags}</small></span>${causeBadge}<span aria-hidden="true">›</span></button><template>
        <div class="kb-labels">${badge(state,tone)}${causeBadge}</div>
        <div class="kb-labels">${dates}${i.updatedOn?` · Issue updated: <time datetime="${i.updatedOn}">${fmtD(i.updatedOn)}</time>`:""}</div>
        ${primary==="Support KB"?`<small>${revision?`KB${articleKb} published ${fmtD(revision.published)} · Article updated ${fmtD(revision.updated)}`:"KB revision date not documented"}</small>`:""}
        <p class="kb-symptom"><b>Symptom</b> ${esc(i.symptoms)}</p><p class="kb-action"><b>Next step</b> ${esc(i.action)}</p>
        ${trail}${listings.length?`<div class="kb-labels"><b>Listed in</b>${listings.map(k=>link(k,esc(k.replace(/^preview-/,"Build ")))).join(" ")}</div>`:""}<div class="kb-labels"><b>Sources</b>${sourceLink(i.source,badge(primary,primary==="Support KB"?"support-source":""))}${primary!=="Support KB"?reported.map(k=>sourceLink(`https://support.microsoft.com/help/${k.slice(2)}`,badge("Support KB · "+k,"support-source"))).join(""):""}${enrichment}</div>${reason?`<small>${esc(reason)}</small>`:""}</template>`;
    }).join("")||"<p>No match in this collection. Try a shorter symptom or another release. This does not rule out a known issue.</p>";
  }
  function change(){
    limit=batchSize;
    const url=new URL(location.href);url.hash="";
    for(const [k,v] of [["view",view==="updates"?view:""],["q",query.value.trim()],...Object.entries(selected)]){if(v&&(k==="q"||v!=="All"))url.searchParams.set(k,v);else url.searchParams.delete(k)}
    history.replaceState(null,"",url);render();
  }
  query.addEventListener("input",change);
  $("#kb-views").addEventListener("click",e=>{
    const b=e.target.closest("[data-view]");if(!b||b.dataset.view===view)return;
    view=b.dataset.view;for(const key of ["type","status","kind","source"])selected[key]="All";change();
  });
  more.addEventListener("click",()=>{
    const firstNew=limit;limit+=batchSize;render();
    document.querySelectorAll("#kb-results .kb-hit")[firstNew]?.focus();
  });
  function showItem(button){
    $("#kb-detail-title").textContent=button.querySelector("b").textContent;
    $("#kb-detail-body").replaceChildren(button.nextElementSibling.content.cloneNode(true));
    if(!dialog.open){button.focus({preventScroll:true});dialog.showModal()}
    dialog.scrollTop=0;
  }
  $("#kb-results").addEventListener("click",e=>{
    const button=e.target.closest(".kb-hit");if(!button)return;
    history.replaceState(null,"","#"+button.id);showItem(button);
  });
  dialog.querySelector("button").addEventListener("click",()=>dialog.close());
  dialog.addEventListener("click",e=>{
    if(e.target!==dialog)return;
    const r=dialog.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close();
  });
  dialog.addEventListener("close",()=>{
    if(document.getElementById(location.hash.slice(1))?.matches(".kb-hit"))history.replaceState(null,"",location.pathname+location.search);
  });
  function syncItem(){
    const id=location.hash.slice(1);
    if(updateById.has(id)&&view!=="updates"){view="updates";render()}
    else if(issuesById.has(id)&&view!=="issues"){view="issues";render()}
    if(location.hash&&!document.getElementById(location.hash.slice(1)))render();
    const button=document.getElementById(location.hash.slice(1));
    if(button?.matches(".kb-hit"))showItem(button);else if(dialog.open)dialog.close();
  }
  $("#kb-controls").addEventListener("click",e=>{const button=e.target.closest("button[data-filter]");if(!button)return;const {filter,v}=button.dataset;selected[filter]=v;change();$("#"+groups[filter][2]+" .on").focus()});
  render();
  addEventListener("hashchange",syncItem);syncItem();
})();
(function(){
  if(!document.getElementById("supcards"))return;
  const t=TODAY(),releases=[...LC].sort((a,b)=>b.v-a.v),r28=R(2028),toggle=$("#all-support");
  const current=l=>["mainstream","extended","esu","esu-azure"].includes(supState(l,t).k);
  function renderReleases(showAll=false){
  toggle.setAttribute("aria-expanded",String(showAll));
  toggle.textContent=showAll?"Show fewer releases":"Show all releases";
  const L=showAll?releases:releases.filter(current);
  const nx=lcEvents().find(e=>L.includes(e.l)&&e.date>=t&&e.kind!=="ga");
  $("#supban").innerHTML=(LS&&L.includes(LS)?`<div class="${vcl(LS)}"><small>Latest supported release</small><b>${LS.name}</b><p>${spill(supState(LS))} until ${fmtD(LS.mainstream_end)} · security updates until ${fmtD(LS.extended_end)}</p></div>`:"")+
    (nx?`<div class="${vcl(nx.l)}"><small>Next end of support</small><div class="cd">${dDays(nx.date)} <span>day${dDays(nx.date)===1?"":"s"}</span></div><p><b style="font-size:15px;display:inline;color:var(--tx)">${nx.t}</b> on ${fmtD(nx.date)}</p></div>`:"");
  $("#supcards").innerHTML=L.map(l=>{
    const s=supState(l,t),r=R(l.v);
    let bar="",dl="",lu="",src="";
    const row=(k,d,past=1)=>d?`<dt>${k}</dt><dd class="${past&&d<t?"past":""}">${fmtD(d)}</dd>`:"";
    if(l.published){
      const end=l.esu_azure_end||l.esu_end||l.extended_end,span=new Date(end)-new Date(l.ga),pc=d=>(new Date(d)-new Date(l.ga))/span*100;
      bar=`<div class="sprog" title="Mainstream, extended${l.esu_end?" and ESU":""}"><i class="ms" style="width:${pc(l.mainstream_end)}%"></i><i class="es" style="width:${pc(l.extended_end)-pc(l.mainstream_end)}%"></i>${end>l.extended_end?`<i class="esu" style="width:${100-pc(l.extended_end)}%"></i>`:""}${t>=l.ga&&t<=end?`<span class="now" style="left:${pc(t)}%"></span>`:""}</div>`;
      dl=row("Released",l.ga,0)+row("Mainstream ends",l.mainstream_end)+row("Extended ends",l.extended_end)+(l.esu_end?row(`ESU ends (${l.esu_years} yr${l.esu_years>1?"s":""})`,l.esu_end):"")+row("ESU on Azure ends",l.esu_azure_end);
      if(l.latest_build)lu=`<div class="lu">Latest update: ${l.latest_update_url?`<a href="${l.latest_update_url}" target="_blank" rel="noopener">${l.latest_update}</a>`:l.latest_update} · ${l.latest_update_date} · build <code>${l.latest_build}</code></div>`;
      src=`<a href="${l.source}" target="_blank" rel="noopener">Microsoft Lifecycle ↗</a>${l.release_info?`<a href="${l.release_info}" target="_blank" rel="noopener">Release info ↗</a>`:""}`;
    }else{
      const p0=PV[0].d,end=r28.pv,pc=d=>(new Date(d)-new Date(p0))/(new Date(end)-new Date(p0))*100;
      bar=`<div class="sprog"><i class="esu" style="width:100%;background:repeating-linear-gradient(45deg,#a48bff66 0 4px,transparent 4px 8px)"></i>${t<=end?`<span class="now" style="left:${pc(t)}%"></span>`:""}</div>`;
      dl=`<dt>First preview</dt><dd>${fmtD(p0)}</dd><dt>Latest build</dt><dd>${PV.at(-1).b} · ${fmtD(PV.at(-1).d)}</dd><dt>Preview expires</dt><dd>${fmtD(end)}</dd><dt>Release</dt><dd>Not announced</dd>`;
      lu=`<div class="lu">Lifecycle dates appear here automatically when Microsoft publishes them.</div>`;
      src=`<a href="vnext.html">vNext build log →</a>`;
    }
    const until=s.k==="eos"?`Ended ${fmtD(s.until)} <small>(${rel2(dDays(s.until))})</small>`:s.k==="preview"?`Preview, not supported in production`:`${s.label} until ${fmtD(s.until)} <small>(${rel2(dDays(s.until))})</small>`;
    return `<div class="supc ${vcl(l)} k-${s.k}" id="${lcId(l)}"><div class="sh"><h3>${l.v===2028?`2028 <i class="pvb">vNext · preview</i>`:LCN(l)}</h3>${spill(s)}</div><div class="until">${until}</div>${bar}<dl>${dl}</dl>${lu}<div class="srcs">${src}</div></div>`;
  }).join("");
  const y0=Math.min(2034,...L.filter(l=>l.ga).map(l=>Number(l.ga.slice(0,4)))),y1=2036,P=d=>((new Date(d)-new Date(y0+"-01-01"))/(new Date(y1+"-01-01")-new Date(y0+"-01-01"))*100).toFixed(2)+"%",W=(a,b)=>`left:${P(a)};width:calc(${P(b)} - ${P(a)})`;
  let g=[...L].reverse().map(l=>{
    let b;
    if(l.published){
      b=`<div class="gbar ms" style="${W(l.ga,l.mainstream_end)}">Mainstream</div><div class="gbar es" style="${W(l.mainstream_end,l.extended_end)}">Extended</div>`+
        (l.esu_end?`<div class="gbar esu" style="${W(l.extended_end,l.esu_end)}">ESU</div>`:"")+(l.esu_azure_end&&l.esu_azure_end>(l.esu_end||"")?`<div class="gbar esu az" style="${W(l.esu_end||l.extended_end,l.esu_azure_end)}"></div>`:"");
    }else b=`<div class="gbar pv" style="${W(PV[0].d,r28.pv)}">Preview</div>`;
    return `<div class="grow ${vcl(l)}"><b>${l.v===2028?`2028<small style="display:block;font-weight:500;font-size:11px;color:var(--mut)">vNext · preview</small>`:LCN(l)}</b><div class="gtrack">${b}<div class="gnow" style="left:${P(t)}"></div></div></div>`;
  }).join("");
  g+=`<div class="gaxis">${Array.from({length:(y1-y0)/2+1},(_,i)=>y0+i*2).map(y=>`<span style="left:${P(y+"-01-01")}">${y}</span>`).join("")}</div>`;
  $("#supgantt").innerHTML=g;
  $("#bex").innerHTML=[...L.filter(l=>l.latest_build).map(l=>l.latest_build),...(L.some(l=>l.v===2019)?["17763.1"]:[]),...(showAll?["9600.21620",PV.at(-1).b]:[])].map(b=>`<button data-b="${b}">${b}</button>`).join("");
  const tabs=[...document.querySelectorAll("#patch-history [data-os]")];
  tabs.forEach(b=>{b.hidden=!L.some(l=>l.v===Number(b.textContent))});
  $("#patch-history").hidden=!tabs.some(b=>!b.hidden);
  if(tabs.some(b=>b.hidden&&b.getAttribute("aria-pressed")==="true"))tabs.filter(b=>!b.hidden).at(-1)?.click();
  }
  function revealLinkedRelease(){
    if(toggle.getAttribute("aria-expanded")==="false"&&releases.some(l=>!current(l)&&location.hash==="#"+lcId(l)))renderReleases(true);
  }
  toggle.addEventListener("click",()=>renderReleases(toggle.getAttribute("aria-expanded")==="false"));
  renderReleases();revealLinkedRelease();addEventListener("hashchange",revealLinkedRelease);
  const chk=()=>{
    const q=$("#bq").value.trim();if(!q){$("#bres").innerHTML="";return}
    const m=buildToRelease(q);if(!m){$("#bres").innerHTML=`<span class="bad">That isn't a Windows Server build the Almanac knows.</span>`;return}
    const l=lcOf(m.v),s=supState(l);let up="";
    if(m.preview){const k=PV.find(p=>+p.b===m.build);up=`Windows Server vNext preview${k?` build ${m.build} from ${fmtD(k.d)}`:""}. Preview builds aren't supported in production and expire on ${fmtD(r28.pv)}.`}
    else if(l.latest_build){const lu=+l.latest_build.split(".")[1];up=m.ubr==null?`Add the revision after the dot (the UBR) to check your patch level.`:m.ubr>=lu?`<span class="ok">${ICO("check")} Up to date with ${l.latest_update} (${l.latest_build}).</span>`:`<span class="warn">⚠️ Behind: the latest update is ${l.latest_update} (${l.latest_build}), from ${l.latest_update_date}.</span>`}
    $("#bres").innerHTML=`<b>${l.name}</b> ${spill(s)}<br>${s.k==="eos"?`<span class="bad">Out of support since ${fmtD(s.until)}.</span> `:s.k==="preview"?"":`Supported until ${fmtD(s.until)}. `}${up}`;
  };
  $("#bq").addEventListener("input",chk);
  $("#bex").addEventListener("click",e=>{const b=e.target.dataset.b;if(b){$("#bq").value=b;chk()}});
  $("#supps").innerHTML=codeBlock({t:"What am I running, and is it supported?",c:`$cv = Get-ItemProperty 'HKLM:\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion'\n"$($cv.ProductName) build $($cv.CurrentBuild).$($cv.UBR)"\n\n# Support status and latest update from the Almanac API\n$s = Invoke-RestMethod ${BASE}api/v1/support.json\n$s.items | Where-Object { $_.latest_update.build -like "$($cv.CurrentBuild).*" } |\n  Select-Object name, state_label, state_until, @{ n = 'latest'; e = { $_.latest_update.build } }`,v:1});
  $("#suplog").innerHTML=LCLOG.length?[...LCLOG].reverse().flatMap(x=>x.changes.map(c=>`<li><time>${x.date}</time>${esc(c.detail)}</li>`)).join(""):`<li>No changes recorded yet. The weekly pipeline adds them here.</li>`;
})();

/* timeline page */
const TLE=timelineEvents();let tlK=new Set(Object.keys(TLK)),tlNew=1;
function tlFlip(){tlNew^=1;renderTL()}
function renderTL(){
  if(!document.getElementById("tl"))return;
  const t=TODAY(),ty=t.slice(0,4);
  $("#tlf").innerHTML=Object.entries(TLK).map(([k,[i,n]])=>`<button class="chip ${tlK.has(k)?"on":""}" aria-pressed="${tlK.has(k)}" data-k="${k}">${i} ${n}</button>`).join("");
  $("#tlo").textContent=tlNew?"↓ Newest first":"↑ Oldest first";
  let ev=TLE.filter(e=>tlK.has(e.kind));if(tlNew)ev=[...ev].reverse();
  $("#tlcount").textContent=`Showing ${ev.length} of ${TLE.length} events`;
  const groups=[];for(const e of ev){const y=e.date==="TBA"?"TBA":e.date.slice(0,4);if(!groups.length||groups.at(-1)[0]!==y)groups.push([y,[]]);groups.at(-1)[1].push(e)}
  let now=0;
  $("#tl").innerHTML=groups.map(([y,es])=>`<div class="tly${y===ty?" cur":""}"><h3>${y==="TBA"?"TBA":y}</h3><div>${es.map(e=>{
    const up=e.date==="TBA"||e.date>t;let pre="";
    if(!now&&(tlNew?!up:up)){now=1;pre=`<div class="tlnow">Today · ${fmtD(t)}</div>`}
    const l=lcOf(e.v)||LC.find(x=>x.v===e.v),ico=e.kind==="graveyard"?(e.sub==="removed"?RIP(13):SUN(13)):TLK[e.kind][0];
    return pre+`<a class="tle k-${e.kind}${up?" up":""} ${l?vcl(l):"vc-"+e.v}" href="${e.url}"><span class="td">${e.date==="TBA"?"Date not announced":fmtD(e.date)}${up&&e.date!=="TBA"?` · ${rel2(dDays(e.date))}`:""}<span class="tag">${ico} ${TLK[e.kind][1]}</span></span><b>${e.title}</b>${e.html?`<p>${e.html.replace(/<a\b[^>]*>|<\/a>/g,"")}</p>`:""}</a>`;
  }).join("")}</div></div>`).join("")+(now?"":`<div class="tly"><h3></h3><div><div class="tlnow">Today · ${fmtD(t)}</div></div></div>`);
}
$("#tlf").addEventListener("click",e=>{const b=e.target.closest("[data-k]");if(!b)return;const k=b.dataset.k;if(tlK.has(k)){if(tlK.size>1)tlK.delete(k)}else tlK.add(k);renderTL()});
renderTL();

/* home tiles */
$("#tiles").innerHTML=[["features.html","features","Features",`${ALL.length} features across ${VERS.length} releases, each with before and after, caveats and PowerShell`],["vnext.html","vnext","vNext log",`${PV.length} Windows Server 2028 preview builds, with what changed in each`],["timeline.html","timeline","Timeline",`${TLE.length} releases, support milestones, builds and removals in date order`],["support.html","support","Support",`${LS?LS.name+" is the latest supported release. ":""}End-of-support dates and latest updates for ${LC.filter(l=>l.published).length} releases`],["kb.html","kb","Known Issues &amp; Fixes","Find a reported symptom, affected build or fixing update"],["active-directory.html","ad","Active Directory","Schema versions, domain and forest functional levels, and what they enable"],["graveyard.html","graveyard","Sunset &amp; Graveyard",`${GY.length} roles and features that were deprecated or removed, 2016 → 2028`],["lineage.html","lineage","Lineage",`${LIN.length} capabilities traced release by release`],["trivia.html","trivia","Trivia",`${QUIZ2.length} questions across every release, plus the Graveyard`]]
 .map(([h,i,t,d])=>`<a class="ch-${i}" href="${h}"><span class="ti">${ICO(i)}</span><b>${t}</b><small>${d}</small><span class="go">Open ${ICO("arrow")}</span></a>`).join("");

/* home: at a glance */
if(document.getElementById("glance")){
  const T0=TODAY(),nx=lcEvents().filter(e=>e.date>=T0&&e.kind!=="ga").sort((a,b)=>a.date<b.date?-1:1)[0],pv=PV[PV.length-1];
  $("#glance").innerHTML=`<h2 class="gl-h">At a glance</h2>`+
    (LS?`<a class="gl vc-${LS.v}" href="support.html"><small>${ICO("check")}Latest supported</small><b>${LS.name}</b><span>Mainstream until ${fmtD(LS.mainstream_end)}</span></a>`:"")+
    (nx?`<a class="gl vc-${nx.l.v}" href="support.html#lifecycle-chart"><small>${ICO("clock")}Next end of support</small><b>${dDays(nx.date)} <em>day${dDays(nx.date)===1?"":"s"}</em></b><span>${nx.t} · ${fmtD(nx.date)}</span></a>`:"")+
    (pv?`<a class="gl vc-2028" href="vnext.html#b${pv.b}"><small>${ICO("vnext")}Latest preview</small><b>Build ${pv.b}</b><span>${pv.br||"vNext"} · ${fmtD(pv.d)}</span></a>`:"");
}

/* api & feeds */
const API=BASE+"api/v1/";
$("#feeds").innerHTML=[["rss","RSS 2.0","feed.xml","Releases, features, sunsets and burials"],["rss","JSON Feed 1.1","feed.json","The same items, as JSON"],["api","Full dataset","api/v1/almanac.json","Everything in one file"],["api","API index","api/v1/index.json","Discover every endpoint"]]
 .map(([i,t,p,d])=>`<a href="${p}" target="_blank"><span class="fi">${ICO(i)}</span><span><b>${t}</b><small>${d}</small></span></a>`).join("");
const EPS=[["index.json","List of endpoints, schema version and generation time"],["almanac.json","Everything: releases, features, graveyard, lineage and trivia"],["releases.json","All releases with GA date, build and support dates"],["releases/{version}.json",`One release with its features and graveyard events (${VERS.join(", ")}, 2016)`],["features.json",`All ${ALL.length} features, each with <code>version</code>, <code>category</code> and <code>status</code>`],["features/{id}.json",`One feature, e.g. <a href="api/v1/features/${ALL[0].id}.json" target="_blank">${ALL[0].id}</a>`],["graveyard.json",`${GY.length} deprecated and removed roles and features, each with its timeline`],["graveyard/events.json","Flat list: one row per (feature, version, event)"],["lineage.json","Capability evolution across releases"],["support.json",`Support status, lifecycle dates and latest cumulative update for ${LC.length} releases, plus every lifecycle change seen`],["timeline.json",`${TLE.length} dated events: releases, support milestones, preview builds, features and Graveyard`],["trivia.json","Quiz questions and fun facts"],["vnext.json",`2028 vNext preview builds (${PV.length}), with highlights, features first seen and tracked data changes`],["releases/vnext.json","Alias of releases/2028.json"],["vnext/snapshots/{file}","One raw 2028 data snapshot, e.g. "+(PVD.snapshots[0]?`<a href="api/v1/vnext/snapshots/${PVD.snapshots[0].file}" target="_blank">${PVD.snapshots[0].file}</a>`:"")]];
EPS.push(["kb.json","Known issues, affected releases and documented fixes"],["updates.json","Server KBs and Insider builds, with sources and links to related known issues"]);
$("#apil").innerHTML=EPS.map(([p,d])=>`<tr><td>${p.includes("{")?"/api/v1/"+p:`<a href="api/v1/${p}" target="_blank">/api/v1/${p}</a>`}</td><td>${d}</td></tr>`).join("");
$("#apiex").innerHTML=[
 ["PowerShell · what's removed in 2028?",`$gy = Invoke-RestMethod ${API}graveyard.json\n$gy.items | Where-Object { $_.timeline.'2028' -contains 'removed' } |\n  Select-Object name, category, replacement`],
 ["PowerShell · new features in Windows Server 2025",`(Invoke-RestMethod ${API}releases/2025.json).features |\n  Format-Table name, category, summary -Wrap`],
 ["PowerShell · every enable/disable command for a feature",`$f = Invoke-RestMethod ${API}features/${ALL.find(f=>f.ps.length).id}.json\n$f.powershell | ForEach-Object { "# $($_.title)"; $_.code }`],
 ["Shell · curl + jq",`curl -s ${API}features.json |\n  jq -r '.items[] | select(.version==2028) | .name'`]
].map(([t,c])=>codeBlock({t,c,v:1}).replace(/<span class="ver y">VERIFIED<\/span>/,"")).join("");

/* search: / or Ctrl+K opens, ↑↓ moves, Enter opens, Esc closes. ? lists every shortcut */
const SIDX=[
  {k:"Page",i:"🔎",t:"Known Issues & Fixes",s:"Troubleshooting search",x:"KB errors symptoms release health",u:"kb.html"},
  ...kbIndex.map(r=>r.entry),
  ...updateIndex.map(r=>r.entry),
  {k:"Page",i:"🌐",t:"Active Directory",s:"Schema versions and functional levels",x:"AD DS objectVersion domain forest PAM 32 KB pages",u:"active-directory.html"},
  ...[["index.html","🏠","Home"],["features.html","✨","Features"],["vnext.html","🧪","vNext build log"],["timeline.html","🗓️","Timeline"],["support.html","🛟","Support & lifecycle"],["graveyard.html","🪦","Sunset & Graveyard"],["lineage.html","🧬","Lineage"],["trivia.html","🧠","Trivia"],["api.html","📡","API & data"]].map(([u,i,t])=>({k:"Page",i,t,s:"",u})),
  ...REL.filter(r=>!r.hidden).map(r=>({k:"Release",i:"📦",t:`Windows Server ${r.v}${r.v===2028?" vNext (preview)":""}`,s:strip(r.tag),x:strip(r.blurb+" "+(r.head||[]).join(" ")),u:`features.html#${r.v}`})),
  ...GY.map(g=>({k:"Graveyard",i:Object.values(g.e).some(t=>t.includes("r"))?"🪦":"🌅",t:g.n,s:`${g.c} · ${Object.entries(g.e).map(([v,t])=>v+" "+t.split(",").map(x=>({d:"sunsetting",r:"removed",o:"off by default",f:"moved to FOD"})[x]).join(" & ")).join(", ")}`,x:strip(g.x+" "+g.rep),aliases:g.aliases,u:`graveyard.html#gy-${slug(g.n)}`})),
  ...LC.map(l=>{const s=supState(l);return{k:"Support",i:SUPK[s.k][0],t:`${l.name} support`,s:`${s.label}${s.until?" · "+(s.k==="eos"?"ended ":"until ")+s.until:""}`,x:`lifecycle end of support eol mainstream extended esu ${l.latest_update||""} ${l.latest_build||""}`,u:`support.html#${lcId(l)}`}}),
  ...PV.map(p=>({k:"vNext build",i:"🧪",t:`Build ${p.b}`,s:`${p.d}${p.m?" · milestone":""}`,x:strip(p.h.join(" ")),u:`vnext.html#b${p.b}`})),
  ...LIN.map(r=>({k:"Lineage",i:"🧬",t:strip(r[0]),s:"",x:strip(r.slice(1).join(" ")),u:"lineage.html"})),
  ...DYK.map(([v,t])=>({k:"Did you know",i:"💡",t:strip(t).slice(0,90)+(strip(t).length>90?"…":""),s:v?String(v):"",x:strip(t),u:"index.html#did-you-know"})),
].map(indexSearch).concat([...featureIndex.values()]);
let sRes=[],sSel=0;
function sRender(){
  const q=$("#sq").value.trim().toLowerCase(),ws=searchWords(q);
  sRes=ws.length?SIDX.map(e=>({...e,...(e.identifiers?kbMatch(e,ws):{score:searchScore(e,ws)})})).filter(e=>e.score).sort((a,b)=>b.score-a.score).slice(0,40):SIDX.filter(e=>e.k==="Page"||e.k==="Release");
  sSel=Math.min(sSel,Math.max(0,sRes.length-1));
  const mark=t=>ws.reduce((s,w)=>s.replace(new RegExp(`(${w.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")})`,"ig"),"<mark>$1</mark>"),esc(t));
  $("#sres").innerHTML=sRes.length?sRes.map((e,i)=>`<a href="${e.u}" class="${i===sSel?"on":""}" data-i="${i}"><span class="si">${e.i}</span><span class="st"><b>${mark(e.t)}</b><small>${[e.k,e.s,e.reason].filter(Boolean).map(esc).join(" · ")}</small></span></a>`).join(""):`<p class="sn">No matches for “${esc(q)}”.</p>`;
  $("#sres .on")?.scrollIntoView({block:"nearest"});
}
function sGo(e){if(!e)return;closeSearch();const [p,h]=e.u.split("#"),here=location.pathname.split("/").pop()||"index.html";if(p===here&&h){location.hash="";location.hash=h}else location.href=e.u}
function openSearch(q){closeKeys();$("#search").classList.add("open");document.body.style.overflow="hidden";const i=$("#sq");if(q!=null)i.value=q;i.focus();i.select();sSel=0;sRender()}
function closeSearch(){$("#search").classList.remove("open");if(!document.querySelector(".modal.open,#show.open"))document.body.style.overflow=""}
const KEYS=[["/ or Ctrl+K","Search"],["↑ ↓","Move through results"],["Enter","Open result"],["Esc","Close search, dialog or slideshow"],["← →","Previous or next page (slide in slideshow)"],["s","Start the slideshow"],["g then h / f / v / m / s / g / l / t / a","Go to Home, Features, vNext log, Timeline, Support, Graveyard, Lineage, Trivia, API"],["Space","Next slide"],["f","Fullscreen (in the slideshow)"],["t","Switch light or dark theme"],["?","Show these shortcuts"]];
function setTheme(t,save){document.documentElement.dataset.theme=t;if(save)try{localStorage.setItem("almanac-theme",t)}catch(e){}}
function toggleTheme(){setTheme(document.documentElement.dataset.theme==="light"?"dark":"light",1)}
try{matchMedia("(prefers-color-scheme: light)").addEventListener("change",e=>{if(!localStorage.getItem("almanac-theme"))setTheme(e.matches?"light":"dark")})}catch(e){}
function openKeys(){$("#keys").classList.add("open")}
function closeKeys(){$("#keys").classList.remove("open")}
document.body.insertAdjacentHTML("beforeend",`<div class="smodal" id="search" onclick="if(event.target===this)closeSearch()"><div class="sbox" role="dialog" aria-label="Search the Almanac"><div class="sin">${ICO("search")}<input id="sq" type="search" placeholder="Search features, graveyard, builds, PowerShell…" autocomplete="off" spellcheck="false"><kbd>Esc</kbd></div><div class="sres" id="sres"></div><div class="sft"><span><kbd>↑</kbd><kbd>↓</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>?</kbd> shortcuts</span><span style="margin-left:auto">${SIDX.length} entries</span></div></div></div>
<div class="smodal" id="keys" onclick="if(event.target===this)closeKeys()"><div class="sbox kbox" role="dialog" aria-label="Keyboard shortcuts"><h3>⌨️ Keyboard shortcuts</h3><table>${KEYS.map(([k,d])=>`<tr><td>${k.split(" ").map(x=>/^(or|then|\/)$/.test(x)?`<span>${x}</span>`:`<kbd>${x}</kbd>`).join(" ")}</td><td>${d}</td></tr>`).join("")}</table><p class="sn">The Server Almanac v${VERSION}</p></div></div>`);
$("#sq").addEventListener("input",()=>{sSel=0;sRender()});
$("#sq").addEventListener("keydown",e=>{
  if(e.key==="ArrowDown"||e.key==="ArrowUp"){e.preventDefault();sSel=(sSel+(e.key==="ArrowDown"?1:-1)+sRes.length)%Math.max(1,sRes.length);sRender()}
  else if(e.key==="Enter"){e.preventDefault();sGo(sRes[sSel])}
  else if(e.key==="Escape"){e.preventDefault();e.stopPropagation();closeSearch()}
});
$("#sres").addEventListener("click",e=>{const a=e.target.closest("[data-i]");if(a){e.preventDefault();sGo(sRes[+a.dataset.i])}});
let gPend=0;
document.addEventListener("keydown",e=>{
  if(document.querySelector("#kb-detail[open]"))return;
  const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)||e.target.isContentEditable;
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"){e.preventDefault();$("#search").classList.contains("open")?closeSearch():openSearch();return}
  if($("#search").classList.contains("open"))return;
  if(e.key==="Escape"&&$("#keys").classList.contains("open")){closeKeys();return}
  if(typing||e.ctrlKey||e.metaKey||e.altKey||$("#show").classList.contains("open"))return;
  if(gPend){gPend=0;const u={h:"index.html",f:"features.html",v:"vnext.html",m:"timeline.html",s:"support.html",g:"graveyard.html",l:"lineage.html",t:"trivia.html",a:"api.html"}[e.key.toLowerCase()];if(u){e.preventDefault();location.href=u}return}
  if(e.key==="/"){e.preventDefault();openSearch()}
  else if(e.key==="?"){e.preventDefault();openKeys()}
  else if(e.key==="t"){e.preventDefault();toggleTheme()}
  else if(e.key==="g"){gPend=1;setTimeout(()=>gPend=0,1200)}
  else if(e.key==="s"&&!document.querySelector(".modal.open")){e.preventDefault();openShow(0)}
},true);

/* deep links: #f-<feature id> opens a feature, #gy-<slug> opens a graveyard row */
function deep(){
  const h=decodeURIComponent(location.hash.slice(1));
  if((VERS.includes(+h)||h==="all")&&document.getElementById("vtabs"))pickVer(h);
  else if(h.startsWith("f-")&&ALL.some(f=>f.id===h.slice(2)))openModal(h.slice(2));
  else if(h.startsWith("ws-")){if(!document.getElementById(h)&&document.getElementById("vtabs"))pickVer("all");document.getElementById(h)?.scrollIntoView({block:"center"})}
  else if(h.startsWith("gy-")&&document.getElementById("gy")){
    if(!document.getElementById(h)&&GY.some(g=>"gy-"+slug(g.n)===h)){$("#gyf").reset();renderGY()}
    const r=document.getElementById(h);if(r){r.open=true;r.scrollIntoView({block:"center"})}
  }
}
addEventListener("hashchange",deep);deep();
/* footer: pipeline freshness */
(()=>{const f=document.getElementById("fresh");if(!f)return;
  const d=-dDays(f.dataset.checked),ok=d<=7,when=d<=0?"today":d===1?"yesterday":`${d} days ago`;
  f.classList.add(ok?"ok":"stale");
  f.querySelector("b").textContent=ok?"Up to date":"Not checked lately";
  f.querySelector("span").textContent=ok?`Pipeline checked sources ${when}`:`Last pipeline check ${when}`;
  f.title=(ok?"The weekly pipeline ran within the last 7 days. ":"The weekly pipeline hasn't run for more than 7 days, so recent Microsoft changes may be missing. ")+"It checks Microsoft Learn, Windows Server Insider announcements, lifecycle dates and servicing information. Last run: "+fmtD(f.dataset.checked)+".";
})();
</script>
</body>
</html>
