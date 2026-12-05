const S={
  whatsnew:"https://learn.microsoft.com/en-us/windows-server/get-started/whats-new-windows-server-2028",
  ignite:"https://techcommunity.microsoft.com/blog/WindowsServerNewsandBestPractices/windows-server-2028-a-trusted-foundation-for-an-evolving-enterprise/4574112",
  b29706:"https://techcommunity.microsoft.com/discussions/windowsserverinsiders/announcing-windows-server-vnext-preview-build-29706/4574165",
  b29683:"https://techcommunity.microsoft.com/discussions/windowsserverinsiders/announcing-windows-server-vnext-preview-build-29683/4563923",
  b29621:"https://techcommunity.microsoft.com/discussions/windowsserverinsiders/announcing-windows-server-vnext-preview-build-29621/4536572",
  b29667:"https://techcommunity.microsoft.com/discussions/windowsserverinsiders/announcing-windows-server-vnext-preview-build-29667/4559072",
  b29602:"https://techcommunity.microsoft.com/discussions/windowsserverinsiders/announcing-windows-server-vnext-preview-build-29602/4526486",
  hardened:"https://techcommunity.microsoft.com/blog/windowsservernewsandbestpractices/announcing-hardened-server-core-for-windows-server-insiders/4574239",
  refs:"https://techcommunity.microsoft.com/blog/windowsservernewsandbestpractices/announcing-refs-boot-for-windows-server-insiders/4496592",
  nvmeof:"https://techcommunity.microsoft.com/blog/windowsservernewsandbestpractices/introducing-the-windows-nvme-of-initiator-preview-in-windows-server-insiders-bui/4501344",
  qmrgp:"https://learn.microsoft.com/en-us/troubleshoot/windows-server/group-policy/configure-quick-machine-recovery-via-group-policy",
  intune:"https://techcommunity.microsoft.com/blog/windows-itpro-blog/rethinking-windows-management-for-modern-it/4572664",
  resources:"https://techcommunity.microsoft.com/discussions/windowsserverinsiders/windows-server-2028-preview-resources---windows-server-vnext/4574213",
  amd:"https://techcommunity.microsoft.com/blog/windowsservernewsandbestpractices/expanding-ai-silicon-capabilities-on-windows-server-with-amd/4574513",
  depr:"https://learn.microsoft.com/en-us/windows-server/get-started/removed-deprecated-features-windows-server?tabs=ws28-preview",
  upg:"https://learn.microsoft.com/en-us/windows-server/get-started/install-upgrade-migrate",
  tls:"https://learn.microsoft.com/en-us/windows/win32/secauthn/tls-supported-groups-in-windows-11-24h2-and-later",
  wds:"https://support.microsoft.com/servicing/os/windows/docs/2026/09/windows-deployment-services-deprecation-in-the-next-windows-server-release",
  ps7mig:"https://learn.microsoft.com/en-us/powershell/scripting/whats-new/migrating-from-windows-powershell-51-to-powershell-7"
};
const STATUS={shipped:["Shipped in preview","st-shipped"],partial:["Partial","st-partial"],roadmap:["Announced only","st-roadmap"],reported:["Reported · unconfirmed","st-roadmap"],ea:["Early access","st-ea"]};

