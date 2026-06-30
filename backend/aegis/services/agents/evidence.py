"""Aegis Alpha — 证据引擎 Agent

核心思路：不是让 LLM "给一句结论"，而是让 LLM 输出结构化证据链。
每条证据包含：类型、描述、置信度、来源。最终综合评分。
"""

import json
import logging

from aegis.database import SessionLocal
from aegis.models.analysis import AgentReport as AgentReportModel
from aegis.services.data import stock_data
from aegis.services.analysis import indicators
from aegis.services.providers import llm

logger = logging.getLogger("aegis.evidence")

# --- Prompt ---
SYSTEM_PROMPT = """你是一位严谨的 A 股分析师。你的任务是根据给定的股票数据，生成一份结构化的证据分析报告。

规则：
1. 每条结论必须有对应的证据支持，不能凭空判断。
2. 证据必须引用具体数据（如"MACD 的 DIF 线在 0 轴上方"），不能只说"指标显示"。
3. 输出必须是合法的 JSON，不要加任何 markdown 标记或额外解释。

输出 JSON 结构：
{
  "evidence": [
    {
      "type": "技术指标",
      "description": "具体的证据描述，必须引用数字或指标名",
      "confidence": 85,
      "source": "MACD / KDJ / RSI / 均线 / 成交量 等"
    }
  ],
  "overall_score": 65,
  "recommendation": "观望 / 关注 / 谨慎 / 可考虑"
}

evidence 数组至少包含 4 条，最多 8 条。
confidence 为 0-100 的整数，表示该证据的可信度。
overall_score 为 0-100 的整数，综合所有证据的打分。
recommendation 为中文操作建议标签。"""

USER_PROMPT = """请分析以下股票并生成证据报告：

股票：{name}（{code}）
最新价：{price} 元，涨跌幅：{change_pct:+.2f}%

技术指标（最新值）：
- MACD: DIF={macd_dif}, DEA={macd_dea}, MACD柱={macd_hist}
- KDJ: K={kdj_k}, D={kdj_d}, J={kdj_j}
- RSI(14): {rsi}

价格区间（近 20 日）：
- 最高：{high_20d}，最低：{low_20d}，均价：{avg_20d}

成交量：
- 近 5 日均量：{vol_5d:.0f}，近 20 日均量：{vol_20d:.0f}
- 最新日成交量：{vol_latest:.0f}

请输出 JSON。"""


async def run_evidence_analysis(code: str, model: str = "deepseek-chat") -> dict:
    """执行证据链分析，返回结构化结果 + 写入数据库"""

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
    volumes = [k["volume"] for k in klines]

    macd = indicators.compute_macd(closes)
    kdj = indicators.compute_kdj(highs, lows, closes)
    rsi_list = indicators.compute_rsi(closes)

    # 3. 构建数据快照
    recent = closes[-20:]
    vol_recent = volumes[-20:]
    vol_5 = volumes[-5:]

    prompt = USER_PROMPT.format(
        name=quote["name"],
        code=code,
        price=quote["price"],
        change_pct=quote["change_pct"],
        macd_dif=_last(macd["dif"]),
        macd_dea=_last(macd["dea"]),
        macd_hist=_last(macd["histogram"]),
        kdj_k=_last(kdj["k"]),
        kdj_d=_last(kdj["d"]),
        kdj_j=_last(kdj["j"]),
        rsi=_last(rsi_list),
        high_20d=f"{max(recent):.2f}",
        low_20d=f"{min(recent):.2f}",
        avg_20d=f"{sum(recent)/len(recent):.2f}",
        vol_5d=sum(vol_5) / len(vol_5) if vol_5 else 0,
        vol_20d=sum(vol_recent) / len(vol_recent) if vol_recent else 0,
        vol_latest=volumes[-1],
    )

    # 4. 调用 LLM
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": prompt},
    ]

    logger.info("开始证据分析: %s", code)
    raw = await llm.chat(messages=messages, model=model)
    logger.info("证据分析完成: %s (%d 字符)", code, len(raw))

    # 5. 解析 JSON
    parsed = _parse_evidence_json(raw)

    # 6. 写入数据库
    _save_report(code, quote["name"], quote["price"], quote["change_pct"], parsed, raw)

    return {
        "code": code,
        "name": quote["name"],
        "price": quote["price"],
        "change_pct": quote["change_pct"],
        "evidence": parsed.get("evidence", []),
        "overall_score": parsed.get("overall_score", 0),
        "recommendation": parsed.get("recommendation", ""),
    }


def _parse_evidence_json(raw: str) -> dict:
    """解析 LLM 返回的 JSON，处理常见的格式问题"""
    # 去除可能的 markdown 代码块标记
    text = raw.strip()
    if text.startswith("```"):
        # 去掉 ```json 和结尾 ```
        text = text.split("\n", 1)[-1] if "\n" in text else text[3:]
        if text.endswith("```"):
            text = text[:-3]
        text = text.strip()

    try:
        return json.loads(text)
    except json.JSONDecodeError:
        # 尝试提取 JSON 对象
        import re
        m = re.search(r"\{.*\}", text, re.DOTALL)
        if m:
            return json.loads(m.group(0))
        logger.warning("无法解析 LLM 返回的 JSON，返回空结果")
        return {}


def _save_report(code: str, name: str, price: float, change_pct: float,
                 parsed: dict, raw: str):
    """将分析报告写入数据库"""
    db = SessionLocal()
    try:
        report = AgentReportModel(
            stock_code=code,
            stock_name=name,
            price=price,
            change_pct=change_pct,
            evidence=parsed.get("evidence"),
            overall_score=parsed.get("overall_score"),
            recommendation=parsed.get("recommendation"),
            raw_response=raw,
        )
        db.add(report)
        db.commit()
        logger.info("报告已写入数据库: %s (id=%d)", code, report.id)
    except Exception as e:
        db.rollback()
        logger.error("写入数据库失败: %s", e)
        raise
    finally:
        db.close()


def _last(arr: list) -> str:
    for v in reversed(arr):
        if v is not None:
            return f"{v:.2f}"
    return "N/A"
