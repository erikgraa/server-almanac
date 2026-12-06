
const gyLink=(id,label)=>`<a href="graveyard.html#gy-${id}">${label}</a>`;
const LIN=[
 ["SMB over QUIC","–","Introduced · Azure Edition only","All editions + client access control","–"],
 ["Hotpatch","–","Introduced · Azure Edition only","Standard/Datacenter via Azure Arc","–"],
 ["OpenSSH","Feature on Demand","Feature on Demand","Installed, not enabled","–"],
 ["PowerShell",`5.1 in-box · ${gyLink("windows-powershell-2-0","2.0 deprecated")}`,"5.1 in-box",`5.1 · ${gyLink("windows-powershell-2-0","2.0 removed")} (Sep 2025 update)`,`PowerShell 7 in-box · ${gyLink("windows-powershell-5-1","5.1 deprecated")}`],
 [gyLink("guarded-fabric-shielded-vms","VM protection"),"Shielded VMs for Linux","Guarded Fabric no longer developed","Supported, frozen","Shielded VMs removed → Trusted Launch VMs"],
 [gyLink("smbv1","SMBv1"),"Not installed by default","–","–","Removed"],
 ["SMB security","–","AES-256 · encrypted SMB Direct","Signing required · NTLM blocking · rate limiter","SMB Policy Controller"],
 ["NTLM","Clusters without NTLM","–",`${gyLink("ntlmv1","NTLMv1 removed")} · ${gyLink("ntlm-lanman-ntlmv2","NTLM deprecated")}`,"–"],
 ["TLS","–","TLS 1.3 on by default",`${gyLink("tls-1-0-and-1-1","TLS 1.0/1.1 disabled")} · TLS 1.3 for LDAP`,"Hybrid post-quantum key exchange"],
 [gyLink("failover-cluster-sets","Cluster sets"),"Introduced","–","Deprecated","–"],
 ["Storage Migration Service","Introduced","Linux/Samba, NetApp, clusters","–","–"],
 ["Server Core App Compat FOD","Introduced (9 tools)","+ Task Scheduler, Hyper-V Manager","–","Hardened Server Core by default"],
 [gyLink("wins","WINS"),"–","Deprecated","–","Removed"],
 [`${gyLink("vbscript","VBScript")} & ${gyLink("wmic","WMIC")}`,"–","–","Deprecated · moved to FOD","Removed"],
 [gyLink("wsus","WSUS"),"–","–","Deprecated","Role removed"],
 ["Boot & firmware","NTFS boot","NTFS boot","NTFS boot",`ReFS boot option · ${gyLink("legacy-bios-boot","legacy BIOS removed")}`],
 ["Recovery","–","–","Quick Machine Recovery (Oct 2026 update, off by default)","Quick Machine Recovery built in"],
 ["Identity","AD","AD + Azure Arc","AD level 10 · dMSA · LAPS upgrades","Entra ID join + Intune"]
];

