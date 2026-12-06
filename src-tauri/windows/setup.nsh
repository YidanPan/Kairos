!include TextFunc.nsh

Var KairosHasData
Var KairosBackupVerified
Var KairosBackupLog
Var KairosBackupStatus
Var KairosBackupPath
Var KairosPrimaryLog
Var KairosFallbackLog
Var KairosBackupDetail
Var KairosFailureStage

LangString KairosBackupFailed 1033 "Kairos stopped before replacing the installed app.$\r$\nStage: $KairosFailureStage ($KairosBackupStatus)$\r$\n$KairosBackupDetail$\r$\n$KairosPrimaryLog$\r$\n$KairosFallbackLog$\r$\nLog: $KairosBackupLog"
LangString KairosBackupFailed 2052 "Kairos 已停止安装，尚未替换旧程序。$\r$\n阶段：$KairosFailureStage（$KairosBackupStatus）$\r$\n$KairosBackupDetail$\r$\n$KairosPrimaryLog$\r$\n$KairosFallbackLog$\r$\n日志：$KairosBackupLog"
LangString KairosLogWriteFailed 1033 "Write or flush the backup log"
LangString KairosLogWriteFailed 2052 "写入或保存备份日志"
LangString KairosLogDirectoryFailed 1033 "Initialize the primary and fallback log directories"
LangString KairosLogDirectoryFailed 2052 "初始化主日志目录和备用日志目录"
LangString KairosProfileFailed 1033 "Verify the Windows user profile"
LangString KairosProfileFailed 2052 "核对当前 Windows 用户配置目录"
LangString KairosDatabaseOpenFailed 1033 "Read the original database"
LangString KairosDatabaseOpenFailed 2052 "读取原数据库"
LangString KairosSqliteBackupFailed 1033 "Create the SQLite snapshot"
LangString KairosSqliteBackupFailed 2052 "创建 SQLite 快照"
LangString KairosIntegrityFailed 1033 "Verify database integrity and foreign keys"
LangString KairosIntegrityFailed 2052 "验证数据库完整性和外键"
LangString KairosSaveFailed 1033 "Save and reopen the backup file"
LangString KairosSaveFailed 2052 "保存并重新打开备份文件"
LangString KairosHelperFailed 1033 "Run the backup helper and read its diagnostic response"
LangString KairosHelperFailed 2052 "运行备份程序并读取诊断结果"
LangString KairosFallbackNotice 1033 "Kairos used the Windows temporary folder for its upgrade backup log:$\r$\n$KairosBackupLog"
LangString KairosFallbackNotice 2052 "Kairos 已将升级备份日志保存到 Windows 临时目录：$\r$\n$KairosBackupLog"
LangString KairosSnapshotFallbackNotice 1033 "Kairos saved the verified upgrade backup in a persistent fallback location:$\r$\n$KairosBackupPath"
LangString KairosSnapshotFallbackNotice 2052 "Kairos 已将校验通过的升级备份保存在备用持久位置：$\r$\n$KairosBackupPath"

