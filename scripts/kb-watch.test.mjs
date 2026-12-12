import test from "node:test";
import assert from "node:assert/strict";
import {kbSection,watchKb} from "./lib/kb-watch.mjs";

// Reduced from the migrated KB5143582 and KB5136490 tab-panel markup.
const tabbedArticle=section=>`<main><h2>Summary</h2><div>
<section id="tabpanel_1_windows-server-2019" data-tab="windows-server-2019"><p>Applies to: Windows Server 2019</p>
<h3 id="known-issues-in-this-update">Known issues in this update</h3>${section}</section>
<section id="tabpanel_1_windows-10-version-1809" data-tab="windows-10-version-1809" hidden="hidden">
<p>Applies to: Windows 10 Enterprise LTSC 2019</p><p>Fixed activation error 0x80041008 in KB5131085.</p>
<h3 id="known-issues-in-this-update-1">Known issues in this update</h3>${section}</section>
</div><h2>Servicing stack update</h2><p>KB5134639</p></main>`;

test("migrated KB tabs retain explicit no-issues statements without adjacent product content",()=>{
  const section="<p>Microsoft is not currently aware of any issues with this update.</p>";
  const legacy=kbSection(`<article><h2>Known issues in this update</h2>${section}</article>`);
  assert.deepEqual(kbSection(tabbedArticle(section)),legacy);
  assert.deepEqual(legacy.titles,[]);
  assert.deepEqual(legacy.references,[]);
});

test("migrated KB issue tabs preserve resolutions, deduplicate repeats and detect revisions",()=>{
  const section="<details><summary>SQL Server linked server connections might remain open</summary><p>Resolved in KB5134640.</p></details>";
  const parsed=kbSection(tabbedArticle(section));
  assert.deepEqual(parsed,kbSection(`<h2>Known issues in this update</h2>${section}<h2>Installation</h2>`));
  assert.deepEqual(parsed.references,["KB5134640"]);
  const revised=tabbedArticle(section).replace(`${section}</section>\n</div>`,
    `${section}<details><summary>Another issue</summary><p>Error 0x80070005</p></details></section>\n</div>`);
  assert.deepEqual(kbSection(revised).titles,["SQL Server linked server connections might remain open","Another issue"]);
  assert.notEqual(kbSection(revised).hash,parsed.hash);
});

test("known-issues sections stop at peer or parent headings and the article boundary",()=>{
  for(const end of ["<h3>Installation</h3>","<h2>Installation</h2>","</main>","</article>"]){
    const parsed=kbSection(`<h3><span>Known issues in this update</span></h3><h4>Details</h4><p>KB5134640</p>${end}<p>KB5131085</p>`);
    assert.deepEqual(parsed.references,["KB5134640"]);
  }
});

test("missing, empty and truncated known-issues sections remain errors",()=>{
  for(const html of ["<h1>Service unavailable</h1>","<main>No known issues</main>",
    tabbedArticle(""),"<h3>Known issues in this update</h3><p>Truncated response",
    tabbedArticle("<p>None</p>").replace("<p>None</p>","")]){
    assert.throws(()=>kbSection(html),/Missing known-issues section/);
  }
});

test("the watcher selects Server tabs and preserves observations when migrated articles change",async()=>{
  const service="<tr><td>LTSC</td><td>2026-11 OOB</td><td>2026-11-13</td><td>17763.9488</td><td>KB5136490</td></tr>";
  const section="<details><summary>SQL Server connections</summary><p>Resolved in KB5134640.</p></details>";
  let article=`<h2>Known issues in this update</h2>${section}<h2>Installation</h2>`;
  const get=async url=>url.includes("release-info")?service:url.includes("support.microsoft")?article:"No current known issues";
  const {records}=await watchKb({},get,"2026-12-11");
  article=tabbedArticle(section).replace(`${section}</section>\n</div>`,
    "<details><summary>Client only</summary><p>KB9999999</p></details></section>\n</div>");
  assert.deepEqual((await watchKb(records,get,"2026-12-12")).changes,[]);
  article=article.replace(section,"<p>Microsoft is not currently aware of any issues with this update.</p>");
  const revised=await watchKb(records,get,"2026-12-12");
  assert.deepEqual(revised.records.KB5136490.titles,[]);
  assert.deepEqual(revised.records.KB5136490.references,[]);
  assert.deepEqual(revised.records.KB5136490.history,[records.KB5136490]);
  article=article.replace('<p>Microsoft is not currently aware of any issues with this update.</p>',"");
  await assert.rejects(watchKb(records,get),/KB5136490: Missing known-issues section/);
});

