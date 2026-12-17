Unicode true
!include "x64.nsh"
!include "LogicLib.nsh"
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
  StrCpy $INSTDIR "${HOME}"
  IfFileExists "$INSTDIR\*.*" 0 ready
    MessageBox MB_OK|MB_ICONSTOP "The Commandary folder is in use. Uninstall the previous version and move any remaining files before installing."
    Abort
  ready:
FunctionEnd

Section "Commandary"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  File /r "payload\*"
  CreateShortcut "$SMPROGRAMS\Commandary.lnk" "$INSTDIR\Commandary.exe"
  WriteRegStr HKCU "${KEY}" "DisplayName" "Commandary (x64)"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Commandary.exe"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  StrCmp $INSTDIR "${HOME}" +2
    Abort "Unexpected installation path."
  ClearErrors
  Delete "$INSTDIR\Commandary.exe"
  IfErrors 0 +2
    Abort "Close Commandary and retry."
  !include "remove.nsh"
  Delete "$SMPROGRAMS\Commandary.lnk"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
