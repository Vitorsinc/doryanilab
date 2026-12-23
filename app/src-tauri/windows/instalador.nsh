; Paso de "On my Path" (0.6.0 y anteriores) a DoryaniLab.
;
; Tauri identifica la instalacion por el nombre del producto: al cambiarlo, el instalador no reconoce la app
; anterior y quedarian las dos. Aqui se quita la antigua con su propio desinstalador cuando la nueva ya esta copiada.
; Los datos no se tocan: su carpeta depende del identificador (com.vitorsinc.onmypath), que no cambia.

!define ANTERIOR "On my Path"
!define ANTERIOR_EXE "on-my-path.exe"
!define ANTERIOR_CLAVE "Software\Microsoft\Windows\CurrentVersion\Uninstall\${ANTERIOR}"
!define CLAVE_RUN "Software\Microsoft\Windows\CurrentVersion\Run"

Var AnteriorDir
Var AnteriorRun
Var AnteriorMenu
Var AnteriorEscritorio
Var AnteriorCodigo

!macro NSIS_HOOK_PREINSTALL
  StrCpy $AnteriorDir ""
  ReadRegStr $AnteriorDir HKCU "${ANTERIOR_CLAVE}" "UninstallString"
  ${If} $AnteriorDir != ""
    ; Viene entre comillas: "C:\...\uninstall.exe"
    StrCpy $AnteriorDir $AnteriorDir -1 1
    ${GetParent} $AnteriorDir $AnteriorDir
    ${If} ${FileExists} "$AnteriorDir\uninstall.exe"
      !insertmacro CheckIfAppIsRunning "$AnteriorDir\${ANTERIOR_EXE}" "${ANTERIOR}"
    ${Else}
      StrCpy $AnteriorDir ""
    ${EndIf}
  ${EndIf}
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ${If} $AnteriorDir != ""
    ; El desinstalador borra los accesos directos y el arranque con Windows: se apunta antes lo que habia.
    ReadRegStr $AnteriorRun HKCU "${CLAVE_RUN}" "${ANTERIOR}"
    StrCpy $AnteriorMenu 0
    StrCpy $AnteriorEscritorio 0
    ${IfThen} ${FileExists} "$SMPROGRAMS\${ANTERIOR}.lnk" ${|} StrCpy $AnteriorMenu 1 ${|}
    ${IfThen} ${FileExists} "$DESKTOP\${ANTERIOR}.lnk" ${|} StrCpy $AnteriorEscritorio 1 ${|}

    ; "_?=" hace que se ejecute en su sitio y se pueda esperar a que acabe. Sin /DELETEAPPDATA no borra datos.
    ClearErrors
    ExecWait '"$AnteriorDir\uninstall.exe" /S _?=$AnteriorDir' $AnteriorCodigo
    ${If} ${Errors}
      StrCpy $AnteriorCodigo 1
    ${EndIf}

    ; Si falla, la antigua se queda como estaba, con su arranque.
    ${If} $AnteriorCodigo = 0
      ; Con "_?=" el desinstalador no puede borrarse a si mismo.
      Delete "$AnteriorDir\uninstall.exe"
      RMDir "$AnteriorDir"
      DeleteRegKey HKCU "${MANUKEY}\${ANTERIOR}"

      ${If} $AnteriorRun != ""
        WriteRegStr HKCU "${CLAVE_RUN}" "${PRODUCTNAME}" '"$INSTDIR\${MAINBINARYNAME}.exe" --oculta'
      ${EndIf}
      ; Al actualizar desde la app, el instalador no crea accesos directos: se reponen los que tuviera la antigua.
      ${If} $AnteriorMenu = 1
      ${AndIfNot} ${FileExists} "$SMPROGRAMS\${PRODUCTNAME}.lnk"
        CreateShortcut "$SMPROGRAMS\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
        !insertmacro SetLnkAppUserModelId "$SMPROGRAMS\${PRODUCTNAME}.lnk"
      ${EndIf}
      ${If} $AnteriorEscritorio = 1
      ${AndIfNot} ${FileExists} "$DESKTOP\${PRODUCTNAME}.lnk"
        CreateShortcut "$DESKTOP\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
        !insertmacro SetLnkAppUserModelId "$DESKTOP\${PRODUCTNAME}.lnk"
      ${EndIf}
    ${EndIf}
  ${EndIf}
!macroend
