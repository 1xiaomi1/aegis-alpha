@echo off
chcp 65001 >nul
title Aegis Alpha — 关闭中...

echo.
echo   正在关闭 Aegis Alpha...
echo.

:: 关闭后端 (端口 8003)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":8003.*LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
    echo   ✅ 后端已关闭 (PID %%a)
)

:: 关闭前端 (端口 5173)
for /f "tokens=5" %%a in ('netstat -ano ^| findstr ":5173.*LISTENING"') do (
    taskkill /F /PID %%a >nul 2>&1
    echo   ✅ 前端已关闭 (PID %%a)
)

echo.
echo   Aegis Alpha 已完全关闭。
echo.
pause
