Var KairosHasData

LangString KairosBackupFailed 1033 "Kairos could not back up the existing data. Check the backup folder and try again."
LangString KairosBackupFailed 2052 "Kairos 无法备份现有数据。请检查备份文件夹后重试。"

!macro NSIS_HOOK_PREINSTALL
  StrCpy $KairosHasData "0"
  ${If} ${FileExists} "$APPDATA\${BUNDLEID}\kairos.sqlite3"
    StrCpy $KairosHasData "1"
    InitPluginsDir
    File /oname=$PLUGINSDIR\kairos-backup.exe "${MAINBINARYSRCPATH}"
    ClearErrors
    ExecWait '"$PLUGINSDIR\kairos-backup.exe" --backup-before-update' $0
    ${If} ${Errors}
    ${OrIf} $0 <> 0
      MessageBox MB_OK|MB_ICONSTOP "$(KairosBackupFailed)" /SD IDOK
      SetErrorLevel 2
      Abort
    ${EndIf}
    Delete "$PLUGINSDIR\kairos-backup.exe"
  ${EndIf}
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
