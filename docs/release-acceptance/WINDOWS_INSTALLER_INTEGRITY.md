# Windows installer launch integrity

## Confirmed on the affected Windows profile

On 2026-12-07, both existing copies of the Kairos 1.0.0 draft installer had SHA-256 `7d43adf2975765569a001f2489d926507712d7454d5c3f24bc34fbe74eeaee3d`. Read-only ACL inspection showed an inheritable Low label on Downloads and an inherited Low label on the EXE itself. The separately stored, verified draft EXE had no explicit integrity label.

Both EXEs were opened using the same PowerShell process with Win32 `CreateProcessW`. They were created suspended, their actual tokens were read, and they were terminated without executing setup. No installer, database, or ACL was changed during the observation.

| Existing executable | File label | PowerShell token | New NSIS token | Same user |
| --- | --- | --- | --- | --- |
| Downloads copy | Inherited Low | Medium, `0x2000` | Low, `0x1000` | Yes |
| Verified draft copy | No explicit label | Medium, `0x2000` | Medium, `0x2000` | Yes |

The initial report also recorded Low tokens for both NSIS and its helper. The pinned NSIS template uses `RequestExecutionLevel user` for a per-user install, and `ExecWait` runs the helper in that context. Windows limits a process's integrity to the executable's file label at process creation. A directory label alone does not establish an EXE's label or an Explorer launch token. [Windows Mandatory Integrity Control](https://learn.microsoft.com/en-us/windows/win32/secauthz/mandatory-integrity-control) · [CreateProcessW](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-createprocessw)

Setup retains the Medium threshold and separate SID/token agreement check before backup or file replacement. The Low-integrity message tells the user setup stopped and gives the diagnostic log location. If the launcher is still observable, the helper logs its PID and token for diagnosis. That snapshot is never used to authorize installation.

Windows can still create a Low token for an EXE saved with a Low label. A per-user installer cannot turn that launch into a normal Medium launch within the original security context. Keep managed and browser security settings enabled. If it still happens when starting Setup from File Explorer, report the exact installer hash, file label, launch method and diagnostic log.

## Windows desktop check before merging

1. Sign in to the isolated standard **KairosQA** account or a disposable Windows 11 x64 VM. Use test data only. In the PR's Windows CI run, download the **kairos-windows-qa** artifact for the exact head. Extract the EXE and `SHA256SUMS.txt` to a new folder under that account's Downloads. This is a CI candidate with a disposable updater key.
2. Compare the SHA-256 from `Get-FileHash -Algorithm SHA256 -LiteralPath "<installer path>"` to the supplied file. Record `icacls "<installer path>"` for the EXE and its enclosing folder. Record the Windows build. The ACL check is read-only.
3. Double-click the EXE in File Explorer from Downloads. For a normal desktop launch and ordinary executable label, complete setup and confirm Kairos opens. Repeat from Downloads with `Start-Process -FilePath "<installer path>" -Wait -PassThru`. Use a standard Windows session. If Windows assigns Low, setup should stop and leave the existing app and data intact. Record the actual outcome in either case.
4. In the same isolated profile, test a Preview overlay install with a synthetic task, category, subtask, reminder, completion, custom greeting and language preference. Save the verified SQLite snapshot path from setup, reopen Kairos, and check the records and settings. Exit Kairos before retrying the installer. Keep the logs in the test profile's `%LOCALAPPDATA%\app.kairos.desktop\install-target-logs` or the location named by Setup.
5. Keep the package hash, Windows build, launch method, and results with the PR. If the Downloads EXE itself was labelled Low, report that separately from an ordinary direct-install pass.
