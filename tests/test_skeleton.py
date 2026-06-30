"""骨架验证测试"""

import pytest
from httpx import ASGITransport, AsyncClient

# 确保 backend 目录在 sys.path 中
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "backend"))

from aegis.main import app
from aegis.config import settings


@pytest.mark.asyncio
async def test_config_ignores_extra_env():
    """验证 config 不会被 Hermes 环境变量污染"""
    assert settings.app_name == "Aegis Alpha"
    assert settings.app_version == "0.2.0"


@pytest.mark.asyncio
async def test_api_root():
    """验证 /api/ 端点"""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/")
        assert resp.status_code == 200
        data = resp.json()
        assert data["name"] == "Aegis Alpha"
        assert data["status"] == "running"


@pytest.mark.asyncio
async def test_api_health():
    """验证 /api/health 端点"""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/api/health")
        assert resp.status_code == 200
        assert resp.json() == {"status": "ok"}


@pytest.mark.asyncio
async def test_root():
    """验证 / 根路径"""
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test") as client:
        resp = await client.get("/")
        assert resp.status_code == 200
        data = resp.json()
        assert data["name"] == "Aegis Alpha"