const F28=[
{id:"hardened",ic:"🛡️",name:"Hardened Server Core",cat:"Security",status:"shipped",build:"29706",
 sum:"New Server Core installs boot with hundreds of security settings already on, aligned with the CIS and DISA STIG benchmarks.",
 why:"It removes the gap between a fresh install and a hardened server. Before, admins had to apply baselines after setup, and many never did. The settings are written as policy under HKLM\\SOFTWARE\\Policies, so local changes can't quietly weaken them.",
 v25:"Compatible by default. You hardened the server afterwards with the Security Baseline, GPOs or your own scripts.",
 v28:"Secure by default from first boot, across six layers: identity and authentication, network exposure, cryptography (modern TLS and hybrid ML-KEM key exchange), privileged access, code integrity, and remote access and observability.",
 notes:["Applies to <b>new Server Core installs only</b>.","Legacy protocols, legacy authentication and some management tools or scripts may break.","Not hardened yet: NTLM blocking, Secure Boot and DMA requirements, kernel shadow stacks, print and RPC hardening, logon banner.","<code>gpresult</code> and RSOP report these settings as \"Not Configured\". Use MSHardenedPolicyEval to see what is in force.","Microsoft says the cmdlet names may change in a later preview flight."],
 ps:[{t:"Score and inspect",v:1,c:`# Show how well the server matches the hardened baseline
Get-MSHardenedPolicyScore | Format-Table Name, PassingPolicyCount, PolicyCount, Score

# List the policy categories
Get-MSHardenedPolicyCategories`},
 {t:"Disable (revert) one category",v:1,c:`# Preview first, then revert the RemoteManagement category
Restore-MSHardenedPolicy -Category RemoteManagement -WhatIf
Restore-MSHardenedPolicy -Category RemoteManagement`},
 {t:"Enable (re-apply) one category",v:1,c:`Set-MSHardenedPolicy -Category RemoteManagement -WhatIf
Set-MSHardenedPolicy -Category RemoteManagement`},
 {t:"CLI equivalent",v:1,c:`# Read-only evaluation (-v verbose, -ap apply, -rp revert, -l log)
& "$env:SystemRoot\\System32\\MSHardenedPolicyEval.exe" -v`}],
 src:["hardened","b29683","whatsnew"]},

{id:"tl",ic:"🔐",name:"Trusted Launch for Hyper-V VMs",cat:"Hyper-V",status:"partial",build:"29621",
 sum:"Gen 2 VMs can use Secure Boot, a virtual TPM and encrypted guest state together, in the same Trusted Launch model Azure uses.",
 why:"It protects VMs against bootkits, firmware tampering and theft of vTPM secrets at rest. Running this model on-premises brings your Hyper-V hosts closer to Azure's security level.",
 v25:"Gen 2 VMs support Secure Boot and a vTPM, but there is no Trusted Launch isolation type.",
 v28:"A new <code>-GuestStateIsolationType TrustedLaunch</code> option on <code>New-VM</code>, backed by the IGVmAgent service and the IsolatedGuestVm feature.",
 notes:["Not supported in this preview: moving the VM to another server, failover clusters, Hyper-V Replica, boot integrity verification, and Windows Admin Center."],
 ps:[{t:"Enable on the host",v:1,c:`Install-WindowsFeature -Name Hyper-V -IncludeManagementTools -Restart

New-Item -Path "HKLM:\\SOFTWARE\\Microsoft\\AszIgvmAgent" -Force
New-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\AszIgvmAgent" -Name "TvmWinServer" -Value 1 -PropertyType DWord -Force
Enable-WindowsOptionalFeature -Online -FeatureName "IsolatedGuestVm" -NoRestart

Get-Service -Name "IGVmAgent"`},
 {t:"Create and verify a Trusted Launch VM",v:1,c:`New-VM -Name "tl-vm01" -Generation 2 -GuestStateIsolationType TrustedLaunch \`
  -SwitchName "vSwitch" -VHDPath "D:\\VMs\\tl-vm01.vhdx" -Path "D:\\VMs"

(Get-VM -Name "tl-vm01").GuestStateIsolationType   # TrustedLaunch`},
 {t:"Disable on the host",v:0,c:`# Not documented. These are the reverse of the enable steps:
Disable-WindowsOptionalFeature -Online -FeatureName "IsolatedGuestVm"
Remove-ItemProperty -Path "HKLM:\\SOFTWARE\\Microsoft\\AszIgvmAgent" -Name "TvmWinServer"`}],
 src:["b29621","b29667"]},

{id:"refs",ic:"💾",name:"ReFS Boot",cat:"Storage",status:"shipped",build:"29531",
 sum:"You can install Windows on a ReFS-formatted system volume and boot from it, chosen in Setup.",
 why:"The system drive gets ReFS resilience: metadata checksums, optional integrity streams, online scrubbing and no offline chkdsk. Block cloning makes fixed VHDX creation and large file copies much faster. Volumes and files can reach 35 PB.",
 v25:"The boot volume must be NTFS. ReFS is for data volumes only.",
 v28:"You can choose ReFS for C: in Setup.",
 notes:["Requires UEFI. Gen 1 VMs aren't supported.","Setup creates a WinRE partition of at least 2 GB. If you delete it and extend C: into the space, you can only recover with a clean install.","There is no switch to convert an existing volume. You choose ReFS at install time."],
 ps:[{t:"Check the file system of the boot volume",v:1,c:`fsutil fsinfo volumeInfo C:

# Or with PowerShell
Get-Volume -DriveLetter C | Select-Object DriveLetter, FileSystemType`}],
 src:["refs","whatsnew"]},

{id:"nvmeof",ic:"⚡",name:"NVMe-over-Fabrics initiator",cat:"Storage",status:"partial",build:"29550",
 sum:"A built-in initiator for NVMe/TCP and NVMe/RDMA (RoCE and iWARP) that shows remote NVMe namespaces as local Windows disks.",
 why:"It has lower protocol overhead and latency than iSCSI. It runs over standard Ethernet or RDMA networks, so you get modern disaggregated storage without third-party initiators.",
 v25:"Remote block storage uses iSCSI or Fibre Channel.",
 v28:"A native NVMe-oF initiator, managed with <code>nvmeofutil.exe</code>.",
 notes:["Preview: command line only, no multipathing, and limited recovery from some network failures.","PowerShell cmdlets are not available yet."],
 ps:[{t:"Discover and connect (elevated)",v:1,c:`nvmeofutil.exe list -t ia                 # initiator adapters
nvmeofutil.exe list -t hg -ia 1           # host gateways

nvmeofutil.exe add -t sp -ia 1 -hg 1 -dy true -pi 0 \`
  -nq nqn.2014-08.org.example:subsys1 -ta 10.0.0.50 -ts 4420

nvmeofutil.exe connect -ia 1 -sp 1

Get-Disk   # the namespace appears as a disk`}],
 src:["nvmeof","whatsnew"]},

{id:"nvme",ic:"🚀",name:"Native NVMe storage, on by default",cat:"Storage",status:"partial",build:"n/a",
 sum:"Microsoft's Ignite blog says Windows Server 2028 \"adds native NVMe storage enabled by default\".",
 why:"A native NVMe stack avoids the old SCSI translation layer, which should lower latency and CPU use on fast flash storage.",
 v25:"Not detailed in the 2028 material.",
 v28:"The native NVMe stack is enabled by default.",
 notes:["No dedicated documentation, build number or performance figures are published yet."],
 ps:[],src:["ignite","nvmeof"]},

{id:"qmr",ic:"🩺",name:"Quick Machine Recovery",cat:"Resilience",status:"shipped",build:"29574",
 sum:"After repeated boot failures, the server starts a network-connected WinRE, downloads a Microsoft-published fix from Windows Update, applies it and reboots.",
 why:"If a bad update or driver bricks your servers, you don't have to visit each one at the console. It's a direct response to large outages like the one in 2024.",
 v25:"Backported with the October 2026 security update, but <b>disabled by default</b> on Windows Server.",
 v28:"Built in from build 29574.",
 notes:["It only helps when Microsoft has published a fix for the problem.","GPO path: Computer Configuration → Administrative Templates → System → Quick Machine Recovery. Settings: Enable Cloud Remediation, Enable Auto Remediation, Recovery Retry Interval (0–4320 min) and Total Recovery Wait Time (1–4320 min, default 180)."],
 ps:[{t:"Test the recovery flow (elevated)",v:1,c:`reagentc.exe /SetRecoveryTestmode
reagentc.exe /BootToRe
Restart-Computer`},
 {t:"Check WinRE status",v:0,c:`reagentc.exe /info`}],
 src:["whatsnew","b29602","qmrgp"]},

{id:"pqc",ic:"🧬",name:"Post-quantum TLS (hybrid ML-KEM)",cat:"Security",status:"partial",build:"≤29602",
 sum:"TLS can use hybrid key exchange groups: X25519_MLKEM768, SecP256r1_MLKEM768 and SecP384r1_MLKEM1024.",
 why:"It protects against \"harvest now, decrypt later\" attacks, where traffic recorded today could be decrypted by a future quantum computer.",
 v25:"For certificate signatures, AD CS already supports ML-DSA with the May 2026 update or later. Certificate signing and TLS key exchange are separate capabilities.",
 v28:"Hybrid post-quantum key exchange, included in the hardened Server Core cryptography layer. Microsoft has also announced automatic certificate management, with no details yet.",
 notes:["Known issue: a race condition can crash LSASS when a TLS server negotiates hybrid groups. The workaround is to disable the hybrid groups with TLS cmdlets or Group Policy (see the Microsoft Learn page on TLS supported groups)."],
 ps:[{t:"Inspect TLS groups",v:0,c:`# Not documented for 2028. Assumes the TLS module's curve cmdlets list the groups.
Get-TlsEccCurve`}],
 src:["b29706","tls","ignite"]},

{id:"entra",ic:"🪪",name:"Entra ID join and Intune management",cat:"Identity",status:"shipped",build:"29706",
 sum:"Join a server to Entra ID from Settings in the same way as a Windows 11 PC, sign in with Entra accounts, and manage it with Intune.",
 why:"For the first time, cloud-native identity and MDM come to Windows Server. You can manage servers without AD DS, use device compliance as a Conditional Access signal, and deploy baselines, apps and updates through Intune and Autopatch.",
 v25:"Management through AD and Group Policy, Azure Arc or WAC. There is no native Entra join or MDM path.",
 v28:"Settings → Accounts → Access work or school. Entra-joined servers enroll in Intune automatically. Hybrid-joined servers enroll through Group Policy.",
 notes:["Intune server enrollment is <b>off by default</b> in the preview and meant for non-production evaluation.","It works alongside Azure Arc: Intune manages the endpoint, and Arc handles infrastructure, monitoring and governance."],
 ps:[{t:"Check join state",v:0,c:`# dsregcmd is the standard Windows join-status tool. Not documented for 2028.
dsregcmd /status`}],
 src:["whatsnew","intune"]},

{id:"ps7",ic:"🐚",name:"PowerShell 7 included",cat:"Management",status:"shipped",build:"29706",
 sum:"PowerShell 7 ships with the OS. Windows PowerShell 5.1 stays installed alongside it.",
 why:"You no longer need to install PowerShell 7 yourself, and you can use it on day one. Windows PowerShell 5.1 is now deprecated, so this is the time to move.",
 v25:"Only Windows PowerShell 5.1 is included.",
 v28:"Build 29706 is reported to include PowerShell 7.6.9 (LTS) alongside Windows PowerShell 5.1. The patch version may change in later builds.",
 notes:["See Microsoft's guide to migrating from Windows PowerShell 5.1 to PowerShell 7."],
 ps:[{t:"Check versions",v:1,c:`pwsh -NoLogo -Command '$PSVersionTable.PSVersion'
powershell.exe -NoLogo -Command '$PSVersionTable.PSVersion'`}],
 src:["whatsnew","ps7mig","https://github.com/PowerShell/PowerShell/releases/tag/v7.6.9"]},

{id:"smb",ic:"📂",name:"SMB Policy Controller",cat:"Storage",status:"shipped",build:"29706",
 sum:"Declare what a share is for, such as departmental files or app data, and pick a security or performance profile. The controller applies the settings and corrects drift.",
 why:"You declare the share's purpose instead of setting dozens of SMB options by hand. It ends configuration drift and makes it easier to get SMB hardening right.",
 v25:"Each SMB setting is configured by hand with Set-SmbServerConfiguration and Set-SmbShare.",
 v28:"Profiles for each share and for the whole server, with automatic drift reconciliation.",
 notes:["Microsoft Learn says it is configured \"by using PowerShell\" but doesn't name the cmdlets yet."],
 ps:[],src:["whatsnew"]},

{id:"wac",ic:"🖥️",name:"WAC Virtualization Mode (vMode)",cat:"Management",status:"ga",build:"n/a",available_from:"2026-11-16",
 beforeLabel:"Project Honolulu / Windows Admin Center",afterLabel:"Windows Admin Center 2611",
 sum:"Virtualization Mode (vMode) became generally available in Windows Admin Center 2611 on November 16, 2026. Choose vMode to manage Hyper-V hosts and clusters together, or Administration Mode (aMode) for general server management.",
 why:"It gives a modern, free alternative to SCVMM for managing Hyper-V at scale.",
 v25:"Windows Admin Center has been a separate download since the Project Honolulu preview in 2017. It reached GA in April 2018, before Windows Server 2019 shipped.",
 v28:"vMode shipped in the Windows Admin Center installer, independently of the OS. Microsoft announced it alongside the Server 2028 preview, not as part of that preview build.",
 notes:["Microsoft documents vMode as an installer choice. The cited sources do not confirm a Windows Server 2028 Feature on Demand (FoD)."],
 ps:[],src:["https://techcommunity.microsoft.com/blog/windows-admin-center-blog/virtualization-mode-in-windows-admin-center-is-now-generally-available/4573651","https://learn.microsoft.com/windows-server/manage/windows-admin-center/deploy/install","ignite"]},

{id:"acme",ic:"📜",name:"ACME for AD CS?",cat:"Identity",status:"reported",build:"n/a",
 sum:`<a href="https://blog.graa.dev" onclick="event.stopPropagation()">Erik</a> heard ACME mentioned in connection with Active Directory Certificate Services at the Ignite 2026 Windows Server pre-day. Microsoft's public preview notes do not confirm ACME support.`,
 why:"ACME (Automatic Certificate Management Environment) is a standard protocol clients can use to request and renew certificates. Native AD CS support would simplify renewals for applications that already use ACME.",
 v25:"Existing AD CS deployments can use certificate autoenrollment. That mechanism is not ACME.",
 v28:`Microsoft describes an investment in <a href="${S.ignite}#:~:text=automatic%20certificate%20management">automatic certificate management</a>, but does not name ACME, specify an AD CS integration, or identify a build to test.`,
 notes:["Treat the pre-day report as a lead, not a rollout commitment."],ps:[],src:["ignite","whatsnew","https://www.rfc-editor.org/rfc/rfc8555"]},

{id:"cvm",ic:"🧱",name:"Confidential VMs",cat:"Hyper-V",status:"roadmap",build:"n/a",
 sum:"Microsoft says Confidential VM support \"begins a journey to support integrity-protected runtimes on supported CVM hardware\".",
 why:"Confidential VMs protect a VM's memory and runtime even from the host, which highly regulated workloads need.",
 v25:"Not supported on Hyper-V hosts running Windows Server.",
 v28:"Microsoft has announced the direction only. No build or commands yet.",
 notes:["Treat this as roadmap language."],ps:[],src:["ignite"]},

{id:"ai",ic:"🤖",name:"AI inference and accelerators",cat:"AI",status:"ea",build:"n/a",
 sum:"Tools to deploy inference environments and manage accelerators. Targeted runtimes are Foundry Local, Windows ML, vLLM and Llama.cpp. AMD Instinct MI350P support arrives in preview in the first half of 2027.",
 why:"It makes on-premises Windows Server a first-class platform for running AI models close to your data.",
 v25:"GPU partitioning and passthrough exist, but there are no inference-specific tools.",
 v28:"Available through an early access program (aka.ms/WS28InferenceEarlyAccess) with hardware requirements. It is not in the general Insider preview.",
 notes:["The AMD Instinct MI350P PCIe card has 144 GB of HBM3E memory."],ps:[],src:["ignite","amd"]}
];

