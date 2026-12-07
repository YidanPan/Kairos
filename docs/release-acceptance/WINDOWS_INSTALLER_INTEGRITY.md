# Windows installer launch integrity

## Confirmed on the affected Windows profile

On 2026-12-07, both existing copies of the Kairos 1.0.0 draft installer had SHA-256 `7d43adf2975765569a001f2489d926507712d7454d5c3f24bc34fbe74eeaee3d`. Read-only ACL inspection showed an inheritable Low label on Downloads and an inherited Low label on the EXE itself. The separately stored, verified draft EXE had no explicit integrity label.

Both EXEs were opened using the same PowerShell process with Win32 `CreateProcessW`. They were created suspended, their actual tokens were read, and they were terminated without executing setup. No installer, database, or ACL was changed during the observation.

| Existing executable | File label | PowerShell token | New NSIS token | Same user |
| --- | --- | --- | --- | --- |
| Downloads copy | Inherited Low | Medium, `0x2000` | Low, `0x1000` | Yes |
| Verified draft copy | No explicit label | Medium, `0x2000` | Medium, `0x2000` | Yes |

The maintainer's subsequent File Explorer double-click on the affected profile was also recorded. The installer log captured the observed launcher at Medium (`0x2000`), NSIS and its helper at Low (`0x1000`), and a Win32 5 stop. The recorded launcher PID still belonged to Explorer in that desktop session when checked.

In a separate controlled probe, the same Medium PowerShell launched three suspended processes from byte-identical copies. An ordinary copy and an ordinary copy with an Internet-zone `Zone.Identifier` both received Medium tokens. A copy created inside a test directory with an inheritable Low label received a Low token. These were process-token probes with no installer or Explorer UI execution. In particular, they do not test SmartScreen.

The initial report also recorded Low tokens for both NSIS and its helper. The pinned NSIS template uses `RequestExecutionLevel user` for a per-user install, and `ExecWait` runs the helper in that context. Windows limits a process's integrity to the executable's file label at process creation. A directory label alone does not establish an EXE's label or an Explorer launch token. [Windows Mandatory Integrity Control](https://learn.microsoft.com/en-us/windows/win32/secauthz/mandatory-integrity-control) · [CreateProcessW](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw)

Setup retains the Medium threshold and separate SID/token agreement check before backup or file replacement. The Low-integrity message tells the user setup stopped and gives the diagnostic log location. If the launcher is still observable, the helper logs its PID and token for diagnosis. That snapshot is never used to authorize installation.

### Scope of the finding

