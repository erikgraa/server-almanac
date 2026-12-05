import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { classify, compile, knownSection, oobFixes, releaseRows, reviewArticle } from './lib/kb-backfill.mjs';
import {retainNewUpdates} from './update-kb-inventory.mjs';

test('daily inventory preserves older updates, deduplicates repeats and retains separate release channels',()=>{
  const old={version:2022,kb:'KB1111111',channel:'LTSC',url:'https://support.microsoft.com/help/1111111',date:'2026-04-14'};
  const current={...old,kb:'KB2222222',url:'https://support.microsoft.com/help/2222222',date:'2026-05-12'};
  const baseline={...current,channel:'Baseline (Restart)'};
  assert.deepEqual(retainNewUpdates([current],[old],[current,baseline,baseline]),[old,baseline]);
});

test('release index includes launch, OOB and separately linked Hotpatch rows regardless of date',()=>{
  const tr=(...cells)=>`<tr>${cells.map(s=>`<td>${s}</td>`).join('')}</tr>`;
  const link='<a href="https://support.microsoft.com/help/1234567">KB1234567</a>';
  const rows=releaseRows(tr('LTSC','2018-10 A','2018-10-02','17763.1','')+
    tr('LTSC','2018-12 OOB','2018-12-19','17763.195',link)+
    tr('LTSC','2021-08 A','2021-08-18','20348.169','')+
    tr('December','2024.12 B','Hotpatch','2024-12-10','26100.2528',link));
  assert.deepEqual(rows.map(r=>[r.version,r.type,r.channel,r.kb]),[[2019,'A','LTSC',''],[2019,'OOB','LTSC','KB1234567'],[2022,'A','LTSC',''],[2025,'B','Hotpatch','KB1234567']]);
});

test('only the known-issues section supplies observations; a table wrapped in details is not a second issue',()=>{
  const html='<h2>Improvements</h2><details><summary>Not an incident</summary></details>'+
    '<h2>Known issues in this update</h2><details><summary>Click to expand</summary><table>'+
    '<tr><td>MSXML6 errors</td><td>See guidance KB1234567.</td></tr></table></details>'+
    '<details><summary>Access 97</summary><p><strong>Workaround</strong></p>Use another database.</details>'+
    '<h2>How to install</h2><details>Not an issue either.</details>';
  const result=knownSection(html);
  assert.equal(result.observations.length,2);
  assert.match(result.observations[1].res,/another database/);
  assert.equal(knownSection('<h2>Improvements</h2>None').state,'missing section');
  assert.equal(knownSection('<h2>Known issues</h2>We are not aware of any issues.').state,'none stated');
  assert.equal(knownSection('<h2>Known issues</h2>Unexpected structure').state,'unclassified section');
});

test('date-labelled fixes are supported; unrelated KBs and fixes on another branch are not promoted',()=>{
  const rows=[{kb:'KB4493509',version:2019},{kb:'KB4503327',version:2019},{kb:'KB5005112',version:2025}];
  const sym='After installing KB4493509 some systems show PSFX_E_MATCHING_COMPONENT_NOT_FOUND';
  const res='This issue is addressed by updates released <a href="../june-11-2019-kb4503327-os-build-17763-557">June 11, 2019</a> and later. The prerequisite SSU is KB5005112.';
  assert.deepEqual(classify({sym,res},rows[0],rows),{id:'language-pack-psfx',origin:'KB4493509',fix:'KB4503327',terms:['PSFX_E_MATCHING_COMPONENT_NOT_FOUND']});
  for(const text of ['For instructions see KB4503327.','This issue is resolved in KB5005112.'])
    assert.equal(classify({sym,res:text},rows[0],rows).fix,undefined);
});

test('shared article tabs cannot leak client-only issues or improvements into a server listing',()=>{
  const html='<section data-tab="windows-10-version-1809"><h3>Known issues in this update</h3><details>Client only</details></section>'+
    '<section data-tab="windows-server-2019"><p>Overview tab</p></section>'+
    '<section data-tab="windows-server-2019"><h3>Known issues in this update</h3><details><summary>Server issue</summary></details>'+
    '<h3>How to install</h3><details>Not an issue</details></section>';
  const result=knownSection(html,2019);
  assert.deepEqual(result.observations,[{sym:'<summary>Server issue</summary>',res:''}]);
});

test('legacy disclosures are bounded; OOB evidence must expressly describe a known issue',()=>{
  const html='<h1>OOB update</h1><p>This update resolves a known issue affecting MSXML6.</p>'+
    '<p>This update resolves a display problem.</p><details><summary>Known issues in this update</summary>'+
    '<table><tr><td>Access 97</td><td>Use a workaround</td></tr></table></details>'+
    '<table><tr><td>Not a symptom</td><td>Not a fix</td></tr></table>';
  assert.equal(knownSection(html).observations.length,1);
  const observations=oobFixes(html);
  assert.equal(observations.length,1);
  const row={kb:'KB1111111',version:2019,type:'OOB',state:'none stated',url:'https://support.microsoft.com/help/1111111',observations};
  const {items}=compile([row],{items:[]});
  assert.deepEqual(items[0].releases,[{version:2019,fix:row.kb}]);
});

