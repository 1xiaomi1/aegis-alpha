"""Aegis Alpha — Agent 层：四维度评分引擎

单次 LLM 调用完成基本面、技术面、资金面、新闻面四个维度的分析，
结构化解析后返回评分 + 分析文字。成本优先。
"""

import re
import logging
from dataclasses import dataclass, field

from aegis.services.data import stock_data
from aegis.services.analysis import indicators
from aegis.services.providers import llm

logger = logging.getLogger("aegis.agent")


@dataclass
class DimensionScore:
    """单个维度的评分结果"""
    name: str           # 维度名称
    score: int          # 0-100
    analysis: str       # 分析文字
    weight: float = 0.25


@dataclass
class AgentReport:
    """完整的 Agent 分析报告"""
    code: str
    name: str
    price: float
    change_pct: float
    dimensions: list[DimensionScore] = field(default_factory=list)
    overall_score: int = 0
    recommendation: str = ""
    raw_response: str = ""


# 四维度分析 Prompt 模板
SCORING_PROMPT = """你是一位专业的 A 股分析师，兼具基本面、技术面、资金面和新闻面的综合研判能力。

请对以下股票进行全面分析，每个维度给出 0-100 分的评分和简要分析（2-3 句话）：

## 股票信息
- 名称：{name}（{code}）
- 最新价：{price} 元 ({change_pct:+.2f}%)
- 市值：{market_cap}
- 行业：{industry}

## 技术指标（最新值）
- MACD: DIF={macd_dif}, DEA={macd_dea}, 柱={macd_hist}
- KDJ: K={kdj_k}, D={kdj_d}, J={kdj_j}
- RSI(14): {rsi}

## 近期价格区间
{price_range}

## 近期新闻
{news_snippet}

---

请严格按照以下格式输出（用中文，每项必须包含"评分"和"分析"两行）：

基本面评分：XX分（0-100的整数）
基本面分析：结合行业地位、市值规模、估值水平等给出判断。
技术面评分：XX分
技术面分析：结合 MACD、KDJ、RSI、均线等指标的当前状态给出判断。
资金面评分：XX分
资金面分析：结合成交量变化、资金流向趋势给出判断。
新闻面评分：XX分
新闻面分析：结合近期新闻的利好利空性质给出判断。
综合评分：XX分
操作建议：一句话总结，给出观望/关注/谨慎/可考虑 等建议。"""


async def run_full_analysis(code: str) -> AgentReport:
    """执行完整的四维度 Agent 分析（单次 LLM 调用）"""

    # 1. 获取行情
    quote = stock_data.get_realtime_quote(code)
    if quote is None:
        raise ValueError(f"未找到行情: {code}")

    # 2. 获取 K 线并计算指标
    klines = stock_data.get_daily_kline(code)
    if len(klines) < 30:
        raise ValueError(f"K 线数据不足（需至少 30 条，当前 {len(klines)} 条）")

    closes = [k["close"] for k in klines]
    highs = [k["high"] for k in klines]
    lows = [k["low"] for k in klines]

    macd = indicators.compute_macd(closes)
    kdj = indicators.compute_kdj(highs, lows, closes)
    rsi_list = indicators.compute_rsi(closes)

    # 价格区间
    recent_closes = closes[-20:]
    price_range = f"近20日: 最高 {max(recent_closes):.2f}，最低 {min(recent_closes):.2f}，均价 {sum(recent_closes)/len(recent_closes):.2f}"

    # 近期新闻（取前 3 条摘要）
    news_snippet = "暂无"
    try:
        from aegis.services.data import news as news_service
        news_items = news_service.get_market_news()
        if news_items:
            news_snippet = "\n".join(
                f"- [{item.get('source', '')}] {item.get('title', '')}"
                for item in news_items[:3]
            )
    except Exception:
        pass

    # 3. 构建 prompt 并调用 LLM
    prompt = SCORING_PROMPT.format(
        name=quote["name"],
        code=code,
        price=quote["price"],
        change_pct=quote["change_pct"],
        market_cap=quote.get("market_cap", "未知"),
        industry="未知",
        macd_dif=_last(macd["dif"]),
        macd_dea=_last(macd["dea"]),
        macd_hist=_last(macd["histogram"]),
        kdj_k=_last(kdj["k"]),
        kdj_d=_last(kdj["d"]),
        kdj_j=_last(kdj["j"]),
        rsi=_last(rsi_list),
        price_range=price_range,
        news_snippet=news_snippet,
    )

    logger.info("开始 Agent 四维度分析: %s", code)
    raw = await llm.chat(messages=[{"role": "user", "content": prompt}])
    logger.info("Agent 分析完成: %s (%d 字符)", code, len(raw))

    # 4. 解析
    report = _parse_report(raw, code, quote["name"], quote["price"], quote["change_pct"])

    # 5. 写入数据库
    _save_report(report)

    return report


def _save_report(report: AgentReport):
    """将四维度分析结果写入数据库"""
    from aegis.database import SessionLocal
    from aegis.models.analysis import AgentReport as AgentReportModel

    db = SessionLocal()
    try:
        db_report = AgentReportModel(
            stock_code=report.code,
            stock_name=report.name,
            price=report.price,
            change_pct=report.change_pct,
            overall_score=report.overall_score,
            recommendation=report.recommendation,
            raw_response=report.raw_response,
        )
        db.add(db_report)
        db.commit()
        logger.info("四维度报告已写入数据库: %s (id=%d)", report.code, db_report.id)
    except Exception as e:
        db.rollback()
        logger.error("写入数据库失败: %s", e)
    finally:
        db.close()


def _parse_report(raw: str, code: str, name: str, price: float, change_pct: float) -> AgentReport:
    """从 LLM 返回的文本中提取各维度评分"""
    report = AgentReport(
        code=code, name=name, price=price, change_pct=change_pct,
        raw_response=raw,
    )

    dims = [
        ("基本面", 0.25),
        ("技术面", 0.30),
        ("资金面", 0.20),
        ("新闻面", 0.25),
    ]

    for dim_name, weight in dims:
        score = _extract_score(raw, dim_name)
        analysis = _extract_analysis(raw, dim_name)
        report.dimensions.append(DimensionScore(
            name=dim_name, score=score, analysis=analysis, weight=weight,
        ))

    # 综合评分
    overall = _extract_score(raw, "综合")
    if overall == 0 and report.dimensions:
        # 如果没解析到综合评分，用加权平均
        overall = int(sum(d.score * d.weight for d in report.dimensions))
    report.overall_score = overall

    # 操作建议
    rec = re.search(r"操作建议[：:]\s*(.+?)(?:\n|$)", raw)
    if rec:
        report.recommendation = rec.group(1).strip()

    return report


def _extract_score(text: str, dim: str) -> int:
    """从文本中提取某维度的评分"""
    pattern = rf"{dim}.*?评分[：:]\s*(\d+)\s*分?"
    m = re.search(pattern, text)
    if m:
        return int(m.group(1))
    return 0


def _extract_analysis(text: str, dim: str) -> str:
    """从文本中提取某维度的分析文字"""
    pattern = rf"{dim}.*?分析[：:]\s*(.+?)(?=\n\S|$)"
    m = re.search(pattern, text, re.DOTALL)
    if m:
        return m.group(1).strip()
    return ""


def _last(arr: list) -> str:
    for v in reversed(arr):
        if v is not None:
            return f"{v:.2f}"
    return "N/A"
