"""Aegis Alpha - 系统状态 API"""

from fastapi import APIRouter

from aegis.config import settings

router = APIRouter(prefix="/api", tags=["system"])


@router.get("/")
async def api_root():
    """API 根路径"""
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "status": "running",
    }


@router.get("/health")
async def api_health():
    """健康检查"""
    return {"status": "ok"}