test('read a bold server disclosure separately from an explicitly labelled OOB fix',()=>{
  const html='<h1>OOB</h1><section data-tab="windows-10"><li>[Client (known issue)] Fixed: client only.</li></section>'+
    '<section data-tab="windows-server-2019"><li>[RDS (known issue)] Fixed: server symptom.</li>'+
    '<p><strong>Known issues in this update</strong></p><details><summary>Audio symptom</summary></details></section>';
  const result=reviewArticle(html,{version:2019,type:'OOB'});
  assert.deepEqual(result.observations,[{sym:'<summary>Audio symptom</summary>',res:''},{sym:'[RDS (known issue)] Fixed: server symptom.',res:'',kind:'explicit OOB fix'}]);
});

test('record a baseline pointer without copying symptoms or inferring no known issues',()=>{
  const source='https://support.microsoft.com/en-us/topic/baseline';
  const html='<h2>Baseline Month</h2><p>See <a href="/en-us/topic/update">1234567</a>.</p></article>';
  const row={channel:'Baseline (Restart)',kb:'KB1234567'};
  assert.deepEqual(reviewArticle(html,row,source),{state:'baseline referral',referral:'https://support.microsoft.com/en-us/topic/update',observations:[]});
  assert.equal(reviewArticle(html,{...row,kb:'KB7654321'},source).state,'missing section');
});

test('join description-keyed support tables without treating applicability or installation as symptoms',()=>{
  const t=(label,value)=>`<table><tr><th>Description</th><th>${label}</th></tr><tr><td>Scenario A</td><td>${value}</td></tr></table>`;
  const html='<h2>Known issues</h2>'+t('Applies to','All users')+t('Symptom','Cannot connect')+t('Workaround','A later update fixes this')+
    '<h3>How to get this update</h3>'+t('Symptom','Not an issue');
  assert.deepEqual(knownSection(html).observations,[{sym:'Cannot connect',res:'A later update fixes this'}]);
});

test('retain alternative release-channel evidence without creating duplicate incidents',()=>{
  const base={version:2025,state:'listed',type:'B',date:'2025-01-01',build:'26100.1'};
  const rows=['KB1111111','KB2222222'].map((kb,i)=>({...base,kb,channel:i?'Hotpatch':'LTSC',url:`https://support.microsoft.com/help/${kb.slice(2)}`,observations:[{sym:`After installing ${kb} OpenSSH service fails to start`,res:`This issue is resolved in ${i?'KB4444444':'KB3333333'}.`}]}));
  for(const kb of ['KB3333333','KB4444444'])rows.push({...base,kb,state:'none stated',type:'OOB',observations:[]});
  const {items,fixes}=compile(rows,{items:[]});
  assert.equal(items.length,1);
  assert.equal(items[0].releases.length,2);
  assert.deepEqual(items[0].releases.map(r=>[r.role,r.origin,r.fix]),[[undefined,'KB1111111','KB3333333'],['Hotpatch','KB2222222','KB4444444']]);
  assert.equal(fixes.KB4444444.type,'OOB');
});

test('preserve prior evidence on failed reads, deduplicate by incident, and keep unclassified counts visible',()=>{
  const row={version:2019,kb:'KB1111111',type:'B',channel:'LTSC',date:'2019-01-01',build:'17763.42',url:'https://support.microsoft.com/help/1111111'};
  const first={...row,state:'fetch failed',error:'HTTP 403'};
  const second={...row,kb:'KB2222222',url:'https://support.microsoft.com/help/2222222',state:'listed',observations:[
    {sym:'Win32 program defaults',res:'Workaround: see KB1111111'},{sym:'A newly published incident',res:''},{sym:'SQL Server linked server queries',res:''}]};
  const old={...row,state:'listed',evidenceDate:'2020-01-01',source:row.url,observations:[{id:'win32-defaults'}]};
  const out=compile([first,second],{items:[{id:'sql-linked-connections'}]},[old]);
  assert.equal(out.items.length,1);
  assert.equal(out.items[0].status,'Historical listing');
  assert.deepEqual(out.items[0].releases,[{version:2019,reportedIn:first.kb}]);
  assert.equal(out.coverage.ledger[0].previousState,'listed');
  assert.equal(out.coverage.ledger[0].evidenceDate,'2020-01-01');
  assert.equal(out.coverage.counts[2019].unreviewed,1);
  assert.deepEqual(out.coverage.mappedToCurated,['sql-linked-connections']);
});

test('published incident and patch identifiers resolve to evidence without duplicating curated IDs',async()=>{
  const data=async file=>JSON.parse(await readFile(new URL(`../src/data/${file}.json`,import.meta.url)));
  const [{items,fixes,coverage},primary]=await Promise.all([data('kb-servicing'),data('kb')]);
  const curated=new Set(primary.items.map(i=>i.id)),byId=new Map();
  for(const r of coverage.ledger)for(const o of r.observations||[]){
    if(!o.id)continue;
    const rows=byId.get(o.id)||[];
    rows.push({r,o});byId.set(o.id,rows);
  }
  for(const item of items){
    assert.ok(!curated.has(item.id),item.id);
    const evidence=byId.get(item.id);
    assert.ok(evidence?.length,item.id);
    for(const rel of item.releases){
      assert.ok(!rel.reportedIn||evidence.some(({r})=>r.version===rel.version&&r.kb===rel.reportedIn),item.id);
      assert.ok(!rel.origin||evidence.some(({o,r})=>r.version===rel.version&&o.origin===rel.origin),item.id);
      assert.ok(!rel.fix||(fixes[rel.fix]&&evidence.some(({o,r})=>r.version===rel.version&&o.fix===rel.fix)),item.id);
    }
  }
  for(const id of coverage.mappedToCurated)assert.ok(curated.has(id)&&byId.has(id),id);
});
