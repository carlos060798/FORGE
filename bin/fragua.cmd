@echo off
rem Orden «fragua» en Windows (ADR-56, propuesta): ejecuta la CLI de esta copia del paquete.
setlocal
set "NoDefaultCurrentDirectoryInExePath=1"
node "%~dp0..\cli\index.js" %*
