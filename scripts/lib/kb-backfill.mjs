import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

// Run with Node 20+: node scripts/lib/kb-backfill.mjs
// By default, resume the checked-in ledger; --refresh also rereads completed articles.
export const feed = 'https://learn.microsoft.com/en-us/windows/release-health/windows-server-release-info';
const clean = html => html.replace(/<[^>]+>/g, ' ').replace(/&(?:amp|nbsp|quot|lt|gt|#39);/gi, x => ({'&amp;':'&','&nbsp;':' ','&quot;':'"','&lt;':'<','&gt;':'>','&#39;':"'"}[x.toLowerCase()])).replace(/[\s\u200b]+/g, ' ').trim();
export function releaseRows(html) {
  const rows = [];
  for (const [row] of html.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)) {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m => m[1]);
    if (![5,6].includes(cells.length)) continue;
    const [date,build,kb] = cells.slice(-3).map(clean);
    const version=({'17763':2019,'20348':2022,'26100':2025})[build.split('.')[0]];
    if (!version || !/^\d+\.\d+$/.test(build) || !/^\d{4}-\d\d-\d\d$/.test(date)) continue;
    const url = cells.at(-1).match(/href="(https:\/\/support\.microsoft\.com\/[^"]+)"/i)?.[1];
    rows.push({version,date,build,kb,type:clean(cells[1]).split(' ').at(-1),channel:cells.length===6?clean(cells[2]):clean(cells[0]),url});
  }
  if (![2019,2022,2025].every(v => rows.some(r => r.version===v))) throw Error('Missing target release table');
  return rows.sort((a,b)=>a.date.localeCompare(b.date)||a.build.localeCompare(b.build));
}

async function get(url) {
  for (let i=0;;i++) {
    try {
      const r = await fetch(url,{signal:AbortSignal.timeout(30000),headers:{'Accept-Language':'en-US'}});
      if (!r.ok){
        const retry=r.headers.get('retry-after');
        const wait=retry && (/^\d+$/.test(retry)?Number(retry)*1000:Date.parse(retry)-Date.now());
        throw Object.assign(Error(`HTTP ${r.status}`),{status:r.status,wait});
      }
      return {html:await r.text(),url:r.url};
    } catch (e) {
      if (i===2 || (e.status && e.status<500)) throw e;
      await new Promise(resolve=>setTimeout(resolve,700*2**i));
    }
  }
}

export function serverTabs(html,version) {
  // A KB can have separate tab groups for the overview and the actual notes.
  // Keep shared material and the Server tabs, not the neighboring Windows client tabs.
  return version?html.replace(/<section\b[^>]*\bdata-tab="(windows-(?:10|11)(?:-[^"]*)?|windows-server-\d{4})"[^>]*>[\s\S]*?<\/section>/gi,
    (section,tab)=>tab.toLowerCase()===`windows-server-${version}`?section:''):html;
}

export function knownSection(html,version) {
  html=serverTabs(html,version).replace(/<p>\s*<strong>(Known issues? in this update)<\/strong>\s*<\/p>/gi,'<h2>$1</h2>');
  const disclosure=html.match(/<details\b[^>]*>\s*<summary\b[^>]*>\s*(?:<[^>]+>\s*)*Known issues?(?: in this update)?\s*(?:<\/[^>]+>\s*)*<\/summary>/i);
  if(disclosure){
    const rest=html.slice(disclosure.index+disclosure[0].length);
    let depth=1;
    for(const m of rest.matchAll(/<(\/?)details\b[^>]*>/gi)){
      depth+=m[1]?-1:1;
      if(!depth){html='<h2>Known issues</h2>'+rest.slice(0,m.index);break;}
    }
  }
  const headers = [...html.matchAll(/<h[1-4]\b[^>]*>([\s\S]*?)<\/h[1-4]>/gi)];
  const h = headers.find(m => /^known issues?\b/i.test(clean(m[1])));
  if (!h){
    const none=[...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].some(m=>
      /^(?:Microsoft is (?:currently )?not (?:currently )?aware of any (?:known )?issues (?:with|in) this update|There are (?:currently )?no known issues (?:with|in) this update)\.?\s*$/i.test(clean(m[1])));
    return {state:none?'none stated':'missing section',observations:[]};
  }
  const rank=Number(h[0][2]);
  const next = headers.find(m => m.index>h.index && (Number(m[0][2])<=rank||/^how to (?:get|install) this update/i.test(clean(m[1]))));
  const section = html.slice(h.index+h[0].length,next?.index).split(/<\/article>/i)[0];
  const observations=[],matrix=new Map();
  for(const [table] of section.matchAll(/<table\b[^>]*>[\s\S]*?<\/table>/gi)){
    const labels=[...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(m=>clean(m[1]));
    const pos=labels.findIndex(t=>/^symptoms?$/i.test(t));
    const part=/^description$/i.test(labels[0]) && ({symptom:'sym',workaround:'res',resolution:'res'})[labels[1]?.toLowerCase()];
    if(labels.length && pos<0 && !part)continue;
    const col=Math.max(0,pos);
    for(const [row] of table.matchAll(/<tr\b[^>]*>[\s\S]*?<\/tr>/gi)){
      const c=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(m=>m[1]);
      if(part && c.length===2){
        const key=clean(c[0]),issue=matrix.get(key)||{sym:'',res:''};
        issue[part]=c[1];matrix.set(key,issue);continue;
      }
      if(c.length>col+1 && clean(c[col]) && !/^symptoms?$/i.test(clean(c[col])))observations.push({sym:c[col],res:c.slice(col+1).join(' ')});
    }
  }
  observations.push(...[...matrix.values()].filter(o=>o.sym));
  for(const [,body] of section.matchAll(/<details\b[^>]*>([\s\S]*?)<\/details>/gi)){
    if(/<table\b/i.test(body))continue;
    const [pre,...after]=body.split(/<p[^>]*>\s*(?:<(?:strong|b)>\s*)*(?:workaround|resolution|next steps|mitigation)\b/i);
    observations.push({sym:pre,res:after.join(' ')});
  }
  if(observations.length)return {state:'listed',observations};
  const listHeadings=[...section.matchAll(/<li\b[^>]*>\s*<p\b[^>]*>\s*<strong>[^<]{5,240}<\/strong>\s*<\/p>\s*<p\b[^>]*>\s*<strong>Symptoms?:?/gi)];
  if(listHeadings.length)return {state:'listed',observations:listHeadings.map((m,i)=>{
    const block=section.slice(m.index,listHeadings[i+1]?.index);
    return {sym:block,res:block};
  })};
  const headings=[...section.matchAll(/<h[2-5]\b[^>]*>([\s\S]*?)<\/h[2-5]>/gi)]
    .filter(m=>! /^(?:symptoms?|workaround|mitigation|resolution|next steps|affected platforms):?$/i.test(clean(m[1])));
  if(headings.length)return {state:'listed',observations:headings.map((m,i)=>{
    const block=section.slice(m.index,headings[i+1]?.index);
    return {sym:block,res:block};
  })};
  const plain=clean(section);
  if(/^(?:(?:Microsoft|We) (?:is|are) (?:currently )?not (?:currently )?aware of any (?:known )?issues|(?:There are (?:currently )?)?no known issues)/i.test(plain))return {state:'none stated',observations};
  const families=new Set(rules.filter(([re,,,kb])=>!kb&&re.test(plain)).map(r=>r[1]));
  if(families.size===1)return {state:'listed',observations:[{sym:section,res:section}]};
  return {state:'unclassified section',observations,other:clean(section).slice(0,400)};
}

export function oobFixes(html,version) {
  const body=serverTabs(html.slice(html.search(/<h1\b/i)),version).split(/<(?:h[2-4]|summary|p)\b[^>]*>\s*(?:<strong>)?(?:Known issues?|How to get this update)/i)[0];
  const findings=[];
  for(const [,block] of body.matchAll(/<(?:p|li)\b[^>]*>([\s\S]*?)<\/(?:p|li)>/gi)){
    const text=clean(block);
    if(/^(?:(?:This|The) (?:out-of-band )?update |It )?(?:addresses|resolves|fixes|corrects) (?:a|the) known issue\b|^\[[^\]]+ \(known issue\)\]\s*Fixed:/i.test(text))findings.push({sym:block,res:'',kind:'explicit OOB fix'});
  }
  return findings;
}

