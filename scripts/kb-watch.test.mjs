import test from "node:test";
import assert from "node:assert/strict";
import {kbSection,watchKb} from "./lib/kb-watch.mjs";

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
