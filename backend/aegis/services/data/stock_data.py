"""Aegis Alpha - A 股数据服务（基于 AkShare + SQLite 缓存）"""

import logging
import threading
from datetime import date, datetime

import akshare as ak
import pandas as pd
from sqlalchemy import select, func
from sqlalchemy.dialects.sqlite import insert as sqlite_insert

from aegis.database import SessionLocal, Base
from aegis.models.stock import Stock, KLine

logger = logging.getLogger("aegis.stock_data")


def _normalize_code(code: str) -> str:
    """清理股票代码"""
    return code.strip().replace("sh", "").replace("sz", "").replace("SH", "").replace("SZ", "")


# ═══════════════════════════════════════════
# 股票列表缓存
# ═══════════════════════════════════════════

def sync_stock_list() -> int:
    """从 AkShare 同步股票列表到本地数据库。返回同步数量。首次调用较慢。"""
    db = SessionLocal()
    try:
        Base.metadata.create_all(bind=db.get_bind())
        logger.info("开始同步股票列表...")
        df = ak.stock_info_a_code_name()
        count = 0
        for _, row in df.iterrows():
            code = _normalize_code(str(row["code"]))
            name = str(row["name"])
            existing = db.get(Stock, code)
            if existing:
                existing.name = name
                existing.updated_at = datetime.now()
            else:
                db.add(Stock(code=code, name=name))
            count += 1
        db.commit()
        logger.info("股票列表同步完成：%d 只", count)
        return count
    except Exception as e:
        db.rollback()
        logger.exception("同步股票列表失败")
        raise RuntimeError(f"同步股票列表失败: {e}")
    finally:
        db.close()


def search_stocks(keyword: str, limit: int = 20) -> list[dict]:
    """搜索股票（从本地数据库，秒出）"""
    db = SessionLocal()
    try:
        Base.metadata.create_all(bind=db.get_bind())
        kw = keyword.strip()
        # 先尝试精确匹配代码
        if kw.isdigit() and len(kw) == 6:
            stock = db.get(Stock, kw)
            if stock:
                return [{"code": stock.code, "name": stock.name}]

        # 模糊搜索代码或名称
        query = select(Stock).where(
            (Stock.code.contains(kw)) | (Stock.name.contains(kw))
        ).limit(limit)
        results = db.execute(query).scalars().all()
        return [{"code": s.code, "name": s.name} for s in results]
    finally:
        db.close()


def ensure_stock_list_synced() -> bool:
    """确保股票列表已同步（不存在则同步），返回是否已有数据"""
    db = SessionLocal()
    try:
        Base.metadata.create_all(bind=db.get_bind())
        count = db.query(func.count(Stock.code)).scalar()
        return count > 0
    finally:
        db.close()


# ═══════════════════════════════════════════
# 实时行情
# ═══════════════════════════════════════════

def get_realtime_quote(code: str) -> dict | None:
    """获取实时行情。优先从 DB 缓存的最新 K 线推算，失败时尝试 AkShare"""
    db = SessionLocal()
    try:
        Base.metadata.create_all(bind=db.get_bind())

        # 1. 取股票名称
        stock = db.get(Stock, code)
        name = stock.name if stock else code

        # 2. 从最新的 K 线获取最近价格
        latest_k = db.execute(
            select(KLine).where(KLine.stock_code == code).order_by(KLine.date.desc()).limit(2)
        ).scalars().all()

        if len(latest_k) >= 2:
            today = latest_k[0]
            yesterday = latest_k[1]
            change_pct = round((today.close - yesterday.close) / yesterday.close * 100, 2)
            return {
                "code": code,
                "name": name,
                "price": today.close,
                "change_pct": change_pct,
                "change_amount": round(today.close - yesterday.close, 2),
                "volume": today.volume,
                "turnover": today.turnover,
                "high": today.high,
                "low": today.low,
                "open": today.open,
                "pre_close": yesterday.close,
                "pe": None,
                "market_cap": None,
                "source": "kline_cache",
            }
        elif len(latest_k) == 1:
            return {
                "code": code, "name": name,
                "price": latest_k[0].close,
                "change_pct": 0, "change_amount": 0,
                "volume": latest_k[0].volume,
                "turnover": latest_k[0].turnover,
                "high": latest_k[0].high, "low": latest_k[0].low,
                "open": latest_k[0].open, "pre_close": latest_k[0].close,
                "pe": None, "market_cap": None,
                "source": "kline_cache",
            }
        return None
    except Exception as e:
        raise RuntimeError(f"获取行情失败 ({code}): {e}")
    finally:
        db.close()


# ═══════════════════════════════════════════
# K 线数据
# ═══════════════════════════════════════════