test("Server 2022 tracks its own incident revisions and build 20348 KBs",async()=>{
  const service="<tr><td>LTSC</td><td>2026-11 B</td><td>2026-11-10</td><td>20348.5870</td><td>KB5131090</td></tr>";
  let fix="KB5129237";
  const get=async url=>url.includes("release-info")?service:url.includes("support.microsoft")?"<h2>Known issues in this update</h2>None<h2>Installation</h2>":
    `<tr><td><a href="#4984msgdesc">USB audio</a></td><td>${url.includes("resolved-issues-windows-server-2022")?fix:"KB5131080"}</td></tr>`;
  const {records}=await watchKb({},get);
  assert.equal(records.KB5131090.build,"20348.5870");
  assert.match(records["2022/status/4984msgdesc"].url,/status-windows-server-2022#4984msgdesc$/);
  fix="KB5126655";
  const {changes}=await watchKb(records,get);
  assert.deepEqual(changes.map(c=>c.key),["2022/resolved-issues/4984msgdesc"]);
  assert.deepEqual(changes[0].history[0].references,["KB5129237"]);
});

test("article revisions use the newest change-log date, not a fixing update or scan date",()=>{
  const html="<h2>Known issues in this update</h2>Resolved November 13, 2026<h2>Installation</h2>";
  assert.equal(kbSection(html).articleUpdatedOn,undefined);
  const log="<b>Change log</b><table><tr><td><b>November 20, 2026</b></td></tr><tr><td>November 11, 2026</td></tr></table>";
  assert.equal(kbSection(html+log).articleUpdatedOn,"2026-11-20");
});

test("revisions inside an existing KB are reviewable even without a new release",async()=>{
  const service="<tr><td>LTSC</td><td>2026-11 OOB</td><td>2026-11-13</td><td>26100.33828</td><td>KB5136489</td></tr>";
  let section="<summary>Activation</summary>Workaround pending";
  const get=async url=>url.includes("release-info")?service:url.includes("support.microsoft")?`<h2>Known issues in this update</h2>${section}<h2>Installation</h2>`:'<tr><td><a href="#123msgdesc">Example</a></td><td>Confirmed</td></tr>';
  const {records}=await watchKb({},get);
  assert.equal(records.KB5136489.channel,"2026-11 OOB");
  assert.match(records["2019/resolved-issues/123msgdesc"].url,/windows-server-2019#/);
  assert.deepEqual((await watchKb(records,get)).changes,[]);
  section="<summary>Activation</summary>Resolved in another update";
  assert.deepEqual((await watchKb(records,get)).changes.map(r=>r.key),["KB5136489"]);
  section="No known issues.";
  const revised=(await watchKb(records,get)).records;
  assert.deepEqual(revised.KB5136489.history[0].titles,["Activation"]);
  const gone=async url=>url.includes("support.microsoft")?Promise.reject(Object.assign(new Error("gone"),{status:410})):url.includes("release-info")?service:"No current known issues";
  const archived=(await watchKb(revised,gone)).records;
  assert.equal(archived.KB5136489.noLongerListed,true);
  assert.deepEqual(archived.KB5136489.history[0].titles,["Activation"]);
  assert.deepEqual(archived["status/123msgdesc"].titles,["Example"]);
  assert.deepEqual((await watchKb(archived,gone)).changes,[]);
  assert.equal((await watchKb(archived,get)).records.KB5136489.noLongerListed,undefined);
  section="";
  await assert.rejects(watchKb(records,get),/KB5136489: Missing/);
});
