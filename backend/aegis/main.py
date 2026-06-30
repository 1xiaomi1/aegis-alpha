"""Aegis Alpha - FastAPI 应用入口"""

import logging
import sys
from contextlib import asynccontextmanager

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pathlib import Path

from aegis.config import settings
from aegis.database import init_db
from aegis.logging_config import setup_logging
from aegis.routers import system, stocks, news, analysis, backtest, update, reports

logger = logging.getLogger("aegis.main")


async def _daily_sync():
    """每日定时同步：刷新股票列表 + 拉取最近 3 日 K 线（收盘后运行）"""
    try:
        from aegis.services.data import stock_data

        logger.info("开始每日定时数据同步...")
        count = stock_data.sync_stock_list()
        logger.info("股票列表同步完成：%d 只", count)
    except Exception:
        logger.exception("每日同步失败")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """应用启动/关闭时的生命周期管理"""
    # 启动时：初始化日志、数据库、定时任务
    setup_logging(level=logging.DEBUG if settings.debug else logging.INFO)
    logger.info("%s v%s 启动中...", settings.app_name, settings.app_version)
    init_db()

    # 定时任务：每个交易日 15:30 同步数据
    scheduler = AsyncIOScheduler()
    scheduler.add_job(
        _daily_sync,
        trigger="cron",
        day_of_week="mon-fri",
        hour=15,
        minute=30,
        id="daily_sync",
        name="每日数据同步",
    )
    scheduler.start()
    logger.info("定时任务已就绪（交易日 15:30 自动同步数据）")

    yield

    # 关闭时：清理资源
    scheduler.shutdown(wait=False)
    logger.info("%s 已关闭", settings.app_name)


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="AI 投资研究平台 — 专注于 A 股市场的数据分析与研究辅助",
    lifespan=lifespan,
)

# 注册路由
app.include_router(system.router)
app.include_router(stocks.router)
app.include_router(news.router)
app.include_router(analysis.router)
app.include_router(backtest.router)
app.include_router(update.router)
app.include_router(reports.router)

# CORS — 允许前端开发服务器访问
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def root():
    """根路径 — 桌面模式返回前端，其他返回状态"""
    if settings.desktop:
        index = FRONTEND_DIR / "index.html"
        if index.exists():
            return FileResponse(index)
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "status": "running",
    }


@app.get("/health")
async def health():
    """健康检查"""
    return {"status": "ok"}


# ── 桌面模式：serve 前端静态文件 ──
_is_desktop = settings.desktop

# 打包模式下 __file__ 指向虚拟路径不可靠，统一用资源根目录
if getattr(sys, "frozen", False):
    # PyInstaller 6.x COLLECT 模式：数据文件在 _internal/ 子目录
    _base = Path(sys._MEIPASS)
    _internal = _base / "_internal"
    _RESOURCE_ROOT = _internal if _internal.is_dir() else _base
else:
    _RESOURCE_ROOT = Path(__file__).parent.parent.parent

FRONTEND_DIR = _RESOURCE_ROOT / "frontend" / "dist"

if _is_desktop and FRONTEND_DIR.exists():
    # 静态资源
    assets_dir = FRONTEND_DIR / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="assets")

    # favicon
    @app.get("/favicon.svg", include_in_schema=False)
    async def favicon():
        fav = FRONTEND_DIR / "favicon.svg"
        if fav.exists():
            return FileResponse(fav)
        return {"detail": "not found"}

    # SPA: 所有非 API 路由返回 index.html
    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        # API 路由已经由上面的 router 处理，这里只处理 SPA 路由
        index = FRONTEND_DIR / "index.html"
        if index.exists():
            return FileResponse(index)
        return {"detail": "frontend not found"} 
