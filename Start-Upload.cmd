@echo off
setlocal
cd /d "%~dp0"
chcp 65001 >nul
where py >nul 2>&1
if not errorlevel 1 (
    py -3 -X utf8 tools\upload.py
) else (
    python -X utf8 tools\upload.py
)
if errorlevel 1 pause
