"""Aegis Alpha - 股票相关 API"""

from fastapi import APIRouter, HTTPException, Query
from aegis.services.data import stock_data
from aegis.services.analysis import indicators

router = APIRouter(prefix="/api/stocks", tags=["stocks"])


@router.post("/sync")
async def sync_stock_list():
    """同步股票列表到本地数据库（首次调用较慢，约 30-60 秒）"""
    try:
        count = stock_data.sync_stock_list()
        return {"status": "ok", "count": count}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/search")
async def search_stocks(q: str = Query(..., description="搜索关键词（代码或名称）")):
    """搜索股票（本地数据库查询，秒出）"""
    try:
        # 如果数据库没有股票列表，提示先同步
        if not stock_data.ensure_stock_list_synced():
            return {
                "count": 0,
                "results": [],
                "hint": "股票列表尚未同步，请先调用 POST /api/stocks/sync（约需 30 秒）",
            }
        results = stock_data.search_stocks(q)
        return {"count": len(results), "results": results}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{code}/quote")
async def get_quote(code: str):
    """获取行情（优先从 K 线缓存推算，秒出）"""
    try:
        quote = stock_data.get_realtime_quote(code)
        if quote is None:
            raise HTTPException(status_code=404, detail=f"未找到行情: {code}")
        return quote
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{code}/kline")
async def get_kline(
    code: str,
    start: str | None = Query(None, description="开始日期 YYYY-MM-DD"),
    end: str | None = Query(None, description="结束日期 YYYY-MM-DD"),
):
    """获取 K 线数据"""
    try:
        data = stock_data.get_daily_kline(code, start, end)
        return {"code": code, "count": len(data), "data": data}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/market/overview")
async def market_overview():
    """市场概览（较慢，约 30-60 秒）"""
    try:
        return stock_data.get_market_overview()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{code}/indicators")
async def get_indicators(code: str):
    """获取技术指标 MACD / KDJ / RSI"""
    try:
        klines = stock_data.get_daily_kline(code)
        if len(klines) < 30:
            raise HTTPException(status_code=400, detail="K 线数据不足（需至少 30 条）")

        closes = [k["close"] for k in klines]
        highs = [k["high"] for k in klines]
        lows = [k["low"] for k in klines]

        macd = indicators.compute_macd(closes)
        kdj = indicators.compute_kdj(highs, lows, closes)
        rsi = indicators.compute_rsi(closes)

        # 对齐日期
        dates = [k["date"] for k in klines]
        return {
            "code": code,
            "dates": dates,
            "macd": macd,
            "kdj": kdj,
            "rsi": rsi,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
