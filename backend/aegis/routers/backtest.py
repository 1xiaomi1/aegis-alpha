"""Aegis Alpha — 回测 API"""

from fastapi import APIRouter, HTTPException, Query
from aegis.services.data import stock_data
from aegis.services.backtest import engine
from aegis.services.agents import scorer

router = APIRouter(prefix="/api/backtest", tags=["backtest"])


@router.get("/{code}")
async def run_backtest(
    code: str,
    fast: int = Query(5, ge=2, le=60, description="快线周期"),
    slow: int = Query(20, ge=5, le=120, description="慢线周期"),
    capital: float = Query(100000, ge=10000, description="初始资金"),
):
    """运行 MA 均线交叉回测"""
    try:
        klines = stock_data.get_daily_kline(code)
        if len(klines) < slow + 1:
            raise HTTPException(
                status_code=400,
                detail=f"数据不足：需要至少 {slow + 1} 条 K 线，当前 {len(klines)} 条",
            )

        result = engine.ma_crossover_backtest(
            klines=klines,
            fast_period=fast,
            slow_period=slow,
            initial_capital=capital,
        )

        return {"code": code, **result}
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{code}/agent")
async def run_agent_backtest(
    code: str,
    fast: int = Query(5, ge=2, le=60, description="快线周期"),
    slow: int = Query(20, ge=5, le=120, description="慢线周期"),
    capital: float = Query(100000, ge=10000, description="初始资金"),
    min_score: int = Query(60, ge=0, le=100, description="Agent 最低评分阈值"),
):
    """运行 Agent 过滤回测：先调用 Agent 综合评分，再用评分过滤 MA 买入信号"""
    try:
        # 1. 并行获取 K 线 + Agent 评分
        klines = stock_data.get_daily_kline(code)
        if len(klines) < slow + 1:
            raise HTTPException(
                status_code=400,
                detail=f"数据不足：需要至少 {slow + 1} 条 K 线，当前 {len(klines)} 条",
            )

        report = await scorer.run_full_analysis(code)

        # 2. 无过滤基准回测
        baseline = engine.ma_crossover_backtest(
            klines=klines,
            fast_period=fast,
            slow_period=slow,
            initial_capital=capital,
        )

        # 3. Agent 过滤回测
        filtered = engine.agent_filtered_backtest(
            klines=klines,
            agent_score=report.overall_score,
            min_score=min_score,
            fast_period=fast,
            slow_period=slow,
            initial_capital=capital,
        )

        return {
            "code": code,
            "agent": {
                "overall_score": report.overall_score,
                "recommendation": report.recommendation,
                "dimensions": [
                    {"name": d.name, "score": d.score} for d in report.dimensions
                ],
            },
            "baseline": {
                "strategy": baseline["strategy"],
                "total_return_pct": baseline["total_return_pct"],
                "buy_hold_return_pct": baseline["buy_hold_return_pct"],
                "total_trades": baseline["total_trades"],
                "win_rate_pct": baseline["win_rate_pct"],
                "max_drawdown_pct": baseline["max_drawdown_pct"],
            },
            "filtered": {
                "strategy": filtered["strategy"],
                "total_return_pct": filtered["total_return_pct"],
                "total_trades": filtered["total_trades"],
                "win_rate_pct": filtered["win_rate_pct"],
                "max_drawdown_pct": filtered["max_drawdown_pct"],
                "filtered_buys": filtered["filtered_buys"],
                "trades": filtered["trades"],
            },
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
