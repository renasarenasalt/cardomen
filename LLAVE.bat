@echo off
rem Doble clic una sola vez: crea la llave de las actualizaciones.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\llave.ps1"
echo.
pause
