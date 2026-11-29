; Instalador de GEOMAV Tours 360 (NSIS 3, Modern UI 2).
; Se compila con:  makensis -DVERSION=1.0.0 -DORIGEN=dist/win-unpacked -DSALIDA=dist/instalador.exe build/instalador.nsi
; Instala por usuario (no pide permisos de administrador).

Unicode true
!include "MUI2.nsh"
!include "FileFunc.nsh"

!define NOMBRE "GEOMAV Tours 360"
!define EMPRESA "GEOMAV SpA"
!define EXE "GEOMAV Tours 360.exe"
!define CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\GEOMAVTours360"

Name "${NOMBRE}"
OutFile "${SALIDA}"
InstallDir "$LOCALAPPDATA\Programs\${NOMBRE}"
InstallDirRegKey HKCU "Software\${EMPRESA}\${NOMBRE}" "Carpeta"
RequestExecutionLevel user
SetCompressor /SOLID lzma
BrandingText "${EMPRESA} · geomav.me"

VIProductVersion "${VERSION}.0"
VIAddVersionKey /LANG=3082 "ProductName" "${NOMBRE}"
VIAddVersionKey /LANG=3082 "CompanyName" "${EMPRESA}"
VIAddVersionKey /LANG=3082 "FileDescription" "Instalador de ${NOMBRE}"
VIAddVersionKey /LANG=3082 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=3082 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=3082 "LegalCopyright" "© 2026 ${EMPRESA}"

!define MUI_ICON "icon.ico"
!define MUI_UNICON "icon.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Instalar ${NOMBRE} ${VERSION}"
!define MUI_WELCOMEPAGE_TEXT "Editor de recorridos virtuales 360° de GEOMAV.$\r$\n$\r$\nCrea tours con panoramas, enlaces, fichas, planos con radar, comparador de fechas con cortina, modelos 3D y más. Funciona sin internet.$\r$\n$\r$\nPulsa Siguiente para continuar."
!define MUI_FINISHPAGE_RUN "$INSTDIR\${EXE}"
!define MUI_FINISHPAGE_RUN_TEXT "Abrir ${NOMBRE}"
!define MUI_FINISHPAGE_LINK "geomav.me"
!define MUI_FINISHPAGE_LINK_LOCATION "https://geomav.me"

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_LICENSE "licencia.txt"
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "Spanish"

Function .onInit
  ; Actualización silenciosa (/S, lanzada por la app): esperar hasta 15 s a que la app se cierre.
  IfSilent 0 interactivo
  StrCpy $1 0
  espera:
    FindWindow $0 "" "${NOMBRE}"
    StrCmp $0 0 listo
    IntOp $1 $1 + 1
    IntCmp $1 30 listo
    Sleep 500
    Goto espera
  listo:
    Sleep 800
    Return
  interactivo:
  ; Si la app está abierta, pedir que se cierre antes de actualizar.
  FindWindow $0 "" "${NOMBRE}"
  StrCmp $0 0 +2
  MessageBox MB_OK|MB_ICONEXCLAMATION "Cierra ${NOMBRE} antes de continuar con la instalación." /SD IDOK
FunctionEnd

Function .onInstSuccess
  ; Tras una actualización silenciosa, volver a abrir la app.
  IfSilent 0 +2
  Exec '"$INSTDIR\${EXE}"'
FunctionEnd

Section "Programa" SecPrograma
  SectionIn RO
  SetOutPath "$INSTDIR"
  RMDir /r "$INSTDIR\resources"
  File /r "${ORIGEN}\*.*"
  File "licencia.txt"

  CreateShortcut "$DESKTOP\${NOMBRE}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateDirectory "$SMPROGRAMS\${NOMBRE}"
  CreateShortcut "$SMPROGRAMS\${NOMBRE}\${NOMBRE}.lnk" "$INSTDIR\${EXE}" "" "$INSTDIR\${EXE}" 0
  CreateShortcut "$SMPROGRAMS\${NOMBRE}\Desinstalar ${NOMBRE}.lnk" "$INSTDIR\Desinstalar.exe"

  WriteUninstaller "$INSTDIR\Desinstalar.exe"
  WriteRegStr HKCU "Software\${EMPRESA}\${NOMBRE}" "Carpeta" "$INSTDIR"
  WriteRegStr HKCU "${CLAVE}" "DisplayName" "${NOMBRE}"
  WriteRegStr HKCU "${CLAVE}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${CLAVE}" "Publisher" "${EMPRESA}"
  WriteRegStr HKCU "${CLAVE}" "URLInfoAbout" "https://geomav.me"
  WriteRegStr HKCU "${CLAVE}" "DisplayIcon" "$INSTDIR\${EXE}"
  WriteRegStr HKCU "${CLAVE}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${CLAVE}" "UninstallString" '"$INSTDIR\Desinstalar.exe"'
  WriteRegDWORD HKCU "${CLAVE}" "NoModify" 1
  WriteRegDWORD HKCU "${CLAVE}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${CLAVE}" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\${NOMBRE}.lnk"
  RMDir /r "$SMPROGRAMS\${NOMBRE}"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${CLAVE}"
  DeleteRegKey HKCU "Software\${EMPRESA}\${NOMBRE}"
  ; Los tours del usuario no se tocan: viven donde él los guardó (ZIP).
SectionEnd
