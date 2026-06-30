"""Aegis Alpha — 新闻 API"""

from fastapi import APIRouter, HTTPException
from aegis.services.data import news as news_service

router = APIRouter(prefix="/api/news", tags=["news"])


@router.get("/market")
async def market_news():
    """获取 A 股市场最新新闻"""
    try:
        items = news_service.get_market_news()
        return {"count": len(items), "items": items}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
