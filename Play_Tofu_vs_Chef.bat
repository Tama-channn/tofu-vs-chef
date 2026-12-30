@echo off
title Tofu vs Chef - Launcher
cd /d "%~dp0"

echo Dang kiem tra server Tofu vs Chef...
powershell -NoProfile -Command "try { $c = New-Object System.Net.Sockets.TcpClient('127.0.0.1', 8080); $c.Close(); exit 0 } catch { exit 1 }"
if %errorlevel% neq 0 (
  echo Dang khoi dong server cuc bo tai http://localhost:8080/ ...
  start "Tofu vs Chef Server" /min powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"
  timeout /t 2 /nobreak >nul
) else (
  echo Server da dang chay san!
)

echo Dang mo trinh duyet...
start "" "http://localhost:8080/"
exit /b 0
