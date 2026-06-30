"""自动更新 API"""

import logging
from fastapi import APIRouter

from aegis.services import updater

logger = logging.getLogger("aegis.routers.update")
router = APIRouter(prefix="/api/update", tags=["update"])


@router.get("/check")
async def check_update():
    """检查是否有新版本可用"""
    return updater.check_for_update()


@router.post("/download")
async def download_update():
    """开始下载新版本（后台执行）。

    先检查更新，确认有更新后再开始下载。
    """
    check_result = updater.check_for_update()

    if check_result.get("error"):
        return {"ok": False, "error": check_result["error"]}

    if not check_result.get("has_update"):
        return {"ok": False, "error": "当前已是最新版本"}

    url = check_result.get("download_url", "")
    version = check_result.get("latest", "")

    if not url:
        return {"ok": False, "error": "未找到下载链接"}

    started = updater.start_download(url, version)
    if not started:
        return {"ok": False, "error": "已有下载任务在进行中"}

    return {"ok": True, "message": "开始下载", "version": version}


@router.get("/status")
async def download_status():
    """获取当前下载任务的进度"""
    return updater.get_download_status()


@router.post("/install")
async def install_update():
    """执行安装更新并重启应用"""
    status = updater.get_download_status()
    if status.get("status") != "done":
        return {"ok": False, "error": "下载尚未完成，无法安装"}

    # 注意：这个函数调用后会退出进程，HTTP 响应可能来不及发送
    # 前端应提前提示用户
    updater.apply_update_and_restart()
    return {"ok": True, "message": "正在重启..."}
