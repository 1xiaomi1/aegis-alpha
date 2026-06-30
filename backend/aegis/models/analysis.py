"""Aegis Alpha — Agent 分析结果模型（含证据引擎）"""

from datetime import datetime

from sqlalchemy import String, Float, Integer, DateTime, Text, JSON
from sqlalchemy.orm import Mapped, mapped_column

from aegis.database import Base


class AgentReport(Base):
    """Agent 分析报告，包含结构化证据"""
    __tablename__ = "agent_reports"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    stock_code: Mapped[str] = mapped_column(String(10), nullable=False, comment="股票代码")
    stock_name: Mapped[str] = mapped_column(String(20), nullable=False, comment="股票名称")
    price: Mapped[float] = mapped_column(Float, nullable=False, comment="分析时价格")
    change_pct: Mapped[float] = mapped_column(Float, nullable=False, comment="分析时涨跌幅")

    # 结构化证据（JSON 数组）
    # 每项: {type, description, confidence, source}
    evidence: Mapped[dict] = mapped_column(JSON, nullable=True, comment="证据列表 JSON")

    overall_score: Mapped[int] = mapped_column(Integer, nullable=True, comment="综合评分 0-100")
    recommendation: Mapped[str] = mapped_column(String(50), nullable=True, comment="操作建议")

    raw_response: Mapped[str] = mapped_column(Text, nullable=True, comment="LLM 原始返回")
    created_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.now, comment="分析时间"
    )