!macro KAIROS_DEFINE_BACKUP_FUNCTION
Function KairosBackupBeforeInstall
  ; The maintenance page can remove an older installation before the install section.
  StrCmp $KairosBackupVerified "1" backup_done
  Push $0
  Push $1
  StrCpy $KairosHasData "0"
  StrCpy $KairosBackupLog "-"
  StrCpy $KairosFailureStage "$(KairosHelperFailed)"
  StrCpy $KairosBackupDetail "-"
  StrCpy $KairosBackupStatus "prepare-helper"
  ClearErrors
  InitPluginsDir
  IfErrors backup_failed
  File /oname=$PLUGINSDIR\kairos-backup.exe "${MAINBINARYSRCPATH}"
  IfErrors backup_failed

  ClearErrors
  ; ExecWait inherits the per-user installer's token. The helper checks Roaming
  ; and LocalAppData against the shell folders resolved under that token.
  ExecWait '"$PLUGINSDIR\kairos-backup.exe" --backup-before-update "$APPDATA\${BUNDLEID}" "$LOCALAPPDATA" "$TEMP" "$PLUGINSDIR\kairos-backup.result"' $KairosBackupStatus
  ${If} ${Errors}
    StrCpy $KairosBackupStatus "helper-launch-failed"
    Goto backup_failed
  ${EndIf}
  Delete "$PLUGINSDIR\kairos-backup.exe"

  ClearErrors
  FileOpen $0 "$PLUGINSDIR\kairos-backup.result" r
  IfErrors backup_failed
  FileReadUTF16LE $0 $KairosPrimaryLog
  FileReadUTF16LE $0 $KairosFallbackLog
  FileReadUTF16LE $0 $KairosBackupLog
  FileReadUTF16LE $0 $KairosBackupDetail
  FileReadUTF16LE $0 $KairosBackupPath
  FileReadUTF16LE $0 $1
  FileClose $0
  ${TrimNewLines} "$KairosPrimaryLog" $KairosPrimaryLog
  ${TrimNewLines} "$KairosFallbackLog" $KairosFallbackLog
  ${TrimNewLines} "$KairosBackupLog" $KairosBackupLog
  ${TrimNewLines} "$KairosBackupDetail" $KairosBackupDetail
  ${TrimNewLines} "$KairosBackupPath" $KairosBackupPath
  ${TrimNewLines} "$1" $1
  StrCmp $1 "KAIROS_BACKUP_RESULT_V1" 0 backup_failed

  DetailPrint "$KairosPrimaryLog"
  DetailPrint "$KairosFallbackLog"
  DetailPrint "Kairos upgrade backup log: $KairosBackupLog"
  DetailPrint "Kairos backup helper result: $KairosBackupStatus — $KairosBackupDetail"
  ${Switch} $KairosBackupStatus
    ${Case} "0"
      StrCpy $KairosFailureStage "$(KairosSaveFailed)"
      ; Require a real, nonempty published backup as well as the helper's verified result.
      ClearErrors
      FileOpen $0 "$KairosBackupPath" r
      IfErrors backup_failed
      FileReadByte $0 $1
      FileClose $0
      IfErrors backup_failed
      DetailPrint "Final snapshot path: $KairosBackupPath"
      StrCpy $KairosHasData "1"
      Goto backup_verified
    ${Case} "10"
      Goto backup_verified
    ${Case} "13"
      StrCpy $KairosFailureStage "$(KairosLogWriteFailed)"
      ${Break}
    ${Case} "14"
      StrCpy $KairosFailureStage "$(KairosLogDirectoryFailed)"
      ${Break}
    ${Case} "16"
      StrCpy $KairosFailureStage "$(KairosProfileFailed)"
      ${Break}
    ${Case} "20"
      StrCpy $KairosFailureStage "$(KairosDatabaseOpenFailed)"
      ${Break}
    ${Case} "21"
      StrCpy $KairosFailureStage "$(KairosSqliteBackupFailed)"
      ${Break}
    ${Case} "22"
      StrCpy $KairosFailureStage "$(KairosIntegrityFailed)"
      ${Break}
    ${Case} "23"
      StrCpy $KairosFailureStage "$(KairosSaveFailed)"
      ${Break}
  ${EndSwitch}

  backup_failed:
    DetailPrint "$KairosFailureStage ($KairosBackupStatus)"
    MessageBox MB_OK|MB_ICONSTOP "$(KairosBackupFailed)" /SD IDOK
    SetErrorLevel 2
    Quit

  backup_verified:
    StrCpy $KairosBackupVerified "1"
    ${If} $KairosBackupDetail == "Verified persistent fallback snapshot."
    ${AndIf} $PassiveMode != 1
      MessageBox MB_OK|MB_ICONINFORMATION "$(KairosSnapshotFallbackNotice)" /SD IDOK
    ${EndIf}
    ${If} $KairosFallbackLog == "Fallback log directory: selected"
    ${AndIf} $PassiveMode != 1
      MessageBox MB_OK|MB_ICONINFORMATION "$(KairosFallbackNotice)" /SD IDOK
    ${EndIf}
    Pop $1
    Pop $0
  backup_done:
FunctionEnd
!macroend

!macro NSIS_HOOK_PREINSTALL
  Call KairosBackupBeforeInstall
!macroend


!macro NSIS_HOOK_POSTINSTALL
  WriteRegStr HKCU "Software\Classes\kairos-notify-${BUNDLEID}" "" "URL:Kairos reminder"
  WriteRegStr HKCU "Software\Classes\kairos-notify-${BUNDLEID}" "URL Protocol" ""
  WriteRegStr HKCU "Software\Classes\kairos-notify-${BUNDLEID}\shell\open\command" "" '$\"$INSTDIR\${MAINBINARYNAME}.exe$\" $\"%1$\"'
  ${If} $KairosHasData = "0"
    WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${BUNDLEID}" '$\"$INSTDIR\${MAINBINARYNAME}.exe$\"'
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegKey HKCU "Software\Classes\kairos-notify-${BUNDLEID}"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "${BUNDLEID}"
  ${EndIf}
!macroend
