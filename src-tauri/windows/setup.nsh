!include TextFunc.nsh

Var KairosFileStatus
Var KairosFileDetail
Var KairosFileLog
Var KairosFileMarker
Var KairosInstallerPid

LangString KairosFileFailed 1033 "Kairos could not complete file installation ($KairosFileStatus).$\r$\n$KairosFileDetail$\r$\nLog: $KairosFileLog$\r$\nIf Kairos is in the notification area, choose Exit and wait for it to close. Start Setup from File Explorer while signed in as the usual Kairos user."
LangString KairosFileFailed 2052 "Kairos 未能完成安装文件写入（$KairosFileStatus）。$\r$\n$KairosFileDetail$\r$\n日志：$KairosFileLog$\r$\n如果 Kairos 仍在通知区域，请选择退出并等待程序关闭。请在平时使用 Kairos 的账户中，通过文件资源管理器重新打开安装程序。"

LangString KairosLowIntegrity 1033 "Setup stopped because Windows started it with Low integrity. Your Kairos data and installed files are unchanged.$\r$\n$\r$\nIf Downloads is restricted, download a fresh copy from the official Kairos release in your browser. Use Save As to choose a location your Windows policy allows for installers. Open the verified download in File Explorer.$\r$\n$\r$\nIf your device policy blocks installation, contact your administrator. Keep Windows security protections enabled.$\r$\nLog: $KairosFileLog"
LangString KairosLowIntegrity 2052 "Windows 以低完整性启动了安装程序，安装已停止。你的 Kairos 数据和已安装文件保持原样。$\r$\n$\r$\n如果「下载」文件夹受限，请用浏览器从 Kairos 官方发布页重新下载，在「另存为」中选择 Windows 策略允许用于安装程序的位置，并在确认下载文件无误后用文件资源管理器打开。$\r$\n$\r$\n如果设备策略禁止安装，请联系管理员。请保持 Windows 安全防护开启。$\r$\n日志：$KairosFileLog"

!macro KAIROS_CHECK_FILE_RESULT
  ClearErrors
  FileOpen $0 "$PLUGINSDIR\kairos-files.result" r
  IfErrors kairos_file_failed
  FileReadUTF16LE $0 $KairosFileDetail
  FileReadUTF16LE $0 $KairosFileLog
  FileReadUTF16LE $0 $KairosFileMarker
  FileClose $0
  Delete "$PLUGINSDIR\kairos-files.result"
  ${TrimNewLines} "$KairosFileDetail" $KairosFileDetail
  ${TrimNewLines} "$KairosFileLog" $KairosFileLog
  ${TrimNewLines} "$KairosFileMarker" $KairosFileMarker
  DetailPrint "Kairos installation target log: $KairosFileLog"
  StrCmp $KairosFileMarker "KAIROS_INSTALL_RESULT_V1" 0 kairos_file_failed
  StrCmp $KairosFileStatus "0" 0 kairos_file_failed
!macroend

!macro KAIROS_RUN_FILE_HELPER MODE
  Push $0
  StrCpy $KairosFileDetail "Could not extract or run the installation file helper."
  StrCpy $KairosFileLog "-"
  StrCpy $KairosFileMarker ""
  StrCpy $KairosFileStatus "prepare-file-helper"
  ClearErrors
  InitPluginsDir
  IfErrors kairos_file_failed
  SetOverwrite try
  File /oname=$PLUGINSDIR\kairos-files.exe "${MAINBINARYSRCPATH}"
  IfErrors kairos_file_failed
  SetOverwrite on
  System::Call 'kernel32::GetCurrentProcessId() i.s'
  Pop $KairosInstallerPid
  ClearErrors
  ExecWait '"$PLUGINSDIR\kairos-files.exe" --install-files "${MODE}" $KairosInstallerPid "$INSTDIR" "${MAINBINARYNAME}.exe" "$PLUGINSDIR\kairos-payload" "$LOCALAPPDATA" "$TEMP" "$PLUGINSDIR\kairos-files.result"' $KairosFileStatus
  IfErrors kairos_file_failed
  Delete "$PLUGINSDIR\kairos-files.exe"
  !insertmacro KAIROS_CHECK_FILE_RESULT
  Pop $0
!macroend

!macro KAIROS_STAGE_FILE PATH SOURCE
  ClearErrors
  File "/oname=${PATH}" "${SOURCE}"
  IfErrors +2
  IfFileExists "$OUTDIR\${PATH}" +3
  StrCpy $KairosFileDetail "Extract to private staging: ${PATH}"
  Call KairosInstallationFailed
!macroend

!macro KAIROS_DEFINE_INSTALL_FUNCTIONS
Function KairosInstallationFailed
  DetailPrint "$KairosFileDetail"
  ${If} $KairosFileStatus == "31"
  ${AndIf} $KairosFileMarker == "KAIROS_INSTALL_RESULT_V1"
    MessageBox MB_OK|MB_ICONSTOP "$(KairosLowIntegrity)" /SD IDOK
  ${Else}
    MessageBox MB_OK|MB_ICONSTOP "$(KairosFileFailed)" /SD IDOK
  ${EndIf}
  SetErrorLevel 3
  Quit
FunctionEnd

Function KairosCheckInstallationContext
  !insertmacro KAIROS_RUN_FILE_HELPER check
  Return
  kairos_file_failed:
    Call KairosInstallationFailed
FunctionEnd

Function KairosApplyInstallationFiles
  !insertmacro KAIROS_RUN_FILE_HELPER apply
  Return
  kairos_file_failed:
    Call KairosInstallationFailed
FunctionEnd
!macroend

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