/* Graveyard: e = {year: "d" deprecated | "r" removed | "o" off/not installed by default | "f" moved to FOD} */
const GY=[
 // 2016
 {n:"scregedit.exe",c:"Management",e:{2016:"d"},x:"Check older Server Core setup scripts for calls to scregedit.exe. Identify the setting each call changes before moving it to a registry command or PowerShell.",rep:"reg.exe or PowerShell"},
 {n:"NetCfg custom APIs",c:"Networking",e:{2016:"d"},x:"Installing PrintProvider, NetClient and ISDN with NetCfg custom APIs is deprecated.",rep:"–"},
 {n:"WinRM.vbs",c:"Management",e:{2016:"d"},x:"The script is being retired, not Windows Remote Management. Look for provisioning scripts that call WinRM.vbs to configure listeners or authentication settings.",rep:"The WinRM provider in PowerShell"},
 {n:"Sconfig.exe",c:"Management",e:{2016:"d"},x:"Replaced by Sconfig.cmd.",rep:"Sconfig.cmd"},
 {n:"SMB 2+ over NetBT",c:"Storage",e:{2016:"d"},x:"The deprecated part is the NetBIOS transport, not SMB 2 itself. Hosting SMB directly over TCP lets file sharing use DNS without relying on NetBIOS broadcasts. Check older clients before retiring NetBIOS.",securitySource:"https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/direct-hosting-of-smb-over-tcpip",rep:"SMB over TCP or RDMA"},
 {n:"Journal.dll",c:"Other",e:{2016:"r"},x:"Removed with no replacement.",rep:"None"},
 {n:"Security Configuration Wizard",c:"Security",e:{2016:"r"},x:"Removed; features are secured by default instead.",rep:"Group Policy or Security Compliance Manager"},
 {n:"Share and Storage Management snap-in",c:"Storage",e:{2016:"r"},x:"The management console is gone, not the shares it managed. Update runbooks that tell operators to open the old MMC snap-in.",rep:"Server Manager or RSAT on older systems"},
 {n:"SQM (CEIP opt-in components)",c:"Other",e:{2016:"r"},x:"Customer Experience Improvement Program components removed.",rep:"None"},
 {n:"wuauclt.exe /detectnow",c:"Management",e:{2016:"r"},x:"Older patching scripts used this switch to request an update scan. Replace that step with DetectNow(), then check the Windows Update log: requesting a scan is not proof that patches were installed.",rep:"The Microsoft.Update.AutoUpdate COM object's DetectNow()"},
 // 2019 deprecated
 {n:"HGS Active Directory attestation",c:"Security",e:{2019:"d"},x:"No longer developed.",rep:"Host key attestation"},
 {n:"IIS Digest Authentication",c:"Web",e:{2019:"d"},x:"Will be replaced.",rep:"Client certificate mapping"},
 {n:"IIS 6 Management compatibility",c:"Web",e:{2019:"d",2025:"r"},x:"Metabase compatibility, IIS 6 console, scripting tools and WMI compatibility were deprecated in 2019. The IIS 6 Management Console was removed in 2025.",rep:"Microsoft.Web.Administration and current IIS"},
 {n:"iSNS (Internet Storage Name Service)",c:"Storage",e:{2019:"d",2022:"r"},x:"Deprecated in 2019 and removed in 2022. You can still connect to iSNS servers or add iSCSI targets individually.",rep:"SMB, or add iSCSI targets directly"},
 {n:"6to4, ISATAP & Direct Tunnels",c:"Networking",e:{2019:"d,o"},x:"IPv4/IPv6 transition technologies are disabled by default.",rep:"Native IPv6"},
 {n:"Key Storage Drive (Hyper-V)",c:"Hyper-V",e:{2019:"d"},x:"No longer developed.",rep:"Generation 2 VMs with a vTPM"},
 {n:"OneSync service",c:"Other",e:{2019:"d"},x:"Sync for Mail, Calendar and People apps.",rep:"Outlook's sync engine"},
 {n:"Remote Differential Compression API",c:"Networking",e:{2019:"d"},x:"No longer developed.",rep:"–"},
 {n:"RSA/AES encryption for IIS",c:"Web",e:{2019:"d"},x:"Being considered for replacement.",rep:"CNG (Cryptography API: Next Generation)"},
 {n:"Storage Spaces on shared SAS",c:"Storage",e:{2019:"d"},x:"Shared SAS fabric configurations are no longer developed.",rep:"Storage Spaces Direct"},
 {n:"TPM management console",c:"Security",e:{2019:"d"},x:"The information moved to Windows Security.",rep:"Windows Security → Device security"},
 {n:"WFP lightweight filter switch extension",c:"Hyper-V",e:{2019:"d"},x:"To be removed in the future.",rep:"A full Hyper-V switch filtering extension"},
 {n:"Windows PowerShell 2.0",c:"Management",e:{2019:"d",2025:"r"},x:"Deprecated in 2019. Removed from Windows Server 2025 with the September 2025 update.",rep:"PowerShell 5.1 or PowerShell 7"},
 {n:"Essentials Experience role",c:"Other",e:{2019:"d"},x:"No longer developed for Standard and Datacenter.",rep:"Microsoft 365 for business"},
 {n:"MultiPoint Services",c:"Remote Desktop",e:{2019:"d",2028:"r"},x:"No longer developed since 2019 and removed in 2028.",rep:"Remote Desktop Session Host"},
 {n:"Offline symbol packages",c:"Other",e:{2019:"d"},x:"Symbol MSIs are no longer published.",rep:"The Microsoft symbol server"},
 {n:"Software Restriction Policies",c:"Security",e:{2019:"d"},x:"These rules control which programs can run. Test a replacement policy against the applications people actually use before retiring the old rules.",rep:"AppLocker or App Control for Business"},
 // 2019 removed
 {n:"Business Scanning (DSM)",c:"Other",e:{2019:"r"},x:"No devices supported the feature.",rep:"None"},
 {n:"File Replication Service (FRS)",c:"Storage",e:{2019:"r"},x:"Before adding a newer domain controller, check how the domain replicates SYSVOL. If it still uses FRS, finish migrating SYSVOL to DFS Replication first.",rep:"DFS Replication (migrate SYSVOL first)"},
 {n:"Hyper-V Network Virtualization (standalone)",c:"Networking",e:{2019:"r"},x:"Now part of SDN.",rep:"Software Defined Networking"},
 {n:"Nano Server (host install)",c:"Other",e:{2019:"r"},x:"Nano Server is only available as a container base image.",rep:"Nano Server container image or Server Core"},
 {n:"Print components on Server Core",c:"Other",e:{2019:"o"},x:"Disabled by default again on Server Core.",rep:"Install-WindowsFeature Print-Server"},
 {n:"RD Connection Broker & RDVH on Server Core",c:"Remote Desktop",e:{2019:"r"},x:"These roles now require Desktop Experience.",rep:"Install them on Server with Desktop Experience"},
 {n:"RemoteFX 3D video adapter (vGPU)",c:"Hyper-V",e:{2019:"r"},x:"Check VM configurations for the old RemoteFX adapter before moving a graphics workload. If the guest needs GPU acceleration, verify that the destination host and GPU support the replacement you choose.",rep:"Discrete Device Assignment, and GPU-P in 2025"},
 {n:"SMBv1",c:"Storage",e:{2019:"o",2028:"r"},x:"Not installed by default since 2019 (version 1709). Windows Server 2028 no longer includes it at all.",rep:"SMB 2 or SMB 3"},
 // 2022
 {n:"Guarded Fabric & Shielded VMs",c:"Hyper-V",e:{2022:"d",2028:"r"},x:"No further development from 2022. Shielded VMs are removed in 2028.",rep:"Trusted Launch VMs (2028 preview)"},
 {n:"Hyper-V vSwitch on LBFO",c:"Hyper-V",e:{2022:"d"},x:"The Hyper-V switch can't bind to an LBFO team. LBFO is still supported for other scenarios.",rep:"Switch Embedded Teaming (SET)"},
 {n:"Launching SConfig from a command prompt",c:"Management",e:{2022:"d"},x:"SConfig launches automatically on Server Core, and PowerShell is the default shell.",rep:"Run SConfig from PowerShell"},
 {n:"Old EKU for VBS enclaves",c:"Security",e:{2019:"d",2022:"d"},x:"Existing enclaves signed with the old EKU keep working on 2019/2022 if unchanged. VBS enclaves are supported on 2025 and later.",rep:"Re-sign enclaves with the new EKU"},
 {n:"WDS boot.wim deployment",c:"Deployment",e:{2022:"d"},x:"Partially deprecated. Boot.wim from new install media is blocked; PXE boot is not affected.",rep:"Configuration Manager or MDT"},
 {n:"WINS",c:"Networking",e:{2022:"d",2028:"r"},x:"Deprecated in 2022 and removed in 2028.",rep:"DNS"},
 {n:"XDDM remote display drivers",c:"Remote Desktop",e:{2022:"d"},x:"RDS now uses a WDDM-based indirect display driver.",rep:"WDDM IddCx drivers"},
 // 2025
 {n:"Computer Browser service",c:"Networking",e:{2025:"d"},x:"A dated and insecure discovery protocol.",rep:"–"},
 {n:"Failover Cluster Sets",c:"Clustering",e:{2025:"d"},x:"Introduced in 2019; no longer developed.",rep:"–"},
 {n:"Network Load Balancing (NLB)",c:"Networking",e:{2025:"d"},x:"No longer developed.",rep:"SDN Software Load Balancer"},
 {n:"NTLM (LANMAN, NTLMv2)",c:"Security",e:{2025:"d"},x:"NTLMv2 still works, so a successful sign-in does not tell you whether an application used Kerberos. Audit NTLM use before restricting it: older applications and workgroup systems may still depend on it.",securitySource:"https://learn.microsoft.com/en-us/windows-server/security/kerberos/ntlm-overview",rep:"Negotiate / Kerberos"},
 {n:"NTLMv1",c:"Security",e:{2025:"r"},x:"Removed in 2025.",rep:"Negotiate / Kerberos"},
 {n:"Remote Mailslots",c:"Networking",e:{2025:"d"},x:"An unreliable and insecure IPC method from the MS-DOS era.",rep:"Modern IPC"},
 {n:"TLS 1.0 and 1.1",c:"Security",e:{2025:"d,o"},x:"These versions lack the modern authenticated encryption available in TLS 1.2 and 1.3. If an older client stops connecting, update the client rather than re-enabling an obsolete protocol on the server.",securitySource:"https://www.rfc-editor.org/rfc/rfc8996.html#section-1",rep:"TLS 1.2 or 1.3"},
 {n:"WebDAV Redirector service",c:"Networking",e:{2025:"d"},x:"Not installed by default.",rep:"–"},
 {n:"Windows Internal Database (WID)",c:"Other",e:{2025:"d"},x:"Used by AD FS, IPAM, RD Connection Broker and WSUS. Will be removed later.",rep:"SQL Server (Express or full)"},
 {n:"WMIC",c:"Management",e:{2025:"d,f",2028:"r"},x:"A Feature on Demand in 2025 and removed in 2028. WMI itself stays.",rep:"PowerShell CIM cmdlets"},
 {n:"VBScript",c:"Management",e:{2025:"d,f",2028:"r"},x:'Inventory every .vbs script your servers run, including scheduled tasks and setup scripts. Port each one you still need to a native Windows tool or PowerShell before upgrading. For licensing automation that calls slmgr.vbs, use the <a href="https://learn.microsoft.com/en-us/powershell/module/oslicense/">OSLicense module</a> where available. For example, Get-OSLicenseInfo reads Windows licensing information. The module requires Windows PowerShell 5.1.',rep:"Native Windows tools or PowerShell; JavaScript for web pages"},
 {n:"WSUS",c:"Management",e:{2025:"d",2028:"r"},x:"No longer developed in 2025. The role is removed from 2028, but WSUS on earlier releases can still patch 2028.",rep:"Keep a supported WSUS host, or evaluate cloud tools by device type",migration:{
   recommendations:["<b>For servers:</b> Evaluate Azure Update Manager for server update management.",
     "<b>For Windows clients:</b> Evaluate Microsoft Intune or Windows Autopatch for client update management."],
   recommendationSource:"https://techcommunity.microsoft.com/blog/windows-itpro-blog/windows-server-update-services-wsus-deprecation/4250436",
   steps:["List the WSUS hosts, the clients they serve, and which networks are disconnected or require explicit update approvals.",
     "Separate the host upgrade from the client upgrade. The 2028 preview removes the server role. A WSUS host on an earlier supported release, including Server 2025, remains supported for that release's lifecycle and can deliver updates to Server 2028.",
     "Pilot an approved update on a representative client. Confirm it installs and reports success through the intended patching path before retiring a WSUS host."],
   preview:"If your servers cannot reach cloud services, a supported WSUS host remains an option. Microsoft is developing disconnected server patching technology; contact the <a href='https://aka.ms/WSTAP'>Windows Server TAP team</a> about previews. It is not a generally available replacement.",
   guide:"https://learn.microsoft.com/en-us/windows-server/get-started/removed-deprecated-features-windows-server?tabs=ws28-preview",label:"Microsoft: Windows Server 2028 preview removals"}},
 {n:"RC4 in Kerberos",c:"Security",e:{2025:"d"},x:"Kerberos tickets that use RC4 have weaker protection than tickets that use AES. Check domain controller logs for accounts and devices still using RC4, and confirm they can use AES before disabling RC4.",securitySource:"https://learn.microsoft.com/en-us/windows-server/security/kerberos/detect-remediate-rc4-kerberos",rep:"AES-SHA1"},
 {n:"DES",c:"Security",e:{2025:"r"},x:"Disabled since 2008 R2 and removed from 2025.",rep:"AES"},
 {n:"Internet Explorer 11",c:"Web",e:{2025:"r"},x:"Retired in June 2022 and removed from 2025.",rep:"IE mode in Microsoft Edge"},
 {n:"SMTP Server",c:"Web",e:{2025:"r"},x:"Removed with no in-box replacement.",rep:"Exchange Server or a third-party SMTP server"},
 {n:"WordPad",c:"Other",e:{2025:"r"},x:"Check which files your runbooks tell people to open in WordPad. Notepad works for plain text; use an editor that preserves formatting for rich-text documents.",rep:"Word or Notepad"},
 // 2028
 {n:"BranchCache",c:"Networking",e:{2028:"d"},x:"Deprecated beginning with 2028.",rep:"Plan a transition"},
 {n:"Windows Deployment Services role",c:"Deployment",e:{2028:"d"},x:"The whole WDS role, including PXE, is deprecated.",rep:"Configuration Manager PXE responder without WDS"},
 {n:"Windows PowerShell 5.1",c:"Management",e:{2028:"d"},x:"Still installed alongside PowerShell 7 in the 2028 preview, but no longer in active development.",rep:"PowerShell 7",migration:{
   steps:["Inventory scripts, owners, execution accounts and launchers. Scheduled tasks and CI jobs that call powershell.exe still run 5.1 after PowerShell 7 is installed alongside it.",
     "Record the module versions each critical script actually loads. Identify 5.1-only dependencies and use that list to choose which jobs to migrate first.",
     "Run one low-risk job with pwsh under the same account and with the same inputs. Compare output, exit status and side effects before switching its launcher."],
   guide:"https://learn.microsoft.com/en-us/powershell/scripting/whats-new/migrating-from-windows-powershell-51-to-powershell-7",label:"Microsoft: Migrate from Windows PowerShell 5.1 to PowerShell 7"}},
 {n:"Windows Sockets Direct",c:"Networking",e:{2028:"d,o"},x:"SAN endpoint creation is disabled by default. NetworkDirect and SMB Direct are not affected.",rep:"NetworkDirect / RDMA"},
 {n:"DirectAccess",c:"Networking",e:{2028:"r"},x:"Removed in 2028.",rep:"Always On VPN"},
 {n:"PPTP and L2TP remote access",c:"Networking",e:{2028:"r"},x:"Removed in 2028.",rep:"IKEv2 or SSTP"},
 {n:"Legacy BIOS boot",c:"Other",e:{2028:"r"},x:"UEFI is required, and 2028 guests need Generation 2 VMs.",rep:"UEFI / Gen 2 VMs"},
 {n:"AT service & at.exe",c:"Management",e:{2028:"r"},x:"Already disabled by default and superseded by Task Scheduler.",rep:"schtasks / Task Scheduler"},
 {n:".NET Framework 3.5 component",c:"Other",e:{2028:"r"},x:"No longer an in-box optional component or FOD.",rep:"The standalone .NET 3.5 installer"}
];
const GYV=[2016,2019,2022,2025,2028];

