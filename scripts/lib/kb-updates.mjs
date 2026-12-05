const kbId = /^KB\d{6,8}$/;
const relationFields = {reportedIn:"reported", origin:"introduced", fix:"fixed", hotpatch:"fixed", partialFix:"partial", guidance:"guidance"};

export function buildUpdates({ledger, inventory = [], supplements = [], builds, issues, fixes}) {
  const records = new Map();
  const byIssue = new Map(issues.map(i => [i.id, i]));
  function add(row) {
    const {kb:id, version, date, build, channel} = row;
    if (!id) return; // Initial release rows need not have a KB.
    if (!kbId.test(id) || !Number.isInteger(version) || !/^\d{4}-\d{2}-\d{2}$/.test(date))
      throw Error(`Invalid update row: ${id} (${version}, ${date})`);
    const existing = records.get(id);
    if (existing) {
      if (existing.version !== version || existing.build !== build || existing.date !== date)
        throw Error(`Conflicting release metadata for ${id}`);
      if (!existing.channels.includes(channel)) existing.channels.push(channel);
      return;
    }
    const source = row.referral || row.source || row.url || `https://support.microsoft.com/help/${id.slice(2)}`;
    if (new URL(source).origin !== "https://support.microsoft.com") throw Error(`Invalid support source for ${id}`);
    const type = channel === "Hotpatch" && row.type === "B" ? "Hotpatch" : row.type;
    records.set(id, {id, version, date, build, type, channels:[channel], source,
      catalogUrl:`https://www.catalog.update.microsoft.com/Search.aspx?q=${id}`, issues:[]});
  }

  // A baseline-month notice may have its own URL (and even a "*" release type).
  // Prefer the actual LTSC article for a shared KB, keeping both channels.
  for (const row of [...ledger, ...inventory, ...supplements].sort((a,b) =>
    Number(a.channel === "Baseline (Restart)") - Number(b.channel === "Baseline (Restart)"))) add(row);
  for (const i of issues) for (const r of i.releases) {
    for (const key of ["fix","hotpatch","partialFix"]) {
      const id = r[key], f = fixes[id];
      if (!records.has(id) && f?.date && f.build && f.type)
        add({kb:id,version:r.version,...f,channel:key === "hotpatch" ? "Hotpatch" : "LTSC"});
    }
  }
  for (const {build, date, source} of builds) {
    const id = `preview-${build}`;
    if (records.has(id)) throw Error(`Duplicate build announcement: ${id}`);
    records.set(id, {id,version:2028,date,build,type:"Insider preview",channels:["Insider"],source,issues:[]});
  }
  function link(updateId, version, id, relation) {
    const record = records.get(updateId);
    if (!record || record.version !== version) return; // A named fix/guidance document may not be a Server update.
    if (!byIssue.has(id)) throw Error(`Unknown issue ${id} in ${updateId}`);
    if (!record.issues.some(x => x.id === id && x.relation === relation)) record.issues.push({id, relation});
  }
  function linkFields(r, version, id) {
    for (const [field,relation] of Object.entries(relationFields)) if (r[field]) link(r[field], version, id, relation);
  }
  for (const row of ledger) for (const o of row.observations || []) {
    if (!o.id || o.unreviewed) continue;
    const issue = byIssue.get(o.id);
    if (!issue) throw Error(`Unknown issue ${o.id} in ${row.kb}`);
    if (issue.status === "Not affected" || issue.releases.some(r => r.version === row.version && r.role === "Not affected")) {
      link(row.kb, row.version, o.id, "not affected");
      continue;
    }
    link(row.kb, row.version, o.id, o.kind === "explicit OOB fix" ? "fixed" : "reported");
    linkFields(o, row.version, o.id);
  }
  for (const i of issues) {
    for (const b of i.listedIn || []) link(`preview-${b}`, 2028, i.id, "reported");
    for (const r of i.releases) {
      if (i.status === "Not affected" || r.role === "Not affected") link(r.reportedIn, r.version, i.id, "not affected");
      else linkFields(r, r.version, i.id);
    }
  }
  for (const row of supplements) for (const {id,relation} of row.issues || []) link(row.kb,row.version,id,relation);
  return [...records.values()].sort((a,b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}
