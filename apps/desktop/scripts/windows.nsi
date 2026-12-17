Unicode true
!include "x64.nsh"
!include "LogicLib.nsh"
!include "WinCore.nsh"
!define LINK "$SMPROGRAMS\Commandary.lnk"
!define HOME "$LOCALAPPDATA\Programs\Commandary"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Commandary"

Name "Commandary"
OutFile "Commandary-Setup-x64.exe"
RequestExecutionLevel user
SetCompressor /SOLID lzma
InstallDir "${HOME}"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles

Function .onInit
  ${IfNot} ${RunningX64}
    MessageBox MB_OK|MB_ICONSTOP "Commandary requires 64-bit Windows."
    Abort
  ${EndIf}
  SetShellVarContext current
  StrCpy $INSTDIR "${HOME}"
  IfFileExists "$INSTDIR\*.*" collision
  IfFileExists "${LINK}" collision
  ; Even an empty key belongs to someone else. Only ERROR_FILE_NOT_FOUND is safe.
  System::Call 'advapi32::RegOpenKeyExW(p ${HKEY_CURRENT_USER}, w "${KEY}", i 0, i 0x20019, *p .r1) i .r0'
  StrCmp $0 2 ready
  StrCmp $0 0 0 collision
  System::Call 'advapi32::RegCloseKey(p r1)'
  collision:
    MessageBox MB_OK|MB_ICONSTOP "Commandary's folder, Start menu shortcut or uninstall entry is already in use. Nothing was installed." /SD IDOK
    Abort
  ready:
FunctionEnd

Section "Commandary"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  File /r "payload\*"
  ; Keep the original link for an exact comparison during uninstall.
  CreateShortcut "$INSTDIR\Commandary.lnk" "$INSTDIR\Commandary.exe"
  System::Call 'kernel32::CopyFileW(w "$INSTDIR\Commandary.lnk", w "${LINK}", i 1) i .r0'
  ${If} $0 == 0
    Delete "$INSTDIR\Commandary.lnk"
    Abort "Could not create the shortcut. Run Uninstall.exe before retrying."
  ${EndIf}
  WriteRegStr HKCU "${KEY}" "DisplayName" "Commandary (x64)"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Commandary.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Function un.RemoveShortcut
  ClearErrors
  FileOpen $0 "$INSTDIR\Commandary.lnk" r
  IfErrors done
  FileOpen $1 "${LINK}" r
  IfErrors closeOriginal
  FileSeek $0 0 END $2
  FileSeek $1 0 END $3
  IfErrors keep
  StrCmp $2 $3 0 keep
  StrCmp $2 0 keep
  FileSeek $0 0 SET
  FileSeek $1 0 SET
  compare:
    FileReadByte $0 $4
    FileReadByte $1 $5
    IfErrors keep
    StrCmp $4 $5 0 keep
    IntOp $2 $2 - 1
    StrCmp $2 0 0 compare
  FileClose $1
  Delete "${LINK}"
  Goto closeOriginal
  keep:
    FileClose $1
  closeOriginal:
    FileClose $0
  done:
FunctionEnd

Section "Uninstall"
  SetShellVarContext current
  StrCmp $INSTDIR "${HOME}" +2
    Abort "Unexpected installation path."
  ClearErrors
  Delete "$INSTDIR\Commandary.exe"
  IfErrors 0 +2
    Abort "Close Commandary and retry."
  !include "remove.nsh"
  Call un.RemoveShortcut
  Delete "$INSTDIR\Commandary.lnk"
  ReadRegStr $0 HKCU "${KEY}" "InstallLocation"
  ReadRegStr $1 HKCU "${KEY}" "UninstallString"
  ${If} $0 == "$INSTDIR"
  ${AndIf} $1 == '"$INSTDIR\Uninstall.exe"'
    DeleteRegValue HKCU "${KEY}" "DisplayName"
    DeleteRegValue HKCU "${KEY}" "DisplayIcon"
    DeleteRegValue HKCU "${KEY}" "NoModify"
    DeleteRegValue HKCU "${KEY}" "NoRepair"
    DeleteRegValue HKCU "${KEY}" "UninstallString"
    DeleteRegValue HKCU "${KEY}" "InstallLocation"
    DeleteRegKey /ifempty HKCU "${KEY}"
  ${EndIf}
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