def get_daily_kline(code: str, start_date: str | None = None, end_date: str | None = None) -> list[dict]:
    """获取日 K 线数据。先查缓存，若数据不够新则增量拉取后合并返回。"""
    db = SessionLocal()
    target_end = end_date or date.today().isoformat()
    try:
        Base.metadata.create_all(bind=db.get_bind())

        query = select(KLine).where(KLine.stock_code == code)
        if start_date:
            query = query.where(KLine.date >= date.fromisoformat(start_date))
        if end_date:
            query = query.where(KLine.date <= date.fromisoformat(end_date))
        query = query.order_by(KLine.date.asc())

        try:
            cached = db.execute(query).scalars().all()
        except Exception:
            cached = []

        # 检查缓存是否覆盖到目标日期
        if cached:
            latest_cached = cached[-1].date.isoformat()
            if latest_cached >= target_end:
                return [_kline_to_dict(k) for k in cached]
            # 缓存不够新，增量拉取缺失部分
            fetch_start = (date.fromisoformat(latest_cached) + pd.Timedelta(days=1)).isoformat()

        if not cached:
            fetch_start = start_date or "20250101"

        # 从 AkShare 拉取并写入 DB
        _fetch_and_upsert_klines(db, code, fetch_start, target_end)

        # 重新查询完整数据
        klines = db.execute(query).scalars().all()
        return [_kline_to_dict(k) for k in klines]
    except Exception as e:
        db.rollback()
        raise RuntimeError(f"获取 K 线数据失败 ({code}): {e}")
    finally:
        db.close()


def _fetch_and_upsert_klines(db, code: str, start_date: str, end_date: str) -> None:
    """从 AkShare 拉取 K 线并用 on_conflict_do_nothing 批量写入"""
    # AkShare 需要 YYYYMMDD 格式，去掉横线
    start_fmt = start_date.replace("-", "")
    end_fmt = end_date.replace("-", "")
    logger.debug("拉取 K 线: %s [%s ~ %s]", code, start_fmt, end_fmt)
    df = ak.stock_zh_a_hist(
        symbol=code, period="daily",
        start_date=start_fmt,
        end_date=end_fmt,
        adjust="qfq",
    )
    if df.empty:
        logger.info("K 线拉取为空: %s [%s ~ %s]", code, start_fmt, end_fmt)
        return

    rows_to_insert = []
    for _, row in df.iterrows():
        trade_date = pd.Timestamp(row["日期"]).date()
        rows_to_insert.append({
            "stock_code": code,
            "date": trade_date,
            "open": float(row["开盘"]),
            "high": float(row["最高"]),
            "low": float(row["最低"]),
            "close": float(row["收盘"]),
            "volume": float(row["成交量"]),
            "turnover": _safe_float(row.get("成交额")),
        })

    if rows_to_insert:
        stmt = sqlite_insert(KLine).values(rows_to_insert)
        stmt = stmt.on_conflict_do_nothing(index_elements=["stock_code", "date"])
        db.execute(stmt)
        db.commit()
        logger.info("K 线写入完成: %s，新增 %d 条", code, len(rows_to_insert))


def get_latest_kline_date(code: str) -> str | None:
    """获取某股票最新 K 线日期"""
    db = SessionLocal()
    try:
        result = db.execute(
            select(func.max(KLine.date)).where(KLine.stock_code == code)
        ).scalar()
        return result.isoformat() if result else None
    finally:
        db.close()


# ═══════════════════════════════════════════
# 市场概览
# ═══════════════════════════════════════════

def get_market_overview() -> dict:
    """获取市场概览（注意：较慢，约 30-60 秒）。5 分钟内重复调用返回缓存。"""
    import time as _time

    now = _time.time()
    with _market_lock:
        if _market_cache_time > 0 and (now - _market_cache_time) < 300:
            return dict(**_market_cache, cached=True)

    try:
        logger.info("开始获取市场概览...")
        df = ak.stock_zh_a_spot_em()
        up = int((df["涨跌幅"] > 0).sum())
        down = int((df["涨跌幅"] < 0).sum())
        flat = int((df["涨跌幅"] == 0).sum())
        limit_up = int((df["涨跌幅"] >= 9.9).sum())
        limit_down = int((df["涨跌幅"] <= -9.9).sum())
        with _market_lock:
            _market_cache = {
                "total": len(df), "up": up, "down": down, "flat": flat,
                "limit_up": limit_up, "limit_down": limit_down,
            }
            _market_cache_time = now
        logger.info("市场概览获取完成: %d 只股票 (↑%d ↓%d)", len(df), up, down)
        return dict(**_market_cache, cached=False)
    except Exception as e:
        logger.exception("获取市场概览失败")
        raise RuntimeError(f"获取市场概览失败: {e}")


_market_cache: dict = {}
_market_cache_time: float = 0.0
_market_lock = threading.Lock()


# ═══════════════════════════════════════════
# 工具函数
# ═══════════════════════════════════════════

def _safe_float(val) -> float | None:
    if val is None or (isinstance(val, float) and pd.isna(val)):
        return None
    try:
        return float(val)
    except (ValueError, TypeError):
        return None


def _kline_to_dict(k: KLine) -> dict:
    return {
        "date": k.date.isoformat(),
        "open": k.open, "high": k.high, "low": k.low, "close": k.close,
        "volume": k.volume, "turnover": k.turnover,
    }
