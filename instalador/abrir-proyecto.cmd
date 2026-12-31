@echo off
rem Lo usa el acceso del escritorio: abre la carpeta del proyecto y una ventana con el siguiente paso.
rem %1 = carpeta donde esta la orden fragua   %2 = carpeta del proyecto
title Fragua
if not exist "%~2\" goto falta
cd /d "%~2"
set "PATH=%~1;%PATH%"
if not defined FRAGUA_SIN_VENTANAS start "" "%SystemRoot%\explorer.exe" "%~2"
where node >nul 2>nul
if errorlevel 1 goto sinnode
if not exist "%~1\fragua.cmd" goto sinfragua
call "%~1\fragua.cmd"
echo.
echo   Esta ventana es la TERMINAL, abierta en la carpeta de tu proyecto.
echo   Para volver a ver el siguiente paso, escribe  fragua  y pulsa Intro.
echo.
exit /b 0

:falta
echo.
echo   No encuentro la carpeta del proyecto. Puede que la hayas movido, borrado
echo   o cambiado de nombre.
echo   Que hacer: abre otra vez "Instalar Fragua" y elige la carpeta donde esta ahora.
exit /b 1

:sinnode
echo.
echo   No encuentro Node.js, el programa que Fragua necesita.
echo   Que hacer: abre otra vez "Instalar Fragua"; te dira como ponerlo.
exit /b 1

:sinfragua
echo.
echo   Fragua ya no esta instalada en este usuario.
echo   Que hacer: abre otra vez "Instalar Fragua".
exit /b 1