| Source | Evidence and conclusion |
| --- | --- |
| Directory inheritance | The affected Downloads has an explicit inheritable Low mandatory label. The EXE's Low label is inherited. The account profile root, Documents and the local Default profile's Downloads show no explicit Low label. This is specific to the affected path. |
| Windows | Downloads is normally the per-user known folder at `%USERPROFILE%\Downloads`. Windows treats an object without a mandatory label as Medium for integrity checks. A normal interactive Medium process can therefore launch an ordinary downloaded EXE at Medium. Redirection, security products and managed policies can change the outcome. [Windows known folders](https://learn.microsoft.com/en-us/windows/win32/shell/knownfolderid) · [Mandatory Integrity Control](https://learn.microsoft.com/en-us/windows/win32/secauthz/mandatory-integrity-control) |
| Browser | An Internet download can have Mark of the Web (`Zone.Identifier`). That stream is separate from a mandatory label. The examined Downloads copy has the inherited Low label and no `Zone.Identifier` stream. This observation does not identify which program saved the file or establish a browser-specific cause. [Windows Attachment Manager](https://learn.microsoft.com/en-us/windows/client-management/mdm/policy-csp-attachmentmanager) |
| Codex sandbox | Downloads has both Codex sandbox ACL entries and the Low label. Documents also has a Codex sandbox ACL entry. A group or capability ACE does not establish which process wrote the mandatory label. No local permission-change audit was available to attribute the label to a specific sandbox run, browser, or management policy. [Codex Windows sandbox design](https://openai.com/index/building-codex-windows-sandbox/) |

For an EXE already labelled Low, the stop is expected. Setup cannot elevate that launch inside the original security context. The dialog offers a browser **Save As** for a fresh download only in a location the device permits for normal installers. It does not move or relabel the existing EXE, start a second installer, request elevation, or change Windows security settings. If the device blocks the installation, stop and contact the administrator. If the message persists in an authorized location, record the installer hash, file label, launch method and diagnostic log.

## Windows 11 desktop acceptance for PR #16

| Scenario | Result | Evidence |
| --- | --- | --- |
| Fresh installation started from Downloads in File Explorer | PASS | Maintainer-confirmed native test in the isolated `KairosQA` Windows 11 profile. Double-clicking the downloaded installer started Setup and the installation completed without an unexpected error. |
| Existing Kairos Preview upgraded in place | PASS | Maintainer-confirmed native test in the same profile. Running the PR #16 installer over the existing Preview completed without an unexpected error. |

The maintainer identified the candidate as the PR #16 Windows installer. The published QA package for source commit `d207033e5aa03bb7709501cf6e3aa36c065b4e10` was independently verified to contain an EXE with SHA-256 `f610203a763e6cf6ff288f88a61f47c09c7fb6d145110489586fd47d44f676ac`. The specific EXE hash from the `KairosQA` profile, the Windows build number, the installed Preview build and native log or screenshot captures were not independently available. [QA artifact](https://github.com/YidanPan/Kairos/actions/runs/47728272135/artifacts/16021290885)

### Data preservation evidence

The Windows CI run that produced that candidate installed a historical Preview and performed the signed NSIS upgrade with synthetic data. It checked schema 8, SQLite integrity and foreign keys, and the expected task, category, linked subtask, reminder preferences, completion history, app settings and custom greeting in both the live database and the verified backup. It also compared the language settings file and checked that the database bytes were unchanged across installer rejection and repeat-install cases. The maintainer confirmed the two native install outcomes above. The detailed data checks come from the CI fixture, since no before-and-after record comparison from the `KairosQA` profile was available. [Windows CI log](https://github.com/YidanPan/Kairos/actions/runs/47728272135/job/146331478645)

## Repeatable Windows desktop test matrix

Use a fresh standard, non-admin account on a disposable Windows 11 x64 VM or clean test machine. Start the browser and File Explorer from its normal desktop. Leave Windows security and attachment settings at their defaults. Use only synthetic Kairos data. Keep evidence from the affected admin Downloads separate from the clean profile's default-path check.

| Scenario | Automated coverage | Windows 11 desktop acceptance |
| --- | --- | --- |
| Ordinary Downloads | Hosted Windows CI uses `Start-Process` on the actual NSIS package in Downloads, with both process tokens recorded. | Download in a browser to the default Downloads and double-click in Explorer as the standard user. Confirm the wizard opens without an elevation request and Kairos starts after setup. Record any browser or SmartScreen warning separately. |
| Inherited Low in Downloads | The hosted test writes the same NSIS bytes into a disposable Downloads directory with an inheritable Low label. Setup and its helper must run at Low, exit before backup with code 3, and preserve the existing install, database and language file. | An existing Low test profile can confirm the localized dialog and log path. Do not change the clean profile's folder permissions to run this case. |
| Ordinary user folder | Hosted CI runs the same installer from a standard LocalAppData test folder and checks repeat installation. | In the clean profile, also save a fresh copy to a normal user folder approved for installers, then double-click in Explorer. Keep OS protections enabled. |
| Preview overlay upgrade | Hosted CI installs the historical NSIS Preview and runs the signed update fixture, checking SQLite and the backup, tasks and related data, and language preference. | Install the historical Preview in the disposable profile. Create a test task with a category, subtask, reminder and completion, and set a custom greeting and language. Exit Kairos, run the candidate from Downloads, record the backup path and check the records and settings after reopening. |

Use the `kairos-windows-qa` artifact from the PR's exact head for the pre-merge check. It contains a test installer and `SHA256SUMS.txt`, and uses a disposable updater key. Open the downloaded ZIP in Explorer and extract its contents into Downloads. Compare the EXE's hash to the supplied checksum. When an approved release candidate exists, repeat the default-path check by downloading its **raw EXE** from GitHub Releases. The QA ZIP and a direct browser EXE download can produce different attachment metadata.

Record the Windows version and build, browser, download path, artifact hash, file and folder labels, and launch result. For supplementary evidence, `icacls "<path>"`, `Get-FileHash`, and `Get-Item -LiteralPath "<installer path>" -Stream "*"` are read-only checks. They are optional evidence collection commands and are not required to install Kairos. Keep the upgrade backup and the diagnostic log in the disposable profile.