const QUIZ2=[
 ["A file server is being retired. Which Server 2019 tool can transfer its files, shares and server identity to its replacement?",["Storage Migration Service","Storage Replica","System Insights","Storage Spaces Direct"],0,"Storage Migration Service can hand the old server's name and IP address to the destination so clients keep using the same paths."],
 ["Which Server 2019 feature uses local performance history to forecast capacity needs?",["Failover Clustering","System Insights","Storage Replica","Windows Event Forwarding"],1,"System Insights runs predictive models on the server itself; it does not need a cloud connection."],
 ["A large, compressible file must cross a slow link between two Server 2022 machines. Which feature can reduce the bytes sent?",["SMB signing","SMB Multichannel","SMB encryption","SMB compression"],3,"SMB compression shrinks the data in transit without requiring a ZIP file at either end."],
 ["Hotpatch first shipped on Server 2022 Azure Edition. What does it let an admin do?",["Skip all future reboots","Roll back a domain functional level","Install eligible security updates without rebooting","Upgrade to the next server release in place"],2,"Hotpatch updates running code. Baseline updates still require a restart."],
 ["An AD forest has schema version 88. Which two Windows Server releases share that value?",["2016 and 2019","2019 and 2022","2022 and 2025","2016 and 2025"],1,"Both 2019 and 2022 use schema version 88, so that number alone cannot identify a domain controller's operating system."],
 ["Which Server 2025 feature lets several virtual machines share one physical GPU?",["GPU partitioning","Live migration","Discrete Device Assignment","Nested virtualization"],0,"GPU partitioning gives each VM a portion of the GPU. Discrete Device Assignment hands a whole device to one VM instead."],
 ["Which build number is Windows Server 2019?",["14393","17763","20348","26100"],1,"Windows Server 2019 is version 1809, build 17763."],
 ["SMB over QUIC first shipped in which edition?",["Essentials","Standard 2019","Datacenter: Azure Edition 2022","All editions of 2025"],2,"It debuted in Datacenter: Azure Edition in 2022 and reached every edition in 2025."],
 ["Which release made TLS 1.3 the default?",["2019","2022","2025","2028"],1,"Windows Server 2022 enabled TLS 1.3 by default."],
 ["How much smaller is the 2022 Server Core container image than 2019's?",["About 10%","About 33%","About 50%","About 75%"],1,"It went from 3.47 GB to 2.76 GB."],
 ["What new Active Directory functional level arrived with Windows Server 2025?",["7","8","10","16"],2,"Domain and forest functional level 10."],
 ["With the 2025 SMB authentication rate limiter, how long do 90,000 password guesses take?",["5 minutes","5 hours","Over 50 hours","Over 5 years"],2,"A 2,000 ms delay after each failure turns 5 minutes into 50+ hours."],
 ["Cluster sets were introduced in 2019. What happened to them in 2025?",["Became the default","Deprecated","Moved to Azure","Renamed"],1,"Failover Cluster Sets are deprecated in Windows Server 2025."],
 ["WINS was deprecated in 2022. When is it removed?",["2022","2025","2028","Never"],2,"WINS is removed in Windows Server 2028."],
 ["Which of these is NOT removed in Windows Server 2028?",["SMBv1","DirectAccess","BranchCache","VBScript"],2,"BranchCache is only deprecated in 2028. The others are removed."],
 ["What replaces Shielded VMs in Windows Server 2028?",["Confidential containers","Trusted Launch VMs","Nano Server","Guarded Fabric 2"],1,"Microsoft points to Trusted Launch for Generation 2 VMs."],
 ["Which version of Windows PowerShell does 2028 deprecate?",["2.0","3.0","5.1","7.4"],2,"Windows PowerShell 5.1 is deprecated now that PowerShell 7 ships in-box."],
 ["What file system can the 2028 boot volume use for the first time?",["exFAT","ReFS","FAT32","XFS"],1,"ReFS boot is chosen during Setup."],
 ["What is the WMIC replacement Microsoft recommends?",["wmic2.exe","PowerShell / CIM","VBScript","netsh"],1,"Use PowerShell or programmatic WMI queries. WMI itself stays."],
 ["Before 2028, how long had SMBv1 been not installed by default?",["Since 2012","Since 2016 (1709-era)","Since 2019 (version 1709 and later)","Since 2025"],2,"SMBv1 has not been installed by default since version 1709 and Windows Server 2019."],
 ["A domain still replicates SYSVOL with FRS. What has to happen before Windows Server 2019 domain controllers can take over?",["Migrate SYSVOL to DFS Replication","Raise the forest level to 2019","Install the FRS feature from media","Nothing: 2019 still includes FRS"],0,"The File Replication Service was removed in 2019. Migrate SYSVOL to DFS Replication first."],
 ["Internet Explorer 11 is removed in Windows Server 2025. What keeps old intranet sites working?",["IE mode in Microsoft Edge","Edge Legacy","An IE 11 Feature on Demand","Compatibility View in Notepad"],0,"Microsoft points to IE mode in Microsoft Edge."],
 ["Which built-in app is removed in Windows Server 2025?",["Notepad","WordPad","Paint","Calculator"],1,"WordPad is removed in 2025, with Internet Explorer 11 and the SMTP Server feature."],
 ["DirectAccess is removed in Windows Server 2028. What does Microsoft recommend instead?",["Always On VPN","PPTP","BranchCache","RRAS dial-up"],0,"Always On VPN replaces DirectAccess."],
 ["Which remote access protocols does Windows Server 2028 remove?",["IKEv2 and SSTP","PPTP and L2TP","SSTP only","None"],1,"PPTP and L2TP go in 2028. Use IKEv2 or SSTP."],
 ["at.exe and the AT service are removed in 2028. What schedules jobs instead?",["schtasks / Task Scheduler","cron","WMIC","Sconfig"],0,"Task Scheduler, scripted with schtasks or the ScheduledTasks PowerShell module, takes over."],
 ["Network Load Balancing is deprecated in Windows Server 2025. What does Microsoft point to?",["SDN Software Load Balancer","WINS","DNS round robin only","Failover Cluster Sets"],0,"The SDN Software Load Balancer is the suggested replacement."],
 ["Windows Server 2025 removes DES from Kerberos. Which other Kerberos cipher does it deprecate?",["AES-256","RC4","AES-128","SHA-256"],1,"RC4 is deprecated in 2025. Move accounts and services to AES."],
 ["A Hyper-V switch sits on LBFO NIC teaming, deprecated in 2022. What replaces it?",["Switch Embedded Teaming (SET)","SR-IOV","Nested virtualization","NIC bonding in WSL"],0,"Switch Embedded Teaming builds the team into the Hyper-V virtual switch."],
 ["Which AD schema version arrives with Windows Server 2025?",["88","89","91","92"],2,"2016 uses 87, 2019 and 2022 use 88, and 2025 moves to 91."],
 ["What is the highest domain functional level a Windows Server 2022 domain controller supports?",["2012 R2","2016","2022","2025"],1,"No new levels arrived with 2019 or 2022. The next one is 2025."],
 ["Which preview build was the first branded Windows Server 2028?",["29531","29683","29706","30000"],2,"Build 29706 arrived on 17 November 2026, the day 2028 was announced at Ignite. 29683 was the last build still branded 2025."],
 ["RemoteFX vGPU was removed in 2019. What gives VMs GPU access instead?",["Discrete Device Assignment, and GPU partitioning in 2025","RemoteFX 2","Shielded VMs","Nested virtualization"],0,"Discrete Device Assignment passes a whole GPU through; 2025 adds GPU partitioning (GPU-P)."],
 ["Windows Server 2016's extended support ends on 12 January 2027. Until when can paid Extended Security Updates continue?",["January 2028","January 2029","January 2030","They aren't offered"],2,"ESU for 2016 can run for up to three more years, to 8 January 2030."],
 ["When did mainstream support for Windows Server 2022 end?",["January 2024","October 2026","January 2027","November 2029"],1,"Mainstream support ended on 13 October 2026. Extended support runs to 14 October 2031."],
 ["In 2019, RD Connection Broker and RD Virtualization Host were removed from which installation option?",["Server with Desktop Experience","Server Core","Nano Server","Azure Edition"],1,"Install those roles on Server with Desktop Experience instead."],
 ["Nano Server as a host installation was removed in 2019. Where does Nano Server live on?",["As a container base image","As a Hyper-V role","In Windows Admin Center","Nowhere"],0,"Nano Server survives as a container image; use Server Core for hosts."]
];
/* Windows Server vNext (2028) Insider preview builds, oldest first. m=1 marks milestone builds.
   Features are matched to builds automatically from each 2028 feature's "build" field. */
