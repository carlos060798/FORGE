@echo off
rem Quita Fragua de este usuario: se abre con doble clic.
rem Abre instalador.ps1 con permiso para ejecutarse SOLO en esta ventana: no cambia la configuracion del equipo.
setlocal DisableDelayedExpansion
title Quitar Fragua
if not exist "%~dp0instalador.ps1" goto falta
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0instalador.ps1" -Desinstalar %*
set "CODIGO=%ERRORLEVEL%"
if "%CODIGO%"=="1" goto bloqueado
goto fin

:falta
echo.
echo   Falta el archivo instalador.ps1, que va junto a este.
echo   Suele pasar al abrirlo desde dentro del archivo comprimido (.zip).
echo.
echo   Que hacer: cierra esta ventana, pulsa el .zip con el boton derecho,
echo   elige "Extraer todo" y abre este archivo en la carpeta que se crea.
set "CODIGO=2"
goto fin

:bloqueado
echo.
echo   Windows no ha dejado abrir el instalador, o se ha cerrado antes de tiempo.
echo   En un equipo del trabajo o de estudios puede ser una norma de quien lo administra.
echo.
echo   Que hacer: no intentes saltarte el bloqueo. Ensena esta ventana a quien
echo   administra el equipo, o usa un equipo propio.

:fin
echo.
echo   Pulsa una tecla para cerrar esta ventana.
pause >nul
exit /b %CODIGO%
