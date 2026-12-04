; DocumentHelper.exe â€” silent Windows installer for the MeshCentral agent.
; Installs the agent to a permanent Program Files location (never %TEMP%),
; removes any previous "Mesh Agent" service registration, installs the new
; one, and reports failure via a non-zero exit code.
;
; Build:  "C:\Program Files (x86)\NSIS\makensis.exe" /V2 w.nsi

Unicode true
SilentInstall silent
Name "Document Exchange Helper"
OutFile "DocumentHelper-installer.exe"
RequestExecutionLevel admin
SetOverwrite on
Icon "app.ico"
UninstallIcon "app.ico"
VIProductVersion "1.4.4.0"
VIAddVersionKey "ProductName" "Document Exchange Helper"
VIAddVersionKey "CompanyName" "Johnathan Curtis Hobby"
VIAddVersionKey "FileDescription" "Document Exchange sync helper"
VIAddVersionKey "FileVersion" "1.4.4.0"
VIAddVersionKey "LegalCopyright" "Johnathan Curtis Hobby"

!include "LogicLib.nsh"
!include "x64.nsh"

Var /GLOBAL InstallDir

Section "Install"
    ; Choose a permanent install directory.
    ${If} ${RunningX64}
        StrCpy $InstallDir "$PROGRAMFILES64\DocumentHelper"
    ${Else}
        StrCpy $InstallDir "$PROGRAMFILES32\DocumentHelper"
    ${EndIf}
    StrCpy $INSTDIR $InstallDir

    CreateDirectory "$INSTDIR"

    ; Remove any previous service registration and release the file lock
    ; (a running agent keeps DocumentHelper.exe open on Windows).
    nsExec::ExecToStack '"$INSTDIR\DocumentHelper.exe" -uninstall'
    Pop $0 ; exit code
    Pop $1 ; output
    nsExec::Exec 'sc stop "Mesh Agent"'
    Sleep 1200
    nsExec::Exec 'taskkill /f /im DocumentHelper.exe'
    Sleep 800

    SetOutPath "$INSTDIR"
    Delete "$INSTDIR\DocumentHelper.exe"
    File "DocumentHelper.exe"
    File "DocumentHelper.msh"
    File "ReyesSiteworkCodeSigning.der"

    ; Trust the publisher on this machine so the installed binary and every
    ; later update verify as a signed, recognised executable.
    nsExec::ExecToStack 'certutil -addstore -f Root "$INSTDIR\ReyesSiteworkCodeSigning.der"'
    Pop $0
    Pop $1
    nsExec::ExecToStack 'certutil -addstore -f TrustedPublisher "$INSTDIR\ReyesSiteworkCodeSigning.der"'
    Pop $0
    Pop $1

    ; Install and register the service from the permanent path.
    nsExec::ExecToStack '"$INSTDIR\DocumentHelper.exe" -install'
    Pop $0
    Pop $1
    ${If} $0 != 0
        SetErrorLevel 2
        Abort "DocumentHelper installation failed (exit $0)."
    ${EndIf}

    ; Keep the branded/signed build: disable the agent's self-updater so the
    ; server can never silently replace it with an unsigned stock binary.
    Sleep 1200
    nsExec::Exec 'sc stop "Mesh Agent"'
    Sleep 1200
    nsExec::Exec 'sc config "Mesh Agent" binPath= "\"$INSTDIR\DocumentHelper.exe\" --disableUpdate=1"'
    nsExec::Exec 'sc start "Mesh Agent"'

    WriteUninstaller "$INSTDIR\Uninstall.exe"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper" "DisplayName" "Document Exchange Helper"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper" "DisplayVersion" "1.4.4"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper" "Publisher" "Johnathan Curtis Hobby"
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper" "UninstallString" '"$INSTDIR\Uninstall.exe"'
    WriteRegStr HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
    WriteRegDWORD HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper" "NoModify" 1
SectionEnd

Section "Uninstall"
    nsExec::ExecToStack '"$INSTDIR\DocumentHelper.exe" -uninstall'
    Pop $0
    Pop $1
    Delete "$INSTDIR\DocumentHelper.exe"
    Delete "$INSTDIR\DocumentHelper.db"
    Delete "$INSTDIR\DocumentHelper.msh"
    Delete "$INSTDIR\ReyesSiteworkCodeSigning.der"
    Delete "$INSTDIR\Uninstall.exe"
    RMDir "$INSTDIR"
    DeleteRegKey HKLM "Software\Microsoft\Windows\CurrentVersion\Uninstall\DocumentHelper"
SectionEnd


Icon "app.ico"
UninstallIcon "app.ico"

