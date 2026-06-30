"""自动更新服务 — 版本检查、下载、替换、重启"""

import hashlib
import json
import logging
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
import zipfile
from pathlib import Path
from typing import Optional
from urllib.parse import urlparse

import httpx

from aegis.config import settings

logger = logging.getLogger("aegis.updater")

# ── 下载状态跟踪 ──
_download_state: dict = {
    "active": False,
    "progress": 0,          # 0-100
    "status": "idle",        # idle / downloading / extracting / done / error
    "message": "",
    "version": "",
}


def _get_app_dir() -> Path:
    """获取应用安装目录（exe 所在目录）"""
    if getattr(sys, "frozen", False):
        return Path(sys.executable).parent
    return Path(__file__).parent.parent.parent.parent


def check_for_update() -> dict:
    """检查是否有新版本可用。

    从配置的 update_url 获取最新版本信息。
    返回格式：
    {
        "current": "0.2.0",
        "latest": "0.3.0",
        "has_update": true,
        "download_url": "https://...",
        "release_notes": "...",
        "error": null
    }
    """
    current = settings.app_version
    result = {
        "current": current,
        "latest": current,
        "has_update": False,
        "download_url": "",
        "release_notes": "",
        "error": None,
    }

    try:
        info = _fetch_latest_version_info()
        if info is None:
            if not settings.update_url:
                result["error"] = "未配置更新源（请在 .env 中设置 UPDATE_URL）"
            else:
                result["error"] = "无法获取更新信息，请检查网络连接"
            return result

        latest = info.get("version", "")
        if not latest:
            result["error"] = "更新信息格式错误"
            return result

        result["latest"] = latest
        result["download_url"] = info.get("download_url", "")
        result["release_notes"] = info.get("release_notes", "")

        if _compare_versions(latest, current) > 0:
            result["has_update"] = True

    except Exception as e:
        logger.exception("检查更新失败")
        result["error"] = f"检查更新失败：{e}"

    return result


def _fetch_latest_version_info() -> Optional[dict]:
    """从更新源获取最新版本信息。

    支持两种格式：
    1. GitHub Releases API（update_url 指向 GitHub API）
    2. 简单的 version.json（自定义服务器）
    """
    url = settings.update_url

    if not url:
        return None

    # 如果是 GitHub API 格式，构造请求
    headers = {"Accept": "application/json"}

    # 尝试 GitHub Releases API 格式
    if "api.github.com/repos" in url:
        try:
            resp = httpx.get(url, headers=headers, timeout=15, follow_redirects=True)
            resp.raise_for_status()
            data = resp.json()

            # GitHub Releases API 返回数组或单个 release
            if isinstance(data, list):
                # 过滤掉 prerelease，取最新的正式版
                releases = [r for r in data if not r.get("prerelease", False)]
                if not releases:
                    releases = data  # 没有正式版就用所有
                release = releases[0]
            else:
                release = data

            tag = release.get("tag_name", "").lstrip("v")
            body = release.get("body", "")

            # 找 .zip 或 .exe asset
            download_url = ""
            for asset in release.get("assets", []):
                name = asset.get("name", "")
                if name.endswith(".zip") or name.endswith(".exe"):
                    download_url = asset.get("browser_download_url", "")
                    break

            return {
                "version": tag,
                "download_url": download_url,
                "release_notes": body,
            }
        except Exception:
            logger.exception("GitHub API 格式解析失败，尝试直接 JSON 格式")

    # 简单 version.json 格式
    try:
        resp = httpx.get(url, headers=headers, timeout=15, follow_redirects=True)
        resp.raise_for_status()
        data = resp.json()
        return {
            "version": data.get("version", ""),
            "download_url": data.get("download_url", ""),
            "release_notes": data.get("release_notes", ""),
        }
    except Exception:
        logger.exception("获取更新信息失败")
        return None


def start_download(url: str, version: str) -> bool:
    """在后台线程开始下载更新包。

    下载完成后自动解压并准备替换脚本。
    """
    global _download_state

    if _download_state["active"]:
        return False

    _download_state = {
        "active": True,
        "progress": 0,
        "status": "downloading",
        "message": "开始下载...",
        "version": version,
    }

    thread = threading.Thread(target=_download_and_prepare, args=(url, version), daemon=True)
    thread.start()
    return True


def get_download_status() -> dict:
    """获取当前下载状态"""
    return dict(_download_state)