export function reviewArticle(html,row,source) {
  const result=knownSection(html,row.version);
  if(result.state==='missing section' && row.channel==='Baseline (Restart)'){
    const body=html.match(/<h[2-4]\b[^>]*>\s*Baseline Month\s*<\/h[2-4]>([\s\S]*?)(?:<\/article>|<h[2-4]\b)/i)?.[1]||'';
    for(const [,href,label] of body.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)){
      const target=new URL(href,source);
      if(target.origin==='https://support.microsoft.com' && clean(label).replace(/^KB/i,'')===row.kb.slice(2)){
        result.state='baseline referral';result.referral=target.href;break;
      }
    }
  }
  if(row.type==='OOB'){
    result.observations.push(...oobFixes(html,row.version));
    result.oobChecked=true;
  }
  return result;
}

export async function collect(previous=[],onArticle=()=>{}) {
  const rows=releaseRows((await get(feed)).html);
  // Interleave release-years so an unavailable host does not leave an entire era untouched.
  const buckets=new Map();
  for(const row of [...rows].reverse()){
    const key=`${row.version}/${row.date.slice(0,4)}`;
    if(!buckets.has(key))buckets.set(key,[]);
    buckets.get(key).push(row);
  }
  const queue=[];
  while(queue.length<rows.length)for(const bucket of buckets.values())if(bucket.length)queue.push(bucket.shift());
  let n=0;
  let blocked=false,pauses=0;
  const canonical2019=new Map();
  const cache=new Map(previous.filter(p=>p.url && ['listed','none stated'].includes(p.state) && (p.type!=='OOB'||p.oobChecked) && !p.observations?.some(o=>o.unreviewed)).map(p=>[p.url,p]));
  while(n<queue.length){
    const r=queue[n++];
    if(!r.url){r.state='no article link';continue;}
    const prior=cache.get(r.url);
    if(prior){Object.assign(r,{state:prior.state,source:prior.source,observations:prior.observations,evidenceDate:prior.evidenceDate,oobChecked:prior.oobChecked});continue;}
    if(blocked){
      const failed=previous.find(p=>p.url===r.url && p.state==='fetch failed');
      Object.assign(r,failed?{state:failed.state,error:failed.error}:{state:'deferred after access limit'});
      continue;
    }
    try{
      const direct=r.version===2019 && /\/help\/\d+$/.test(r.url) && canonical2019.get(r.kb);
      const page=await get(direct||r.url.replace(/^https:\/\/support\.microsoft\.com\/(?!en-us\/)/,'https://support.microsoft.com/en-us/'));
      Object.assign(r,{source:page.url},reviewArticle(page.html,r,page.url));
      cache.set(r.url,r);
      // The shared 1809 article navigation supplies canonical links for the release
      // table's KB redirects. Match both KB and platform, never a text search result.
      if(r.version===2019 && !canonical2019.size){
        for(const [,href] of page.html.matchAll(/href="([^"#]*\bkb\d{7}[^"#]*)"/gi)){
          const target=new URL(href,page.url);
          const match=target.pathname.match(/\/(?![^/]*\/)[^/]*\b(kb\d{7})-(?:os-build-17763-\d+|windows-10-1809(?:-|$))[^/]*$/i);
          if(match && target.origin==='https://support.microsoft.com' && target.pathname.includes('/servicing/os/windows-10/'))canonical2019.set(match[1].toUpperCase(),target.href);
        }
      }
    }catch(e){
      r.state='fetch failed';r.error=e.message;
      if(/^HTTP (403|429)$/.test(e.message)){
        if(pauses<2 && !(e.wait>180000)){
          pauses++;await new Promise(resolve=>setTimeout(resolve,Math.max(120000,e.wait||0)));
        }else blocked=true;
      }
    }
    await onArticle(r);
    await new Promise(resolve=>setTimeout(resolve,3300));
  }
  return rows;
}

// Match reviewed symptom signatures, never arbitrary KB references or Improvements bullets.
// The wording on the right is editorial; the source text stays out of the shipped data.
const rules = [
  [/UWP\) apps might not open.*device reset/i,'uwp-reset','UWP apps fail to open after a device reset'],
  [/untrusted domain using Remote Desktop.*smart card/i,'rdp-smartcard-domain','RDP smart-card sign-in fails across untrusted domains'],
  [/Japanese IME.*out of order/i,'ime-mbcs-order','Japanese IME text appears out of order in multibyte applications'],
  [/apps might render content incorrectly.*WebView2/i,'webview2-window','WebView2 content renders outside the application window'],
  [/IE mode tabs.*modal dialog/i,'ie-mode-modal','An Edge IE mode tab hangs when a site opens a modal dialog'],
  [/updates.*not be offered.*WSUS.*Windows 11, version 22H2/i,'wsus-uup-types','WSUS downloads updates but does not offer them to Windows 11 22H2 clients'],
  [/VMware ESXi.*Secure Boot enabled/i,'esxi-secure-boot','Server 2022 guests with Secure Boot fail to start on affected VMware ESXi hosts'],
  [/VMware ESXi.*PNP DETECTED FATAL ERROR/i,'esxi-pnp-stop','A Server 2022 guest stops with PNP DETECTED FATAL ERROR on VMware ESXi'],
  [/chromium-based internet browsers.*white screen/i,'chromium-white-screen','Chromium browsers open a blank white window and stop responding'],
  [/unable to change your user account profile picture/i,'account-picture-change','Changing the account profile picture can report an error'],
  [/Azure Synapse SQL Serverless Pool.*Recovery pending/i,'synapse-recovery','Azure Synapse serverless SQL databases enter Recovery pending'],
  [/Network Detection and Response \(NDR\) service/i,'defender-ndr','Microsoft 365 Defender stops reporting network detection data'],
  [/BCryptSignHash API.*STATUS_INVALID_PARAMETER/i,'bcrypt-null-padding','BCryptSignHash rejects RSA signing calls with null padding parameters'],
  [/container networking on Kubernetes/i,'kubernetes-pod-network','Windows containers on Kubernetes lose external or pod-to-pod connectivity'],
  [/SgrmBroker\.exe.*Event 7023/i,'sgrm-event-7023','System Guard Runtime Monitor Broker logs Event 7023'],
  [/restart unexpectedly.*January 11, 2022 update on domain controllers/i,'dc-restart-jan22',null,'KB5010796'],
  [/authentication failures.*May 10, 2022 update on domain controllers/i,'machine-cert-may22',null,'KB5015013'],
  [/Domain Controller \(DC\) role.*Kerberos authentication issues/i,'kerberos-nov22',null,'KB5021656'],
  [/Win32 program defaults/i,'win32-defaults','Windows ignores a new default app for some file types'],
  [/Seek Bar/i,'media-player-seek','Seeking within a media file stops working in Windows Media Player'],
  [/nvidia.*Edge.*(?:playing video|video playback)/i,'edge-nvidia-video','Video playback freezes Edge with affected NVIDIA drivers'],
  [/authenticating hotspots/i,'hotspot-auth','Third-party hotspot sign-in fails'],
  [/Access 97/i,'jet-access97','Jet cannot open Access 97 databases with long column names'],
  [/local IP address/i,'edge-local-ip','Edge cannot open sites by local IP address'],
  [/WININET\.DLL|Internet Explorer 11 may have authentication issues/i,'wininet-shared-logon','Shared concurrent logons disrupt IE credentials and cached pages'],
  [/MSXML6/i,'msxml6-node','MSXML6 exceptions freeze applications and Group Policy Editor'],
  [/STATUS_BAD_IMPERSONATION_LEVEL/i,'csv-rename','Rename on a cluster shared volume fails with 0xC00000A5'],
  [/Japanese era name/i,'japanese-era','Date parsing rejects the Japanese era abbreviation'],
  [/images with a backslash/i,'ie-relative-images','IE omits images whose relative paths use backslashes'],
  [/Access 95/i,'jet-access95','Applications using Access 95 databases stop unexpectedly'],
  [/Error 1309/i,'msi-1309','MSI installation or removal reports error 1309'],
  [/PatBlt/i,'patblt-wmf','Embedded Windows Metafile objects render with incorrect colors'],
  [/desktop gaming/i,'game-input','Games show graphics slowdowns and mouse lag'],
  [/multiple audio devices/i,'audio-routing','Apps route sound to the wrong output on multi-device systems'],
  [/Custom URI Schemes/i,'ie-uri-handlers','Custom protocol links in IE fail to open their target apps'],
  [/issues using the Preboot/i,'wds-pxe-variable','WDS clients cannot PXE boot with Variable Window Extension'],
  [/print from Microsoft Edge/i,'uwp-print','Printing from Edge or UWP apps fails or gives unexpected results'],
  [/end-user-defined characters/i,'eudc-startup','Enabling per-font custom characters triggers a startup stop error'],
  [/ArcaBit/i,'arcabit-startup','ArcaBit startup hang report was withdrawn for version 1809'],
  [/PSFX_E_MATCHING_COMPONENT_NOT_FOUND/i,'language-pack-psfx','Asian language packs can leave updates failing with 0x800f0982'],
  [/Zone transfers/i,'dns-zone-tcp','Secondary DNS servers fail to receive zone transfers over TCP'],
  [/MS PGothic/i,'excel-gothic','Japanese Gothic fonts change text and cell widths in Excel'],
  [/KB4494441 installed twice/i,'double-install','Update history shows two installations of KB4494441'],
  [/gov\.uk/i,'gov-uk-hsts','Some UK government sites without HSTS become unreachable'],
  [/Custom Views/i,'mmc-event-views','Event Viewer crashes when opening or editing a custom view'],
  [/black screen during the first logon/i,'first-logon-black','The first sign-in after patching opens a black screen'],
  [/Storage Area Network.*iSCSI/i,'iscsi-san','iSCSI initiators lose connectivity to SAN targets'],
  [/PXE.*System Center Configuration Manager/i,'wds-pxe-image','WDS and SCCM boot images fail during PXE startup'],
  [/NetQueryDisplayInformation/i,'directory-pagination','WinNT directory queries omit entries after the first results page'],
  [/Mixed Reality Portal/i,'mixed-reality-15','Mixed Reality Portal exits or displays error 15-5'],
  [/jscript\.dll/i,'jscript-print','Print processing stops in applications and drivers that use JScript'],
  [/OOBE.*Input Method/i,'oobe-ime','An IME blocks local account creation during initial setup'],
  [/SQL Server linked server quer/i,'sql-linked-connections'],
  [/0x80041008|licensing commands might fail/i,'slmgr-invalid-parameter'],
  [/WSUS.*error details|error details.*WSUS/i,'wsus-sync-error-details'],
  [/MapiExceptionMdbOffline|Exchange.*Outbox/i,'exchange-owa-outbox'],
  [/USB Audio Class 1\.0/i,'usb-audio-code-10'],
  [/ERROR_BAD_PATHNAME|WUSA.*network share/i,'wusa-network-share'],
  [/Privileged Access Management.*forest|forest.*Privileged Access Management/i,'pam-dc-restart'],
  [/files from cloud-backed storage|OneDrive.*PST|cloud-backed storage/i,'cloud-storage-app-hang'],
  [/Windows App.*credentials|credential.*Azure Virtual Desktop|remote desktop.*credential prompts/i,'windows-app-credentials'],
  [/Secure Launch.*Virtual Secure Mode|Secure Launch.*hibernat/i,'vsm-shutdown-restart'],
  [/Message Queuing|MSMQ/i,'msmq-december-permissions'],
  [/IIS.*HTTP\.sys|HTTP\.sys.*IIS/i,'iis-http-sys-correction'],
  [/DirSync/i,'dirsync-large-groups'],
  [/Remote Desktop Services might stop responding after September|Remote Desktop Services \(known issue\).*September 2026/i,'rds-september-update'],
  [/recycle bin.*internal file ?name/i,'recycle-bin-internal-name'],
  [/unrecommended BitLocker Group Policy|BitLocker.*incompatible Group Policy/i,'bitlocker-policy-recovery','BitLocker prompts for a recovery key with an incompatible boot policy'],
  [/Warnings related to Remote Desktop|Remote Desktop security warnings might not display/i,'rdp-warning','Remote Desktop displays an unreadable connection warning'],
  [/Office applications might fail to open from certain third-party/i,'office-third-party-launch','Launching Office files from another application fails'],
  [/OneDrive shortcut in File Explorer/i,'onedrive-admin-shortcut','The OneDrive shortcut in elevated File Explorer does not open'],
  [/FixedDrivesEncryptionType/i,'mdm-bitlocker-report','MDM shows error 65000 for a BitLocker encryption policy'],
  [/OpenSSH.*service fails to start/i,'openssh-service','OpenSSH does not start automatically after patching'],
  [/RemoteApp sessions might fail to start on Azure Virtual Desktop/i,'avd-remoteapp-launch','Published RemoteApps do not launch in Azure Virtual Desktop'],
  [/Cluster Network Driver is not found/i,'cluster-pnp-start','Cluster Service fails to find its network driver after restart'],
  [/Customer Support Volume License Key/i,'kms-csvlk','New CSVLK on a KMS host fails to activate LTSC clients'],
  [/Remote Desktop to reach the server.*stop responding/i,'rdp-black-2021','A Windows Server host slows down or stops accepting Remote Desktop sessions'],
  [/recent emails might not appear in search results/i,'outlook-local-search','Recent Outlook messages disappear from local search results'],
  [/Defender for Endpoint.*Server Core/i,'defender-core-start','Defender for Endpoint fails to run on Server Core'],
  [/CVE-2019-1318.*Extended Master Secret/i,'tls-ems','Legacy TLS endpoints fail to connect after session-resumption hardening'],
  [/Defender Advanced Threat Protection.*0xc0000409/i,'defender-atp-report','Defender ATP stops reporting events when MsSense.exe fails'],
  [/CVE-2020-17049/i,'kerberos-ticket-renewal','Domain controllers reject Kerberos authentication or ticket renewal'],
  [/RPC_S_CANNOT_SUPPORT.*ERROR_INVALID_PRINTER_NAME/i,'print-rpc-client','Clients receive RPC or printer-name errors connecting to shared printers'],
  [/S4u2self/i,'kerberos-s4u2self','Kerberos protocol transition fails with S4U2Self evidence tickets'],
  [/MSI.*repairing or updating apps/i,'msi-repair','MSI repair or update leaves some applications unable to start'],
  [/Remote Procedure Call over HTTP.*Remote Desktop Gateway/i,'rdg-rpc-http','Remote Desktop Gateway drops connections using legacy RPC over HTTP'],
  [/high CPU usage.*Cryptographic Services/i,'cryptsvc-high-cpu','Cryptographic Services consumes CPU on some Server 2019 hosts'],
  [/SBAT self-check failed/i,'sbat-linux','Secure Boot rejects the Linux loader on a dual-boot system'],
  [/Jordanian government|daylight saving time.*Jordan/i,'jordan-dst','Jordan’s permanent UTC+3 change leaves scheduling and clock offsets incorrect'],
  [/printers using Internet Printing Protocol/i,'ipp-printer-install','New IPP printer installations do not finish'],
  [/NERR_AccountReuseBlockedByPolicy/i,'domain-account-reuse','Domain join rejects an existing computer account with error 0xaac'],
  [/some types of SSL.*TLS.*handshake failures/i,'tls-partial-record','TLS handshakes fail for some connections using partial records'],
  [/November 8, 2022.*Domain Controller role.*Kerberos/i,'kerberos-nov22','Kerberos authentication fails across domains after the November 2022 DC update'],
  [/unable to reconnect to Direct ?Access/i,'directaccess-reconnect','DirectAccess cannot reconnect after a network interruption'],
  [/LSASS.*(?:KB5035849|March 12, 2024|cloud-based Active Directory Domain Controllers.*Kerberos)|(?:KB5035849|March 12, 2024).*LSASS/i,'lsass-leak-2024','Kerberos requests exhaust LSASS memory on domain controllers in March 2024'],
  [/Local Security Authority Subsystem Service.*LSASS/i,'lsass-leak-2024',null,'KB5037425'],
  [/domain controllers.*memory leak.*LSASS/i,'lsass-leak-2022','LSASS memory use grows on patched domain controllers in late 2022'],
  [/ODBC.*sqlsrv32\.dll/i,'odbc-sqlsrv32','Legacy ODBC SQL Server connections fail with protocol errors'],
  [/Hyper-V hosts managed by SDN configured/i,'vmm-sdn-nic','VMM cannot attach a new VM network adapter on an SDN-managed Hyper-V host'],
  [/July 9, 2024.*BitLocker recovery/i,'bitlocker-jul24','The July 2024 update prompts for BitLocker recovery on startup'],
  [/schema master.*duplicate entries in attributes/i,'ad-schema-duplicates','Duplicate schema attribute values interrupt AD replication on Server 2025'],
  [/third-party driver.*verify the publisher/i,'driver-catalog-signature','Windows refuses a vendor driver whose catalog fails signature validation'],
  [/Input Method Editor.*high CPU usage/i,'ime-cpu','Chinese input methods hang or consume CPU with a nondefault keyboard service configuration'],
  [/print spooler service may intermittently.*print job/i,'print-spooler-2019','Spooler failures cancel print jobs and can close the application'],
  [/Domain Controller.*Kerberos authentication issues/i,'kerberos-nov22',null,'KB5021655'],
  [/0x80704006/i,'edge-blocked-port','Legacy Edge cannot open a site on certain nonstandard ports'],
  [/multi-tenant RRAS gateways.*lose connectivity/i,'sdn-rras-gateway','Server 2019 gateway VMs lose access to external networks'],
  [/network printer for the first time.*printer drivers/i,'print-http-driver','Initial connection to a shared printer fails to download its driver'],
  [/printing properties defined on that server/i,'print-server-properties','Clients ignore custom printer properties distributed by a print server'],
  [/administrative credentials every time you attempt to print/i,'print-time-zone-prompt','Printing prompts for administrator credentials across time zones'],
  [/Chilean government/i,'chile-dst','Chile’s revised 2022 DST date leaves clocks and scheduled events an hour off'],
  [/file copies using Group Policy Preferences/i,'gpp-file-copy','Group Policy Preferences creates empty files or shortcuts'],
  [/kiosk device profiles.*auto log on/i,'autopilot-kiosk','A kiosk waits at sign-in after Autopilot rather than logging on automatically'],
  [/0x800f0982.*English \(United States\) language pack|known issue.*English \(United States\) language pack/i,'may24-language-install','The May 2024 update fails during installation on Server 2019'],
  [/change in language for context menus/i,'context-menu-language','Menus or dialog buttons switch to English on a localized installation'],
  [/USB.*(?:keyboard|mouse).*Windows Recovery Environment/i,'winre-usb-input','USB keyboards and mice stop responding inside Windows Recovery Environment'],
  [/OpenEncryptedFileRaw/i,'efs-raw-2008','EFS backups using the raw file API fail with a Server 2008 SP2 endpoint'],
  [/VPN connection failures.*April 9, 2024/i,'vpn-apr24','VPN connections fail after the April 2024 security update'],
  [/increase in NTLM authentication traffic/i,'dc-ntlm-traffic','NTLM authentication traffic spikes on domain controllers'],
  [/SMBv1.*NetBIOS over TCP/i,'smb1-netbt','SMBv1 file shares cannot be reached over NetBIOS on TCP/IP'],
  [/MIT Kerberos realms/i,'mit-kerberos-boot','Hosts in an AD domain using MIT Kerberos realms fail to boot or restart repeatedly'],
  [/Visual Basic 6.*VBScript/i,'vb-procedure-call','Legacy Visual Basic programs and scripts fail with an invalid procedure call'],
  [/32-bit versions of Windows.*unable to open Microsoft Edge/i,'edge-x86-launch','Edge fails to launch on 32-bit Windows, not on Server 2019'],
  [/Citrix Session Recording Agent/i,'citrix-recording-agent','Citrix Session Recording Agent 2411 prevents Windows update installation'],
  [/PSDirect connections failing|PowerShell Direct.*hotpatch/i,'psdirect-hotpatch','PowerShell Direct cannot connect between a host and guest on mismatched hotpatch levels'],
  [/Window-Eyes/i,'window-eyes-reader','The Window-Eyes screen reader displays errors or loses features'],
  [/LSASS.*c0000008/i,'lsass-c0000008','An LSASS failure with c0000008 forces a system restart'],
  [/RFC 4556.*smart card/i,'piv-device-auth','Smart-card authentication stops working on some printers and scanners'],
  [/Desired State Configuration.*PSCredential/i,'dsc-credential','PowerShell DSC fails to decrypt a credential on the target node'],
  [/User Account Control.*MSI repair/i,'msi-repair-uac','An application unexpectedly requests elevation for an MSI repair'],
  [/Japanese characters.*PowerShell/i,'powershell-japanese','Japanese text is garbled in the Server 2019 PowerShell console'],
  [/Wi-Fi hotspot feature.*host device/i,'hotspot-host-disconnect','The hotspot host loses Internet access when a client connects'],
  [/Routing and Remote Access Service.*direct internet traffic/i,'rras-forwarding','A Routing and Remote Access server stops forwarding Internet traffic'],
  [/Audit Logon\/Logoff events.*might not show as enabled/i,'audit-policy-display','The local policy editor displays active logon auditing as disabled'],
  [/certain printers might fail to print.*spooler/i,'print-spooler-2020','The June 2020 update leaves some printers without output'],
  [/Default Search Provider.*malformed/i,'ie-search-provider','IE11 does not start with a missing or invalid default search provider'],
  [/apps accessing event logs on remote devices/i,'legacy-remote-event-log','Remote event-log access fails between differently patched machines'],
  [/\.NET Framework.*Forest Trust Information/i,'dotnet-forest-trust','A .NET application fails while reading or changing AD forest trust information'],
  [/recovery discs.*Backup and Restore/i,'recovery-disc-boot','Recovery media made by Backup and Restore fails to boot'],
  [/Event ID 40.*Group Policy/i,'gpo-event40','Policy refresh logs Event 40 when applying event-log settings'],
  [/machine certificate authentication failures/i,'machine-cert-may22','Machine certificate authentication fails after patching domain controllers in May 2022'],
  [/authenticat.*May 10, 2022 update on domain controllers/i,'machine-cert-may22',null,'KB5015018'],
  [/USB 1\.0 audio driver based DAC/i,'usb-dac-jan25','A USB digital-to-analog converter stops playing sound after the January 2025 update'],
  [/Noto fonts|Noto CJK fonts/i,'noto-cjk','CJK text looks blurry at 100% scaling in Chromium browsers'],
  [/DHCP Server service might intermittently stop responding/i,'dhcp-renewal','A DHCP server stops responding and clients cannot renew leases'],
  [/Print to PDF might not work|Microsoft Print to PDF functionality/i,'print-to-pdf','The Microsoft Print to PDF printer disappears or cannot be enabled'],
  [/Azure VM with Trusted Launch disabled|Generation 2 Azure Virtual Machines.*Trusted Launch disabled/i,'azure-vbs-boot','A Generation 2 Azure VM fails to boot with registry-enforced VBS and Trusted Launch off'],
  [/Microsoft Changjie Input Method Editor|Changjie IME.*Traditional Chinese/i,'changjie-composition','The Changjie IME loses word selection or spacebar input during composition'],
  [/issues when using Windows Server container images/i,'container-images-feb20','Microsoft flags compatibility issues with the February 2020 Server container images'],
  [/Network Connectivity Status Indicator/i,'proxy-ncsi','Windows reports limited Internet access while using a proxy or VPN'],
  [/purchase a Windows 10 Pro Education device/i,'education-edition','Some Windows 10 Pro Education devices receive the Education edition instead'],
  [/Windows Server containers.*32-bit applications/i,'container-32bit','32-bit processes misbehave in Windows Server containers after the March 2020 updates'],
  [/install apps published using a Group Policy Object/i,'gpo-msi-install','Group Policy cannot deploy published MSI applications to domain members'],
  [/DNS stub zones might not load/i,'dns-stub-zones','A DNS server fails to load stub zones and cannot resolve names through them'],
  [/Remote Desktop sessions freezing shortly after connection/i,'rdp-input-feb25','Remote Desktop loses keyboard and mouse input shortly after connection'],
  [/Windows Hello.*Push button reset|Windows Hello.*Reset this PC/i,'hello-after-reset','Windows Hello stops signing in after a local reset that keeps the user’s files'],
  [/Cluster Service.*Event ID 7031.*BitLocker/i,'cluster-csv-bitlocker','BitLocker-protected cluster shared volumes trigger Cluster Service restarts'],
  [/0x800F0983.*0x80073712/i,'servicing-errors-apr26','The April 2026 security update fails to install with component-store errors'],
  [/APC_INDEX_MISMATCH/i,'print-bsod-mar21','Printing triggers a blue screen with APC_INDEX_MISMATCH'],
  [/March 9, 2021.*unexpected results when printing/i,'print-graphics-mar21','Printed documents contain black boxes, missing barcodes or incorrect layout'],
  [/IP Security \(IPSEC\) connections.*Vendor ID/i,'ipsec-vendor-id','IPsec connections carrying a vendor ID fail, including some L2TP VPNs'],
  [/Lsass\.exe error.*Shadow Principals/i,'dc-restart-jan22','Domain controllers restart following an LSASS error in January 2022'],
  [/restart unexpectedly.*January 11, 2022 update on domain controllers/i,'dc-restart-jan22',null,'KB5010791'],
  [/Azure Arc Setup wizard/i,'arc-setup-wizard','Azure Arc Setup hangs when opened from Start or the taskbar'],
  [/65 seconds.*UDP-based connections|RDP client connecting to older servers/i,'rdp-client-udp','RDP client disconnects after about 65 seconds when using UDP to older servers'],
];

