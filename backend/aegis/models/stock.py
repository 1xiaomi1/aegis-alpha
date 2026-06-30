"""Aegis Alpha - 数据库模型定义"""

from datetime import date, datetime

from sqlalchemy import String, Float, Integer, Date, DateTime, Index, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from aegis.database import Base


class Stock(Base):
    """A 股股票基础信息"""
    __tablename__ = "stocks"

    code: Mapped[str] = mapped_column(String(10), primary_key=True, comment="股票代码，如 600519")
    name: Mapped[str] = mapped_column(String(20), nullable=False, comment="股票名称")
    industry: Mapped[str | None] = mapped_column(String(50), comment="所属行业")
    market_cap: Mapped[float | None] = mapped_column(Float, comment="总市值（亿元）")
    listing_date: Mapped[date | None] = mapped_column(Date, comment="上市日期")
    is_active: Mapped[bool] = mapped_column(default=True, comment="是否正常交易")
    updated_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.now, onupdate=datetime.now)


class KLine(Base):
    """K 线数据（日线）"""
    __tablename__ = "klines"
    __table_args__ = (
        Index("idx_klines_code_date", "stock_code", "date"),
        UniqueConstraint("stock_code", "date", name="uq_klines_code_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    stock_code: Mapped[str] = mapped_column(String(10), nullable=False, comment="股票代码")
    date: Mapped[date] = mapped_column(Date, nullable=False, comment="交易日期")
    open: Mapped[float] = mapped_column(Float, nullable=False, comment="开盘价")
    high: Mapped[float] = mapped_column(Float, nullable=False, comment="最高价")
    low: Mapped[float] = mapped_column(Float, nullable=False, comment="最低价")
    close: Mapped[float] = mapped_column(Float, nullable=False, comment="收盘价")
    volume: Mapped[float] = mapped_column(Float, nullable=False, comment="成交量（手）")
    turnover: Mapped[float | None] = mapped_column(Float, comment="成交额（元）")
