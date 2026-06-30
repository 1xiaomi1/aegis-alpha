"""分析报告查询 API（历史记录）"""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from aegis.database import SessionLocal
from aegis.models.analysis import AgentReport as AgentReportModel

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("")
async def list_reports(
    code: Optional[str] = Query(None, description="按股票代码过滤"),
    limit: int = Query(20, ge=1, le=100, description="返回条数"),
):
    """获取分析报告列表（最近优先）"""
    db = SessionLocal()
    try:
        q = db.query(AgentReportModel).order_by(AgentReportModel.created_at.desc())
        if code:
            q = q.filter(AgentReportModel.stock_code == code)
        rows = q.limit(limit).all()

        return {
            "total": len(rows),
            "items": [
                {
                    "id": r.id,
                    "stock_code": r.stock_code,
                    "stock_name": r.stock_name,
                    "price": r.price,
                    "change_pct": r.change_pct,
                    "overall_score": r.overall_score,
                    "recommendation": r.recommendation,
                    "created_at": r.created_at.isoformat() if r.created_at else None,
                }
                for r in rows
            ],
        }
    finally:
        db.close()


@router.get("/{report_id}")
async def get_report_detail(report_id: int):
    """获取单条报告的完整详情（含证据列表）"""
    db = SessionLocal()
    try:
        r = db.query(AgentReportModel).filter(AgentReportModel.id == report_id).first()
        if r is None:
            raise HTTPException(status_code=404, detail="报告不存在")

        return {
            "id": r.id,
            "stock_code": r.stock_code,
            "stock_name": r.stock_name,
            "price": r.price,
            "change_pct": r.change_pct,
            "evidence": r.evidence or [],
            "overall_score": r.overall_score,
            "recommendation": r.recommendation,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
    finally:
        db.close()