/* Did you know? [version (0 = general), html] */
const DYK2=[
 [2019,"<b>Project Honolulu</b> was the preview name for the standalone Windows Admin Center download. It reached general availability under its current name in April 2018, before Windows Server 2019 shipped."],
 [0,"<b>Viridian</b> was the development codename for Hyper-V. Its first production release was for Windows Server 2008, not Windows Server 2008 R2."],
 [0,"<b>Two releases, one AD schema:</b> Windows Server 2019 and 2022 both use schema version 88. The schema number alone can't tell you which of the two a domain controller runs."],
 [0,"<b>Every LTSC release</b> gets five years of mainstream support followed by five years of extended support."],
 [2019,"<b>Windows Server 2019</b> was re-released on 13 November 2018 after its first release was pulled."],
 [2019,"<b>Windows Server 2019</b> is version 1809 and shares build 17763 with the Windows 10 October 2018 Update."],
 [2019,"<b>System Insights</b>, on-box predictive analytics that forecast CPU, network and storage use, first appeared in Windows Server 2019."],
 [2019,"<b>Storage Migration Service</b> debuted in 2019. It moves file servers, shares and data, and can even take over the old server's name and IP addresses."],
 [2019,"<b>OpenSSH</b> client and server became built-in optional features in Windows Server 2019."],
 [2022,"<b>The 2022 Server Core image</b> shrank by about 33%, from 3.47 GB to 2.76 GB."],
 [2022,"<b>Secured-core server</b> arrived in 2022, combining TPM 2.0, Secure Boot, DRTM and virtualization-based security on certified hardware."],
 [2022,"<b>DNS over HTTPS</b>: from 2022, the Windows Server DNS client can encrypt its queries."],
 [2022,"<b>Nested virtualization on AMD</b> processors was first supported in Windows Server 2022."],
 [2022,"<b>SMB compression</b> arrived in 2022 and compresses files in flight, with no need to zip them first."],
 [2025,"<b>Hotpatch</b> went from Azure Edition only (2022) to every edition through Azure Arc (2025), and from $1.50 per core per month to no extra cost in May 2026."],
 [2025,"<b>The 2025 AD database</b> can use 32k pages, so multi-valued attributes hold about 3,200 values instead of about 1,200."],
 [2025,"<b>Hyper-V in 2025</b> supports Generation 2 VMs with up to 2,048 virtual processors and 240 TB of memory."],
 [2025,"<b>In-place upgrade</b> to 2025 works from as far back as Windows Server 2012 R2, four versions in a single jump."],
 [2025,"<b>Windows Server 2025</b> shares build 26100 with Windows 11 version 24H2."],
 [2028,"<b>ReFS can boot</b>: Windows Server 2028 lets you choose ReFS for the system volume during Setup."],
 [2028,"<b>Windows PowerShell 5.1</b> is deprecated in 2028, now that PowerShell 7 ships in the box."],
 [2028,"<b>SMBv1</b> is finally gone in 2028, after nearly a decade of not being installed by default."],
 [2028,"<b>A name change mid-preview:</b> build 29683 was the last vNext preview still branded Windows Server 2025. The next one, 29706, was the first to say Windows Server 2028."],
 [0,"<b>Levels on hold:</b> 2016 stayed the highest domain and forest functional level through Windows Server 2019 and 2022. The next new level arrived with 2025."],
 [2019,"<b>FRS bowed out</b> in Windows Server 2019. Domains still replicating SYSVOL with it must move to DFS Replication first."],
 [2025,"<b>WordPad, Internet Explorer 11 and the SMTP Server feature</b> are all removed in Windows Server 2025."],
 [2028,"<b>at.exe retires</b> in 2028. The AT command predates Task Scheduler, which now takes over its jobs through schtasks."],
 [2025,"<b>Kerberos clean-up:</b> 2025 removes DES and deprecates RC4, leaving AES as the way forward."]
];
/* facts computed from the data, so they stay true when the data changes */
function DYKC(){
  const out=[],ix=v=>GYV.indexOf(+v),list=a=>a.length>3?a.slice(0,3).join(", ")+` and ${a.length-3} more`:a.length>1?a.slice(0,-1).join(", ")+" and "+a.at(-1):a[0];
  const ev=(g,c)=>Object.keys(g.e).find(k=>g.e[k].includes(c));
  const waits=GY.map(g=>{const d=ev(g,"d"),r=ev(g,"r");return d&&r?{n:g.n,d,r,k:ix(r)-ix(d)}:null}).filter(Boolean);
  const top=Math.max(...waits.map(w=>w.k)),longest=waits.filter(w=>w.k===top);
  if(longest.length)out.push([0,`<b>Longest goodbye:</b> ${list(longest.map(w=>`${w.n} (deprecated ${w.d})`))} ${longest.length>1?"were":"was"} removed ${["","one","two","three","four"][top]||top} releases later, in ${longest[0].r}.`]);
  const per=GYV.map(v=>[v,GY.filter(g=>(g.e[v]||"").includes("r")).map(g=>g.n)]).sort((a,b)=>b[1].length-a[1].length)[0];
  out.push([+per[0],`<b>Biggest funeral:</b> Windows Server ${per[0]} removes ${per[1].length} roles and features, more than any other release: ${list(per[1])}.`]);
  const alive=GY.filter(g=>ev(g,"d")&&!ev(g,"r"));
  out.push([0,`<b>Still sunsetting:</b> ${alive.length} roles and features are deprecated but not yet removed. Deprecated means "no new work", not "gone".`]);
  const early=REL.filter(r=>/^\d{4}/.test(r.ga)&&+r.ga.slice(0,4)<r.v);
  if(early.length)out.push([0,`<b>Ahead of schedule:</b> ${list(early.map(r=>`${r.v} shipped in ${r.ga.slice(0,4)}`))}. Each release reached general availability before its name year.`]);
  const b=REL.map(r=>[r.v,+r.build]),j=b.slice(1).map((x,i)=>[b[i][0],x[0],x[1]-b[i][1]]).sort((p,q)=>q[2]-p[2])[0];
  out.push([j[1],`<b>Build leap:</b> the jump from ${j[0]} to ${j[1]} is the biggest between releases: ${j[2].toLocaleString("en-US")} build numbers.`]);
  const cats=Object.entries(GY.reduce((m,g)=>(m[g.c]=(m[g.c]||0)+1,m),{})).sort((p,q)=>q[1]-p[1]);
  out.push([0,`<b>Hardest-hit area:</b> ${cats[0][0]} has more sunset and graveyard entries than any other area: ${cats[0][1]} of ${GY.length}.`]);
  const quick=waits.filter(w=>w.k===1);
  if(quick.length)out.push([0,`<b>Short notice:</b> ${list(quick.map(w=>`${w.n} (${w.d} → ${w.r})`))} ${quick.length>1?"were":"was"} removed just one release after being deprecated.`]);
  const pd=PV.map(p=>p.d).filter(Boolean).sort();
  if(pd.length>2){const wk=Math.round((new Date(pd.at(-1))-new Date(pd[0]))/864e5/7/(pd.length-1));out.push([2028,`<b>Preview rhythm:</b> ${pd.length} vNext builds shipped between ${new Date(pd[0]).toLocaleDateString("en-GB",{month:"long",year:"numeric"})} and ${new Date(pd.at(-1)).toLocaleDateString("en-GB",{month:"long",year:"numeric"})}, about one every ${wk} weeks.`]);}
  return out.map(x=>[...x,1]);
}
