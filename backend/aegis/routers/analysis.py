"""Aegis Alpha — AI 分析 API"""

from typing import Optional

from fastapi import APIRouter, HTTPException, Query
from aegis.services.data import stock_data
from aegis.services.analysis import indicators
from aegis.services.providers import llm
from aegis.services.agents import scorer
from aegis.services.agents import evidence as evidence_agent

router = APIRouter(prefix="/api/analysis", tags=["analysis"])


ANALYSIS_PROMPT = """你是一位专业的 A 股分析师。请根据以下股票数据给出简明扼要的技术面分析：

股票：{name}（{code}）
最新价：{price} 元，涨跌幅：{change_pct}%

技术指标（14天）：
- MACD：DIF={dif}, DEA={dea}, MACD柱={macd_hist}
- KDJ：K={kdj_k}, D={kdj_d}, J={kdj_j}
- RSI(14)={rsi}

请从以下角度简要分析（每点2-3句话）：
1. 趋势判断（结合均线和 MACD）
2. 超买超卖（结合 KDJ 和 RSI）
3. 短期操作建议
4. 风险提示

用中文回复，总计控制在200字以内。"""


@router.get("/{code}/evidence")
async def analyze_evidence(
    code: str,
    model: Optional[str] = Query(None, description="LLM 模型，默认 deepseek-chat"),
):
    """获取股票的证据链分析报告（结构化证据 + 综合评分）"""
    try:
        result = await evidence_agent.run_evidence_analysis(
            code=code,
            model=model or "deepseek-chat",
        )
        return result
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{code}/full")
async def analyze_stock_full(code: str):
    """获取股票的四维度 Agent 综合评分分析"""
    try:
        report = await scorer.run_full_analysis(code)
        return {
            "code": report.code,
            "name": report.name,
            "price": report.price,
            "change_pct": report.change_pct,
            "overall_score": report.overall_score,
            "recommendation": report.recommendation,
            "dimensions": [
                {
                    "name": d.name,
                    "score": d.score,
                    "analysis": d.analysis,
                    "weight": d.weight,
                }
                for d in report.dimensions
            ],
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/{code}")
async def analyze_stock(
    code: str,
    model: Optional[str] = Query(None, description="LLM 模型，默认 deepseek-chat"),
):
    """获取股票的 AI 技术面分析"""
    try:
        # 1. 获取行情
        quote = stock_data.get_realtime_quote(code)
        if quote is None:
            raise HTTPException(status_code=404, detail=f"未找到行情: {code}")

        # 2. 获取 K 线并计算最新指标
        klines = stock_data.get_daily_kline(code)
        if len(klines) < 30:
            raise HTTPException(status_code=400, detail="数据不足，至少需要30条K线")

        closes = [k["close"] for k in klines]
        highs = [k["high"] for k in klines]
        lows = [k["low"] for k in klines]

        macd = indicators.compute_macd(closes)
        kdj = indicators.compute_kdj(highs, lows, closes)
        rsi_list = indicators.compute_rsi(closes)

        # 3. 构建 prompt
        prompt = ANALYSIS_PROMPT.format(
            name=quote["name"],
            code=code,
            price=quote["price"],
            change_pct=quote["change_pct"],
            dif=_last(macd["dif"]),
            dea=_last(macd["dea"]),
            macd_hist=_last(macd["histogram"]),
            kdj_k=_last(kdj["k"]),
            kdj_d=_last(kdj["d"]),
            kdj_j=_last(kdj["j"]),
            rsi=_last(rsi_list),
        )

        # 4. 调用 LLM
        result = await llm.chat(
            messages=[{"role": "user", "content": prompt}],
            model=model or "deepseek-chat",
        )

        return {
            "code": code,
            "name": quote["name"],
            "price": quote["price"],
            "change_pct": quote["change_pct"],
            "analysis": result,
            "indicators": {
                "macd_dif": _last(macd["dif"]),
                "macd_dea": _last(macd["dea"]),
                "macd_hist": _last(macd["histogram"]),
                "kdj_k": _last(kdj["k"]),
                "kdj_d": _last(kdj["d"]),
                "kdj_j": _last(kdj["j"]),
                "rsi": _last(rsi_list),
            },
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def _last(arr: list) -> str:
    """取列表最后一个非 None 值并格式化"""
    for v in reversed(arr):
        if v is not None:
            return f"{v:.2f}"
    return "N/A"
