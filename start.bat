@echo off
chcp 65001 >nul
title Aegis Alpha — 启动中...

echo.
echo   ╔══════════════════════════════════╗
echo   ║     Aegis Alpha 正在启动...     ║
echo   ╚══════════════════════════════════╝
echo.

:: 确保 data 目录存在
if not exist "data" mkdir "data"

:: 启动后端 — 从 PATH 中找 python，不再硬编码路径
echo [1/2] 启动后端服务 (端口 8003)...
start "Aegis Alpha 后端" cmd /c "cd /d D:\gao\xue\ai\backend && python -m uvicorn aegis.main:app --host 0.0.0.0 --port 8003 --reload"

:: 等后端就绪
echo        等待后端就绪...
timeout /t 4 /nobreak >nul

:: 启动前端
echo [2/2] 启动前端界面 (端口 5173)...
start "Aegis Alpha 前端" cmd /c "cd /d D:\gao\xue\ai\frontend && npx vite --host 127.0.0.1 --port 5173"

:: 等前端就绪
timeout /t 3 /nobreak >nul

:: 打开浏览器
echo.
echo   ✅ 启动完成，正在打开浏览器...
start http://localhost:5173

echo.
echo   💡 关闭方法：双击 stop.bat 或直接关掉两个命令行窗口
echo.
pause