// A date-labelled fix link may contain the KB only in its target. Do not collect
// arbitrary references: a workaround may cite an SSU, guidance, or an older update.
function references(html) {
  return clean(html.replace(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi,(_,url,label)=>{
    const kb = url.match(/\bkb(\d{6,8})\b|\/help\/(\d{6,8})\b/i);
    return kb && !/KB\d+/i.test(clean(label))?`${clean(label)} KB${kb[1]||kb[2]}`:label;
  }));
}
const digest = s=>createHash('sha256').update(s).digest('hex').slice(0,16);
export function classify({sym,res,kind},row,index) {
  const tab=(html,name)=>html.match(new RegExp(`<section\\b[^>]*data-tab="${name}"[^>]*>([\\s\\S]*?)<\\/section>`,'i'))?.[1];
  const tabSymptoms=tab(sym,'symptom');
  if(tabSymptoms){res=tab(sym,'workaround')||tab(sym,'resolution')||res;sym=tabSymptoms;}
  const symptom=references(sym);
  const rule=rules.find(([re,,,kb])=>(!kb||kb===row.kb)&&re.test(symptom));
  if(!rule)return {unreviewed:digest(symptom),...(kind?{kind}:{})};
  const [,id]=rule, fixText=references(res);
  const kbInVersion=kb=>index.some(r=>r.version===row.version && r.kb===kb);
  const fixed=fixText.match(/\bthis (?:issue|problem) (?:is|was|has been) (?:addressed|resolved|fixed)\s+(?:(?:in|by|with)\s+)?(?:out-of-band update\s+|(?:windows(?: server (?:2019|2025))?\s+)?updates? released (?:on (?:and after )?)?[A-Za-z]+ \d{1,2}, \d{4}(?:[,:]?\s+\(?(?:and later|such as|for example))?[,:]?\s+)?\(?\s*(KB\d{6,8})\b/i);
  const platformFix=/this issue (?:was|is) (?:addressed|resolved) in out-of-band updates/i.test(fixText)
    && fixText.match(new RegExp(`Windows Server ${row.version}:\\s*(KB\\d{6,8})\\b`,'i'))?.[1];
  const audioStages=id==='usb-audio-code-10' && fixText.match(/8-channel or 3D audio modes are addressed in the out-of-band.*?\b(KB\d{7})\b.{0,12}The remaining symptoms are addressed in\s*\(?\s*(KB\d{7})/i);
  const origin=symptom.match(/\bafter (?:you |they )?install(?:ing)?\s+(?:(?:the |a )?[^.();]{0,80}\bupdate\s*\(\s*)?(KB\d{6,8})\b/i)?.[1]?.toUpperCase();
  const stagedFix=id==='sbat-linux' && fixText.match(/\b(KB5043050|KB5042881)\b.{0,80}do not contain the settings/i)?.[1];
  const fix=kind==='explicit OOB fix'?row.kb:(fixed?.[1]||platformFix||audioStages?.[2]||stagedFix||fixText.match(/Microsoft has addressed this issue in (KB\d{7})\b/i)?.[1]||'').toUpperCase();
  const partialFix=audioStages?.[1]?.toUpperCase();
  let externalFix;
  if(fix && !index.some(r=>r.kb===fix) && /\/(?:windows-server\/|hotpatch\/windows-server-2025\/)/i.test(row.source||'')){
    for(const [,href,label] of res.matchAll(/<a\b[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/gi)){
      if(!new RegExp(`\\b${fix}\\b`,'i').test(clean(label)))continue;
      const target=new URL(href,row.source);
      if(target.origin==='https://support.microsoft.com'){externalFix=target.href;break;}
    }
  }
  const guidance=({'domain-account-reuse':'KB5020276','cluster-pnp-start':'KB5003571','tls-ems':'KB4528489','eudc-startup':'KB4496149','container-images-feb20':'KB4542617'})[id];
  const terms=[...new Set(symptom.match(/\b(?:0x[\da-fA-F]{5,16}|(?:STATUS|ERROR|PSFX|RPC|SEC)_[A-Z_]{3,70}|[a-zA-Z][\w-]{1,40}\.(?:dll|exe|sys)|Event ID \d{1,6})\b/g)||[])].slice(0,8);
  const rollback=/\bthis issue (?:is|was|has been) (?:resolved|addressed) (?:with|using|by) (?:a )?Known Issue Rollback/i.test(fixText);
  return {id,...(kind?{kind}:{}),...(origin && kbInVersion(origin)?{origin}:{}),...(fix && (kbInVersion(fix)||externalFix)?{fix}:{}),...(partialFix&&kbInVersion(partialFix)?{partialFix,partialScope:'8-channel or 3D audio modes only'}:{}),...(externalFix?{externalFix}:{}),...(guidance && fixText.includes(guidance)?{guidance}:{}),...(rollback?{resolution:'Known Issue Rollback'}:{}),...(terms.length?{terms}:{})};
}

const notes={
  'edge-nvidia-video':{resolution:'NVIDIA released a corrected display driver.',status:'Resolved'},
  'arcabit-startup':{resolution:'The vendor ruled out version 1809; this was not a fixing Windows update.',status:'Not affected'},
  'language-pack-psfx':{action:'The fixing update prevents new failures. Already affected installations need the repair steps in the article.'},
  'double-install':{action:'Allow the intermediate installations and restarts to finish. Microsoft does not require corrective action.'},
  'csv-rename':{action:'Run the file operation with administrator rights or from a node that does not own the CSV. The historical workaround is not proof of a current defect.'},
  'sbat-linux':{action:'The September update for each release stopped applying the problematic August setting. For later hardening and recovery guidance, consult the servicing article for the affected system.'},
  'driver-catalog-signature':{cause:'Intentional security change',action:'Ask the driver publisher for a corrected catalog. The article describes stricter validation, not a Windows patch to bypass it.'},
  'domain-account-reuse':{cause:'Intentional security change',action:'Review the restrictions on reusing existing AD computer objects in KB5020276. That KB is guidance, not a fixing update.'},
  'tls-ems':{cause:'Intentional security change',action:'Review endpoint compatibility with Extended Master Secret and Microsoft’s KB4528489 guidance. This guidance is not an update restoring legacy TLS behavior.'},
  'ime-cpu':{action:'Microsoft’s documented recovery is to restore the Touch Keyboard and Handwriting Panel Service startup type to Manual.',resolution:'Service configuration',status:'Resolved'},
  'efs-raw-2008':{cause:'Intentional security change',action:'The affected backup path involves Server 2008 SP2 as one endpoint. Microsoft describes this as expected after security hardening; consult the backup software vendor rather than treating guidance as a patch.'},
  'edge-x86-launch':{status:'Not affected',action:'This shared KB limits the symptom to 32-bit Windows. Edge Stable 103.0.1264.62 corrected the client issue; it is not a Server 2019 OS fix.'},
  'citrix-recording-agent':{status:'Resolved',resolution:'Citrix Session Recording Agent 2503',action:'Citrix corrected the incompatibility in SRA 2503. This was a vendor application fix, not a Windows cumulative update.'},
  'dotnet-forest-trust':{status:'Resolved',resolution:'Framework-specific OOB updates',action:'For .NET Framework 4.8 use KB5011258 on Server 2022 or KB5011257 on Server 2019. Server 2019 with 4.7.2 uses KB5011259. These are framework patches, not OS cumulative updates.'},
  'account-picture-change':{action:'Microsoft later assessed the impact on this version as very limited or nonexistent; the article does not identify a fixing update.'},
  'legacy-remote-event-log':{cause:'Intentional security change',status:'Resolved',resolution:'Update both endpoints',action:'Microsoft attributes this to ETW hardening. Both the querying computer and the remote machine need the June 8, 2021 updates or later.'},
  'noto-cjk':{action:'Microsoft shared its findings with Google. The reviewed KB does not identify a fixing Windows update; the historical listing is not a current outage advisory.'},
  'education-edition':{status:'Not affected',action:'This shared 1809 article describes Windows 10 education editions, not a change to Windows Server licensing.'},
  'rdp-client-udp':{role:'RDP client (not host)',action:'Microsoft describes Server 2025 as affected only when acting as the client. Check the connecting device, not the older RDS server; the article names KB5053656 and a managed-device rollback option.'},
};

const symptoms={
  'uwp-reset':'After a device reset, including one initiated through MDM, installed Universal Windows Platform apps may no longer launch.',
  'rdp-smartcard-domain':'A Remote Desktop connection to an untrusted domain rejects smart-card credentials.',
  'ime-mbcs-order':'In an application using a multibyte character set, Japanese IME input can appear out of sequence or the cursor can jump.',
  'webview2-window':'Apps that embed WebView2 may draw local or downloaded content outside the window.',
  'ie-mode-modal':'In Microsoft Edge, a site running in Internet Explorer mode can stop responding when it opens a dialog requiring user input.',
  'wsus-uup-types':'Windows 11 22H2 updates download to the WSUS server but do not reach clients. Microsoft points to the file types needed for on-premises Unified Update Platform delivery.',
  'esxi-secure-boot':'With Secure Boot enabled, a Server 2022 guest on an affected ESXi version can fail to boot after the February 2023 update.',
  'esxi-pnp-stop':'A Server 2022 virtual machine on ESXi can show a blue screen with PNP DETECTED FATAL ERROR during startup after the October 2023 update.',
  'chromium-white-screen':'After KB5034129 a Chromium-based browser such as Edge can open to a white screen and hang.',
  'account-picture-change':'Settings may report an error when changing the user profile picture.',
  'synapse-recovery':'Some Azure Synapse serverless SQL databases remain in Recovery pending. The article highlights environments using customer-managed keys.',
  'defender-ndr':'Network Detection and Response may stop sending network telemetry to Microsoft 365 Defender.',
  'bcrypt-null-padding':'An RSA signature request to BCryptSignHash can return STATUS_INVALID_PARAMETER when the caller passes null padding parameters.',
  'kubernetes-pod-network':'Windows Server containers on Kubernetes may fail to communicate with other pods or reach external networks.',
  'sgrm-event-7023':'Event Viewer can log System event 7023 for SgrmBroker.exe after the January 2025 update.',
  'win32-defaults':'Choosing a desktop app in Open With or Settings may leave the old file association in place.',
  'media-player-seek':'Playback continues, but dragging the position control has no effect for some files.',
  'edge-nvidia-video':'Video playback is the trigger; Microsoft links the browser hang to a display driver.',
  'hotspot-auth':'A third-party hotspot application cannot complete network authentication.',
  'jet-access97':'The affected Jet database has at least one column name longer than 32 characters.',
  'edge-local-ip':'Pages addressed by a local IP may not load, even when other sites are reachable.',
  'wininet-shared-logon':'Concurrent RDP or Terminal Services logons using the same account can encounter repeated credential prompts or missing cached content.',
  'msxml6-node':'An exception during XML node manipulation can leave an app unresponsive. Editing IE Group Policy Preferences is one reported trigger.',
  'csv-rename':'A non-elevated process on the volume owner node cannot perform certain file or directory operations.',
  'japanese-era':'A date parser does not recognize the first character of the era name as its shorthand.',
  'ie-relative-images':'A backslash rather than a forward slash in an image’s relative URL can prevent IE from displaying it.',
  'jet-access95':'A program working with a legacy Access 95 file through Jet can close unexpectedly.',
  'msi-1309':'Windows Installer may report the error while applying or removing an MSI package or MSP patch.',
  'patblt-wmf':'A worksheet pasted into Word can display incorrect cell backgrounds when the OLE server draws the metafile.',
  'game-input':'The shared article describes a client gaming symptom involving both mouse responsiveness and rendering.',
  'audio-routing':'Applications offering their own output selector may not route sound as selected when several audio endpoints are present.',
  'ie-uri-handlers':'An intranet or trusted-site link using a registered application protocol may do nothing.',
  'wds-pxe-variable':'A PXE client fails while retrieving its WDS boot image when the server uses Variable Window Extension.',
  'uwp-print':'The print path used by Edge and Universal Windows Platform applications may fail before producing the document.',
  'eudc-startup':'A machine with custom characters configured per font may blue-screen at boot.',
  'arcabit-startup':'Microsoft recorded a vendor correction to an earlier antivirus compatibility report.',
  'language-pack-psfx':'The component servicing failure affects systems on which certain East Asian language packs have been installed.',
  'dns-zone-tcp':'The affected operation is a TCP zone transfer between primary and secondary DNS servers.',
  'excel-gothic':'Excel text or cells can change width when formatted with MS UI Gothic or MS PGothic.',
  'double-install':'The machine may download the same update more than once and require an additional restart.',
  'gov-uk-hsts':'Browser access fails on certain gov.uk sites after the May 2019 update.',
  'mmc-event-views':'The MMC snap-in fails when a user creates, expands or opens a saved Event Viewer view.',
  'first-logon-black':'On a subset of systems, the desktop remains black on the first post-update sign-in.',
  'iscsi-san':'A server using iSCSI may be unable to reconnect to networked block storage.',
  'wds-pxe-image':'The affected provisioning path uses PXE images from Windows Deployment Services or Configuration Manager.',
  'directory-pagination':'Code calling NetQueryDisplayInformation or its WinNT provider equivalent may receive only the initial page.',
  'mixed-reality-15':'The shared servicing article describes a Windows Mixed Reality client problem; it does not establish server impact.',
  'jscript-print':'Print jobs that invoke the Windows scripting engine through an application or driver can fail.',
  'oobe-ime':'Typing with an input method editor can prevent creation of the initial local user.',
  'bitlocker-policy-recovery':'Microsoft associates restart-time recovery prompts with a specific, unsupported combination of BitLocker policy settings.',
  'rdp-warning':'The connection warning generated when opening an RDP file may not be displayed correctly.',
  'office-third-party-launch':'A third-party application may fail to start the Microsoft Office program needed for a document.',
  'onedrive-admin-shortcut':'The navigation shortcut fails in File Explorer running with administrator privileges.',
  'mdm-bitlocker-report':'The CSP reports a policy error to device management; this is not evidence that the drive failed to encrypt.',
  'openssh-service':'After a restart, sshd is not listening. The service failure may leave little diagnostic information.',
  'avd-remoteapp-launch':'The affected workload is a published application in an Azure Virtual Desktop session.',
  'cluster-pnp-start':'At startup, the cluster network driver may not yet be available after a Plug and Play driver change.',
  'kms-csvlk':'Activation requests from Windows 10 Enterprise LTSC clients fail against a server using the affected volume key.',
  'rdp-black-2021':'The remote host may eventually stop responding; users can see a black screen or unusually slow logons.',
  'outlook-local-search':'Messages stored in PST or OST files can be missing from desktop Outlook search results.',
  'defender-core-start':'Microsoft distinguishes affected Server Core installations from Windows 10 clients.',
  'ime-cpu':'The Chinese Simplified and Traditional input methods can freeze when the keyboard service startup setting has been changed.',
  'print-spooler-2019':'Intermittent spooler errors can cancel a document mid-job and surface as an RPC error in printing software.',
  'tls-ems':'A TLS peer that lacks Extended Master Secret support can fail to resume a protected session.',
  'defender-atp-report':'The endpoint sensor can exit with 0xc0000409 and stop sending telemetry. This is distinct from Defender Antivirus.',
  'edge-blocked-port':'Edge Legacy shows 0x80704006 when a site uses certain ports blocked by its fetch rules.',
  'driver-catalog-signature':'The installer cannot validate the publisher, even though the package contains a catalog.',
  'kerberos-ticket-renewal':'The failure affects writable and read-only domain controllers after the November 2020 Kerberos change.',
  'sdn-rras-gateway':'External gateway connectivity breaks in the guest. The provider identifies gateway VMs, not Hyper-V hosts or load balancer VMs.',
  'print-http-driver':'A first-time client connection to a network printer can fail to install its drivers; existing installations may still print.',
  'ipp-printer-install':'Clients with the IPP printer already installed can continue printing. The failure occurs during setup.',
  'print-server-properties':'A print job can succeed but omit server-side defaults such as duplex printing.',
  'print-time-zone-prompt':'The repeated elevation prompt occurs when the client and print server operate in different time zones.',
  'print-rpc-client':'A connection to a shared printer can fail with RPC_S_CANNOT_SUPPORT, ERROR_INVALID_LEVEL or ERROR_INVALID_PRINTER_NAME.',
  'kerberos-s4u2self':'The failure occurs on services that use an evidence ticket for Kerberos protocol transition.',
  'msi-repair':'An affected application, including some Kaspersky products, can stop launching after Windows Installer attempts a repair.',
  'chile-dst':'Scheduling, authentication and timestamp comparisons can use the wrong local offset during the revised transition week.',
  'gpp-file-copy':'Preferences under User Configuration can create a zero-byte destination instead of copying the intended file.',
  'jordan-dst':'Systems that still expect Jordan to change clocks can disagree with the country’s UTC+3 local time.',
  'domain-account-reuse':'The computer object already exists in Active Directory, but policy does not permit the join operation to reuse it.',
  'tls-partial-record':'Some applications fail during TLS negotiation when complete records and a short partial record share an input buffer.',
  'kerberos-nov22':'Domain sign-in, service accounts, shares and AD FS can be affected. Microsoft directs the fix to domain controllers.',
  'directaccess-reconnect':'A network interruption or Wi-Fi change can leave DirectAccess offline; the KB distinguishes this from other VPN solutions.',
  'lsass-leak-2022':'Memory grows with uptime on a domain controller and can eventually leave it unresponsive.',
  'lsass-leak-2024':'Domain controllers can exhaust memory while handling Kerberos authentication after the March 2024 update.',
  'odbc-sqlsrv32':'Applications using the older sqlsrv32.dll driver can report a TDS or other protocol error while connecting to SQL Server.',
  'vmm-sdn-nic':'Creating a VM or joining a new adapter to the VM network fails in VMM; the affected workflow involves software-defined networking.',
  'autopilot-kiosk':'Provisioning finishes, but the device remains at the credentials prompt. This is a kiosk deployment symptom in the shared KB.',
  'may24-language-install':'Setup can return 0x800f0982 without the US English pack or 0x80004005 even when that pack is installed.',
  'context-menu-language':'Localized Windows apps can show English context menu or dialog text and unexpected font sizes.',
  'bitlocker-jul24':'An encrypted device can enter recovery at boot and ask for its recovery key.',
  'rdg-rpc-http':'Connections through an RD Gateway may disconnect periodically when they use RPC over HTTP.',
  'cryptsvc-high-cpu':'Affected machines can stall during antivirus scans involving the cryptographic service’s files.',
  'sbat-linux':'A dual-boot machine may start Windows but reject the Linux shim with an SBAT verification error.',
  'ad-schema-duplicates':'A Server 2025 schema master can admit repeated values in multivalued schema attributes, interfering with replication.',
  'winre-usb-input':'Input works in the normal OS, but USB devices do not respond when selecting recovery options.',
  'efs-raw-2008':'Backup software can no longer use OpenEncryptedFileRaw to exchange encrypted files with a Server 2008 SP2 system.',
  'vpn-apr24':'An existing VPN connection can stop establishing after installation of the April 9 security update.',
  'dc-ntlm-traffic':'Environments with high NTLM volume and relatively few primary domain controllers can see a sharp traffic increase.',
  'smb1-netbt':'Legacy file and folder access over NetBT can fail if either endpoint has the September 2025 update.',
  'mit-kerberos-boot':'Both domain controllers and member computers can enter the restart loop in an affected domain.',
  'vb-procedure-call':'The failure affects VB6 applications, VBA macros and VBScript when they encounter the affected call.',
  'edge-x86-launch':'The shared update article reports an Edge startup failure on the 32-bit client platform only.',
  'citrix-recording-agent':'The machine may apply the January security update and then revert it when Citrix SRA 2411 is present.',
  'psdirect-hotpatch':'PowerShell Direct sessions can fail when the Hyper-V host and guest are not both up to the required baseline.',
  'window-eyes-reader':'Opening or operating Window-Eyes can fail. The KB distinguishes this from the vendor’s JAWS screen reader.',
  'lsass-c0000008':'The critical-process error identifies lsass.exe and forces Windows to restart.',
  'piv-device-auth':'Noncompliant multifunction devices can fail when printing or scanning with smart-card credentials.',
  'dsc-credential':'The protected credential fails on the destination node even though the DSC configuration contains a password.',
  'msi-repair-uac':'Opening an application can trigger an installer repair and an unexpected administrator credential prompt.',
  'powershell-japanese':'The console encoding on Japanese installations changes unexpectedly, affecting display rather than the underlying files.',
  'hotspot-host-disconnect':'The disruption starts on the hosting device after a client joins its wireless hotspot.',
  'rras-forwarding':'Clients using the server as their gateway may lose Internet connectivity, and the server itself can also lose access.',
  'audit-policy-display':'Local Group Policy Editor or Local Security Policy can show the wrong audit setting even while events are recorded.',
  'print-spooler-2020':'The spooler or the application submitting the job can close, leaving no output at the printer.',
  'ie-search-provider':'A broken or unset search-provider configuration prevents browser startup.',
  'legacy-remote-event-log':'An app using older event-log APIs can receive access-denied or connection errors while reading another computer.',
  'dotnet-forest-trust':'Calls involving forest-trust configuration can throw exceptions, including access violations.',
  'recovery-disc-boot':'The failure concerns CDs or DVDs created with the legacy Control Panel recovery tool.',
  'gpo-event40':'A Group Policy refresh reports failure to apply event-logging settings in the System log.',
  'machine-cert-may22':'NPS, RADIUS or RRAS can reject certificate-based machine authentication after the DC security update.',
  'usb-dac-jan25':'An affected USB audio driver can stop the DAC from producing any audio.',
  'noto-cjk':'Chinese, Japanese or Korean fallback text can look unclear in Edge or Chrome at 96 DPI.',
  'dhcp-renewal':'A hung DHCP service can prevent existing clients from renewing their IP addresses.',
  'print-to-pdf':'The virtual printer may be absent and re-enabling its optional feature can fail.',
  'azure-vbs-boot':'Microsoft limits the report to certain standard Generation 2 VMs where VBS was enabled through the registry.',
  'changjie-composition':'Traditional Chinese text composition can produce unexpected output or stop accepting the intended word selection.',
  'container-images-feb20':'The KB directs Server container operators to compatibility guidance without specifying a fixing Windows update.',
  'proxy-ncsi':'The network status indicator may show no Internet connection after connecting to or disconnecting from a VPN, especially with a proxy configured.',
  'education-edition':'The report concerns the Windows 10 client edition delivered to some education customers.',
  'container-32bit':'The KB singles out 32-bit applications and processes running inside Server containers.',
  'gpo-msi-install':'Published Windows Installer packages can fail to install through Group Policy while other deployment methods still work.',
  'dns-stub-zones':'Affected DNS servers can stop resolving names through a stub zone after the January 2022 update.',
  'rdp-input-feb25':'A new session connects successfully but ceases to accept input. This differs from the separate UDP client disconnection.',
  'hello-after-reset':'Windows Hello sign-in can fail after resetting an affected security configuration using Keep my files and local reinstall.',
  'cluster-csv-bitlocker':'Nodes can enter quarantine, VMs may restart repeatedly, and the event log can fill with Service Control Manager event 7031.',
  'servicing-errors-apr26':'A small number of installations report 0x800F0983 or 0x80073712 during servicing.',
  'print-bsod-mar21':'Printing from an affected application to certain devices can trigger a kernel stop rather than just cancel the job.',
  'print-graphics-mar21':'The printed output can omit graphics, QR codes or table lines even when the source document is intact.',
  'ipsec-vendor-id':'A VPN using L2TP or IPsec IKE can fail to establish its session when a vendor ID is present.',
  'dc-restart-jan22':'A domain controller can restart after an LSASS failure, especially in the affected shadow-principal configurations.',
  'arc-setup-wizard':'The onboarding wizard may stop responding on launch and leave an error in the Application event log.',
  'rdp-client-udp':'A Server 2025 machine connecting to an older RDS deployment can lose its UDP session; Server 2025 is not the affected session host.',
};

export function compile(rows,curated,previous=[],reviewed=new Date().toISOString().slice(0,10)) {
  const ledger=rows.map(r=>{
    const {version,kb,build,type,channel,date,url,state,error,source}=r;
    const entry={version,kb,build,type,channel,date,...(url?{url}:{}),state,...(error?{error}:{}),...(source?{source}:{}),...(r.oobChecked?{oobChecked:true}:{})};
    if(r.referral)entry.referral=r.referral;
    if(r.observations?.length){
      entry.observations=[...new Map(r.observations.filter(o=>o.sym===undefined||clean(o.sym)).map(o=>{
        const v=o.sym===undefined?{...o,id:o.id?.replace(/^servicing-/,'')}:classify(o,r,rows);
        return [JSON.stringify(v),v];
      })).values()];
    }
    if(!['listed','none stated','no article link'].includes(state)){
      const old=previous.find(p=>p.url===url);
      if(old?.observations?.length || old?.state==='none stated'||old?.previousState==='none stated'){
        entry.previousState=old.previousState||old.state;
        entry.evidenceDate=old.evidenceDate;
        entry.source=old.source;
        if(old.observations)entry.observations=[...(entry.observations||[]),...old.observations.filter(o=>!entry.observations?.some(x=>x.id===o.id && x.kind===o.kind))];
      }
    }
    if(entry.observations||state==='none stated')entry.evidenceDate??=r.evidenceDate||reviewed;
    return entry;
  });
  const groups=new Map(),fixes={};
  const recordFix=(kb,version)=>{
    const f=rows.find(k=>k.version===version && k.kb===kb);
    if(f)fixes[kb]={date:f.date,type:f.type,build:f.build,...(f.url?{url:f.source||f.url}:{})};
  };
  for(const item of curated.items)for(const r of item.releases||[])if(r.fix)recordFix(r.fix,r.version);
  for(const r of ledger)for(const o of r.observations||[]){
    if(!o.id)continue;
    if(!groups.has(o.id))groups.set(o.id,[]);
    groups.get(o.id).push({row:r,...o});
    if(o.fix)recordFix(o.fix,r.version);
    if(o.partialFix)recordFix(o.partialFix,r.version);
    if(o.fix && !fixes[o.fix] && o.externalFix)fixes[o.fix]={url:o.externalFix,provenance:'Named by the Server servicing article; not in the release table.'};
  }
  const items=[], mappedToCurated=[],curatedReleases={};
  for(const [id,evidence] of groups){
    const releases=[];
    const branches=new Map();
    for(const e of evidence){
      const key=`${e.row.version}/${e.row.channel==='Hotpatch'?'hotpatch':'standard'}`;
      if(!branches.has(key))branches.set(key,[]);
      branches.get(key).push(e);
    }
    for(const records of branches.values()){
      const {version,channel}=records[0].row;
      const origins=[...new Set(records.map(e=>e.origin).filter(Boolean))];
      const fixedBy=[...new Set(records.map(e=>e.fix).filter(Boolean))];
      for(const fix of fixedBy.length?fixedBy:[undefined]){
        const chosen=(fix && records.find(e=>e.fix===fix))||records.find(e=>e.resolution)||records[0];
        const origin=chosen.origin||(origins.length===1 && origins[0]);
        const originRow=origin && rows.find(k=>k.version===version && k.kb===origin);
        const listed=chosen.kind==='explicit OOB fix'?records.find(e=>!e.kind):chosen;
        const guidance=records.find(e=>e.guidance)?.guidance;
        releases.push({version,...(channel==='Hotpatch'?{role:'Hotpatch'}:notes[id]?.role?{role:notes[id].role}:{}),...(listed?{reportedIn:listed.row.kb}:{}),
          ...(originRow?{origin,build:originRow.build}:{}),...(guidance?{guidance}:{}),...(chosen.partialFix?{partialFix:chosen.partialFix,partialScope:chosen.partialScope}:{}),...(fix?{fix}:chosen.resolution?{resolution:chosen.resolution}:{})});
      }
    }
    const curatedItem=curated.items.find(c=>c.id===id);
    if(curatedItem){
      mappedToCurated.push(id);
      // A shared KB can describe a client issue that Release Health subsequently
      // ruled out for Server. Never attach the client KB as a server fix.
      curatedReleases[id]=curatedItem.status==='Not affected'
        ?releases.map(({version,reportedIn})=>({version,reportedIn,role:'Not affected'})):releases;
      continue;
    }
    const title=rules.find(x=>x[1]===id && x[2])?.[2];
    if(!title)throw Error(`Missing reviewed title or curated incident: ${id}`);
    const status=notes[id]?.status||(releases.every(r=>r.fix||r.resolution)?'Resolved':'Historical listing');
    const article=(evidence.find(e=>e.fix)||evidence[0]).row;
    items.push({id:`servicing-${id}`,title,status,...(notes[id]?.cause?{cause:notes[id].cause}:{}),...(notes[id]?.resolution?{resolution:notes[id].resolution}:{}),
      symptoms:symptoms[id]||'Microsoft documented this symptom in the linked servicing article. Check its affected editions and configurations.',
      action:notes[id]?.action||notes[id]?.resolution||(status==='Resolved'?'Microsoft identifies the resolution in the linked servicing article.':'No fixing update was verified in the reviewed evidence. A historical listing does not establish current impact.'),
      source:article.source||article.url,releases,
      searchAliases:[...new Set(evidence.flatMap(e=>[...(e.terms||[]),e.row.kb]))].filter(k=>!releases.some(r=>r.reportedIn===k||r.origin===k||r.fix===k))});
  }
  for(const r of ledger)for(const o of r.observations||[])if(o.id && !mappedToCurated.includes(o.id))o.id=`servicing-${o.id}`;
  const counts={};
  for(const r of ledger){
    const c=counts[r.version]??={rows:0,from:r.date,through:r.date,states:{},observations:0,oobFixStatements:0,unreviewed:0};
    if(r.date<c.from)c.from=r.date;
    if(r.date>c.through)c.through=r.date;
    c.rows++;c.states[r.state]=(c.states[r.state]||0)+1;c.observations+=r.observations?.length||0;
    c.oobFixStatements+=r.observations?.filter(o=>o.kind==='explicit OOB fix').length||0;
    c.unreviewed+=r.observations?.filter(o=>o.unreviewed).length||0;
  }
  for(const [version,c] of Object.entries(counts)){
    const branch=ledger.filter(r=>r.version===Number(version));
    c.distinctArticleUrls=new Set(branch.map(r=>r.url).filter(Boolean)).size;
    c.completeSections=branch.filter(r=>['none stated','listed'].includes(r.state)&&!r.observations?.some(o=>o.unreviewed)).length;
    c.reviewedReferrals=branch.filter(r=>r.state==='baseline referral' && branch.some(other=>other.channel==='LTSC' && other.build===r.build && other.kb===r.kb && ['listed','none stated'].includes(other.state) && !other.observations?.some(o=>o.unreviewed))).length;
  }
  return {reviewed,items,fixes,curatedReleases,coverage:{feed,
    scope:'Published 17763, 20348 and 26100 release rows, including baseline and Hotpatch. This reads the available edition of each KB, not every prior revision. A shared client/server article is not independent confirmation of server impact.',
    method:'Known-issue sections plus OOB statements expressly identifying a known issue, not general improvements. Listed records without a verified fix are historical observations, not current unfixed advisories. Missing, failed, or unclassified sections are not evidence that no issues existed. Same-URL release rows share an article read.',
    counts,mappedToCurated,ledger}};
}

const output=new URL('../../src/data/kb-servicing.json',import.meta.url);
export async function save(rows,firstPass) {
  const curated=JSON.parse(await readFile(new URL('kb.json',output),'utf8'));
  let previous;
  try{previous=JSON.parse(await readFile(output,'utf8'));}catch(e){if(e.code!=='ENOENT')throw e;}
  // Keep prior evidence when an article is transiently unavailable.
  const prior=(previous?.coverage.ledger||[]).map(r=>({...r,observations:r.observations?.map(o=>o.id?{...o,id:o.id.replace(/^servicing-/,'')}:o)}));
  const result=compile(rows,curated,prior);
  result.coverage.firstPass=previous?.coverage.firstPass||firstPass||{
    checked:result.reviewed,rows:rows.length,fetchFailures:rows.filter(r=>r.state==='fetch failed').length,
    deferred:rows.filter(r=>r.state==='deferred after access limit').length,
    noArticleLink:rows.filter(r=>r.state==='no article link').length};
  // One ledger row per line makes reviewing article changes practical.
  const body=JSON.stringify(result,null,2).replace(/"ledger": \[[\s\S]*?\n    \]/,()=>`"ledger": [\n${result.coverage.ledger.map(r=>'      '+JSON.stringify(r)).join(',\n')}\n    ]`);
  const staging=new URL(`kb-servicing.${process.pid}.json`,output);
  try{
    await writeFile(staging,body+'\n',{flag:'wx'});
    for(let i=0;;i++){
      try{await rename(staging,output);break;}
      catch(e){if(i===5||!['EBUSY','EPERM'].includes(e.code))throw e;await new Promise(resolve=>setTimeout(resolve,100*2**i));}
    }
  }
  finally{await rm(staging,{force:true});}
  console.log(JSON.stringify(result.coverage.counts));
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  let prior=[];
  if(!process.argv.includes('--refresh')){
    try{prior=JSON.parse(await readFile(output,'utf8')).coverage.ledger;}catch(e){if(e.code!=='ENOENT')throw e;}
  }
  await save(await collect(prior));
}