def _download_and_prepare(url: str, version: str):
    """后台执行：下载 -> 校验 -> 解压 -> 准备替换脚本"""
    global _download_state

    try:
        # 创建临时目录
        tmp_dir = Path(tempfile.gettempdir()) / f"aegis_alpha_update_{version}"
        tmp_dir.mkdir(parents=True, exist_ok=True)
        zip_path = tmp_dir / "update.zip"

        # ── 1. 下载 ──
        _download_state.update(status="downloading", message="正在下载更新包...", progress=0)

        with httpx.stream("GET", url, timeout=600, follow_redirects=True) as resp:
            resp.raise_for_status()
            total = int(resp.headers.get("content-length", 0))

            downloaded = 0
            with open(zip_path, "wb") as f:
                for chunk in resp.iter_bytes(chunk_size=512 * 1024):
                    f.write(chunk)
                    downloaded += len(chunk)
                    if total > 0:
                        progress = min(int(downloaded / total * 80), 80)
                        _download_state.update(
                            progress=progress,
                            message=f"下载中... {downloaded // 1024 // 1024} MB",
                        )

        _download_state.update(progress=80, status="extracting", message="正在解压...")

        # ── 2. 解压到临时目录 ──
        extract_dir = tmp_dir / "extracted"
        extract_dir.mkdir(exist_ok=True)

        with zipfile.ZipFile(zip_path, "r") as zf:
            zf.extractall(extract_dir)

        # 删除 zip（节省空间）
        zip_path.unlink(missing_ok=True)

        _download_state.update(progress=90, message="正在准备安装...")

        # ── 3. 生成替换脚本 ──
        app_dir = _get_app_dir()
        _write_update_script(extract_dir, app_dir, tmp_dir)

        _download_state.update(
            status="done",
            progress=100,
            message="下载完成，准备安装",
        )

    except Exception as e:
        logger.exception("下载更新失败")
        _download_state.update(
            active=False,
            status="error",
            message=f"下载失败：{e}",
        )


def apply_update_and_restart():
    """执行更新：启动替换脚本后退出当前进程。

    替换脚本流程：
    1. 等待 AegisAlpha.exe 进程退出
    2. 复制新文件覆盖旧文件
    3. 启动新版本
    """
    global _download_state

    tmp_dir = Path(tempfile.gettempdir()) / f"aegis_alpha_update_{_download_state['version']}"
    script_path = tmp_dir / "install_update.bat"

    if not script_path.exists():
        logger.error("更新脚本不存在：%s", script_path)
        return

    # 启动脚本（DETACHED — 与当前进程脱离）
    try:
        logger.info("启动更新脚本：%s", script_path)
        subprocess.Popen(
            str(script_path),
            creationflags=subprocess.CREATE_NEW_CONSOLE if sys.platform == "win32" else 0,
        )
    except Exception:
        logger.exception("启动更新脚本失败")
        return

    # 退出当前进程
    logger.info("准备退出以完成更新...")
    os._exit(0)


def _write_update_script(extract_dir: Path, app_dir: Path, tmp_dir: Path):
    """生成 Windows 批处理替换脚本。

    找到解压目录中的 AegisAlpha 目录，复制内容覆盖到 app_dir。
    """
    script = f"""@echo off
chcp 65001 >nul
title Aegis Alpha 更新安装

echo.
echo ┌────────────────────────────────────┐
echo │   Aegis Alpha 正在安装更新...       │
echo └────────────────────────────────────┘
echo.

:: 等待旧进程完全退出
echo 等待 AegisAlpha.exe 退出...
:wait_exit
timeout /t 2 /nobreak >nul
tasklist /FI "IMAGENAME eq AegisAlpha.exe" 2>nul | find /i "AegisAlpha.exe" >nul
if not errorlevel 1 goto wait_exit

echo.
echo 正在安装更新文件...

:: 复制新文件覆盖旧文件
xcopy /E /Y /Q "{extract_dir}\\*" "{app_dir}\\"

:: 删除临时文件
rmdir /S /Q "{tmp_dir}" 2>nul

echo.
echo 更新完成！正在启动新版本...
echo.

:: 启动新版本
start "" "{app_dir}\\AegisAlpha.exe"

:: 退出
exit
"""
    script_path = tmp_dir / "install_update.bat"
    script_path.write_text(script, encoding="utf-8")
    logger.info("更新脚本已生成：%s", script_path)


def _compare_versions(a: str, b: str) -> int:
    """比较两个语义化版本号。返回 1 如果 a > b，-1 如果 a < b，0 如果相等。"""
    try:
        parts_a = [int(x) for x in a.split(".")]
        parts_b = [int(x) for x in b.split(".")]
    except ValueError:
        return -1  # 无法解析时视为旧版本

    # 补齐长度
    while len(parts_a) < 3:
        parts_a.append(0)
    while len(parts_b) < 3:
        parts_b.append(0)

    for x, y in zip(parts_a, parts_b):
        if x > y:
            return 1
        if x < y:
            return -1
    return 0
