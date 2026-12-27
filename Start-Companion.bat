@echo off
set ELECTRON_RUN_AS_NODE=
set "PROJECT_DIR=%~dp0"
if "%PROJECT_DIR:~-1%"=="\" set "PROJECT_DIR=%PROJECT_DIR:~0,-1%"
cd /d "%PROJECT_DIR%"
start "" "%PROJECT_DIR%\node_modules\electron\dist\electron.exe" "%PROJECT_DIR%"
