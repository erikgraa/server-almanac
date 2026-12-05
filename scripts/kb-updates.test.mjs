import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { buildUpdates } from "./lib/kb-updates.mjs";

const data = name => JSON.parse(readFileSync(new URL(`../src/data/${name}.json`, import.meta.url)));
const servicing = data("kb-servicing"), primary = data("kb"), preview = data("kb-preview");
const inputs = {
  ledger:servicing.coverage.ledger, builds:preview.coverage.builds,
  issues:[...primary.items, ...servicing.items, ...preview.items], fixes:{...servicing.fixes,...primary.fixes},
  supplements:data("kb-update-supplements"),
};
const updates = buildUpdates(inputs);
const find = id => updates.find(u => u.id === id);
const roles = (kb,id) => find(kb).issues.filter(r => r.id === id).map(r => r.relation);

test("shared baseline rows add channels, not a second update or a baseline-notice URL", () => {
  assert.equal(updates.length, new Set(updates.map(u => u.id)).size);
  assert.deepEqual(find("KB5050009").channels, ["LTSC","Baseline (Restart)"]);
  assert.match(find("KB5050009").source, /kb5050009/i);
  assert.equal(find("KB5041160").type, "B");
  for (const u of updates)
    assert.equal(u.issues.length,new Set(u.issues.map(r => `${r.id}/${r.relation}`)).size,u.id);
});

test("reported, corrected, partial and full fixes are not interchangeable", () => {
  assert.deepEqual(roles("KB4464330","servicing-win32-defaults"), ["reported"]);
  assert.deepEqual(roles("KB4469342","servicing-win32-defaults"), ["fixed"]);
  assert.deepEqual(roles("KB5066835","iis-http-sys-correction"), ["not affected"]);
  assert.deepEqual(roles("KB5068861","iis-http-sys-correction"), []);
  assert.deepEqual(roles("KB5129237","usb-audio-code-10").sort(), ["partial","reported"]);
  assert.deepEqual(roles("KB5126655","usb-audio-code-10"), ["fixed"]);
  assert.deepEqual(roles("KB5091576","pam-dc-restart"), ["fixed"]);
  assert.ok(roles("KB5122882","usb-audio-code-10").includes("introduced"));
  assert.deepEqual(roles("KB5044284","unexpected-server-upgrade"), ["upgrade offer"]);
});

test("Insider announcements and separately cited packages aren't invented OS updates", () => {
  const p = find("preview-29531");
  assert.equal(p.catalogUrl,undefined);
  assert.match(p.source,/^https:\/\/techcommunity\.microsoft\.com\//);
  assert.deepEqual(roles(p.id,"vnext-baseline-upgrade"),["reported"]);
  assert.equal(find("KB5066359").build,""); // PowerShell component hotpatch; no OS build.
  assert.deepEqual(roles("KB5066359","servicing-psdirect-hotpatch"),["fixed"]);
  assert.equal(find("KB5053656"),undefined); // Referenced Windows client preview, not Server inventory.
});

test("daily inventory adds metadata but cannot assert a relationship or replace the reviewed article", () => {
  const row = inputs.ledger.find(r => r.kb === "KB4464330");
  const fresh = {...row,kb:"KB9999999",build:"17763.9999",date:"2026-12-01",url:"https://support.microsoft.com/help/9999999"};
  delete fresh.source;
  const result = buildUpdates({...inputs, inventory:[{...row,source:row.url},fresh]});
  assert.equal(result.length,updates.length + 1);
  assert.deepEqual(result.find(u => u.id === row.kb),find(row.kb));
  assert.deepEqual(result.find(u => u.id === fresh.kb).issues,[]);
});
