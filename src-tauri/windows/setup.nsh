Var KairosHasData
Var KairosBackupLog
Var KairosBackupStatus

LangString KairosBackupFailed 1033 "Kairos stopped before installing because it could not verify a backup.$\r$\nResult: $KairosBackupStatus$\r$\nLog: $KairosBackupLog"
LangString KairosBackupFailed 2052 "Kairos 无法确认备份成功，已停止安装。$\r$\n结果：$KairosBackupStatus$\r$\n日志：$KairosBackupLog"
LangString KairosBackupLogFailed 1033 "Kairos could not create the upgrade backup log in $KairosBackupLog. Installation has stopped."
LangString KairosBackupLogFailed 2052 "Kairos 无法在 $KairosBackupLog 创建升级备份日志，已停止安装。"

!macro KAIROS_DEFINE_BACKUP_FUNCTION
Function KairosBackupBeforeInstall
  Push $0
  StrCpy $KairosHasData "0"
  StrCpy $KairosBackupLog "$LOCALAPPDATA\${BUNDLEID}\installer-logs"
  ClearErrors
  CreateDirectory "$KairosBackupLog"
  ${If} ${Errors}
    Goto log_failed
  ${EndIf}
  GetTempFileName $0 "$KairosBackupLog"
  ${If} ${Errors}
    Goto log_failed
  ${EndIf}
  StrCpy $KairosBackupLog $0
  DetailPrint "Kairos upgrade backup log: $KairosBackupLog"

  InitPluginsDir
  File /oname=$PLUGINSDIR\kairos-backup.exe "${MAINBINARYSRCPATH}"
  ClearErrors
  ExecWait '"$PLUGINSDIR\kairos-backup.exe" --backup-before-update "$APPDATA\${BUNDLEID}" "$KairosBackupLog"' $KairosBackupStatus
  ${If} ${Errors}
    StrCpy $KairosBackupStatus "helper-launch-failed"
  ${EndIf}

  ClearErrors
  FileOpen $0 "$KairosBackupLog" a
  ${IfNot} ${Errors}
    FileSeek $0 0 END
    FileWrite $0 "NSIS backup helper result: $KairosBackupStatus$\r$\n"
    FileClose $0
  ${EndIf}
  DetailPrint "Kairos backup helper result: $KairosBackupStatus"
  Delete "$PLUGINSDIR\kairos-backup.exe"

  ${If} $KairosBackupStatus == "0"
    StrCpy $KairosHasData "1"
  ${ElseIf} $KairosBackupStatus != "10"
    MessageBox MB_OK|MB_ICONSTOP "$(KairosBackupFailed)" /SD IDOK
    SetErrorLevel 2
    Quit
  ${EndIf}
  Pop $0
  Return

  log_failed:
    MessageBox MB_OK|MB_ICONSTOP "$(KairosBackupLogFailed)" /SD IDOK
    SetErrorLevel 2
    Quit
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
