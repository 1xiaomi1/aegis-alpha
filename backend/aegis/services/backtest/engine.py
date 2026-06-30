"""Aegis Alpha — 回测引擎（MA 均线交叉 + Agent 过滤策略）"""

from datetime import date, timedelta
from typing import Callable


def _calc_ma(closes: list[float], period: int) -> list[float | None]:
    """计算移动平均线，前面 period-1 个值为 None"""
    result: list[float | None] = []
    for i in range(len(closes)):
        if i < period - 1:
            result.append(None)
        else:
            result.append(sum(closes[i - period + 1 : i + 1]) / period)
    return result


def _run_ma_backtest(
    klines: list[dict],
    fast_period: int,
    slow_period: int,
    initial_capital: float,
    buy_filter: Callable[[int, float, float, float, float], bool] | None = None,
) -> dict:
    """
    MA 均线交叉回测核心逻辑。
    buy_filter: 可选买入过滤器，签名为 (index, price, fast_ma, slow_ma, prev_fast) -> bool
                返回 False 时跳过该买入信号。
    """
    if len(klines) < slow_period + 1:
        return {"error": f"数据不足，至少需要 {slow_period + 1} 条 K 线"}

    closes = [k["close"] for k in klines]
    dates = [k["date"] for k in klines]

    fast_ma = _calc_ma(closes, fast_period)
    slow_ma = _calc_ma(closes, slow_period)

    capital = initial_capital
    shares = 0.0
    trades: list[dict] = []
    equity_curve: list[dict] = []

    fee_rate = 0.0003  # 买卖各 0.03%

    for i in range(slow_period, len(closes)):
        price = closes[i]
        fas = fast_ma[i]
        slo = slow_ma[i]
        fas_prev = fast_ma[i - 1]
        slo_prev = slow_ma[i - 1]

        if fas is None or slo is None or fas_prev is None or slo_prev is None:
            equity_curve.append({"date": dates[i], "value": round(capital + shares * price, 2)})
            continue

        # 金叉信号 — 受 buy_filter 约束
        if fas_prev <= slo_prev and fas > slo and shares == 0:
            if buy_filter is None or buy_filter(i, price, fas, slo, fas_prev):
                shares = capital * (1 - fee_rate) / price
                capital = 0
                trades.append({
                    "date": dates[i], "action": "买入", "price": round(price, 2),
                    "shares": round(shares, 0), "amount": round(shares * price, 2),
                })
            # 被过滤的买入信号不计入交易（静默跳过）

        # 死叉信号
        elif fas_prev >= slo_prev and fas < slo and shares > 0:
            capital = shares * price * (1 - fee_rate)
            shares = 0
            trades.append({
                "date": dates[i], "action": "卖出", "price": round(price, 2),
                "shares": 0, "amount": round(capital, 2),
            })

        equity = capital + shares * price
        equity_curve.append({"date": dates[i], "value": round(equity, 2)})

    # 最终清仓
    final_price = closes[-1]
    if shares > 0:
        capital = shares * final_price * (1 - fee_rate)
        shares = 0

    final_equity = capital
    total_return = (final_equity - initial_capital) / initial_capital * 100
    total_trades = len(trades)

    # 最大回撤
    peak = initial_capital
    max_drawdown = 0.0
    for point in equity_curve:
        v = point["value"]
        if v > peak:
            peak = v
        dd = (peak - v) / peak * 100
        if dd > max_drawdown:
            max_drawdown = dd

    # 胜率
    wins = 0
    for t in range(0, len(trades) - 1, 2):
        if trades[t]["action"] == "买入" and trades[t + 1]["action"] == "卖出":
            if trades[t + 1]["amount"] > trades[t]["amount"]:
                wins += 1
    pairs = len(trades) // 2
    win_rate = round(wins / pairs * 100, 1) if pairs > 0 else 0

    # 基准（买入持有）
    buy_hold_return = (closes[-1] - closes[slow_period - 1]) / closes[slow_period - 1] * 100

    # 被过滤的买入次数
    filtered_count = sum(
        1 for i in range(slow_period, len(closes))
        if (fast_ma[i] is not None and slow_ma[i] is not None
            and fast_ma[i - 1] is not None and slow_ma[i - 1] is not None
            and fast_ma[i - 1] <= slow_ma[i - 1] and fast_ma[i] > slow_ma[i]
            and buy_filter is not None
            and not buy_filter(i, closes[i], fast_ma[i], slow_ma[i], fast_ma[i - 1]))
    ) if buy_filter is not None else 0

    return {
        "strategy": f"MA{fast_period}/MA{slow_period} 交叉",
        "initial_capital": initial_capital,
        "final_equity": round(final_equity, 2),
        "total_return_pct": round(total_return, 2),
        "buy_hold_return_pct": round(buy_hold_return, 2),
        "total_trades": total_trades,
        "win_rate_pct": win_rate,
        "max_drawdown_pct": round(max_drawdown, 2),
        "filtered_buys": filtered_count,
        "trades": trades[-20:],
        "equity_curve": equity_curve[::max(1, len(equity_curve) // 120)],
    }


def ma_crossover_backtest(
    klines: list[dict],
    fast_period: int = 5,
    slow_period: int = 20,
    initial_capital: float = 100000,
) -> dict:
    """MA 均线交叉回测（无过滤）"""
    return _run_ma_backtest(klines, fast_period, slow_period, initial_capital)


def agent_filtered_backtest(
    klines: list[dict],
    agent_score: int,
    min_score: int = 60,
    fast_period: int = 5,
    slow_period: int = 20,
    initial_capital: float = 100000,
) -> dict:
    """
    Agent 过滤回测：MA 交叉策略，但只有 Agent 评分 ≥ min_score 时才执行买入。
    卖出信号不受影响（保留止盈/止损逻辑）。
    """
    def _filter(_i: int, _p: float, _fas: float, _slo: float, _prev: float) -> bool:
        return agent_score >= min_score

    result = _run_ma_backtest(
        klines, fast_period, slow_period, initial_capital,
        buy_filter=_filter,
    )
    result["strategy"] = f"MA{fast_period}/MA{slow_period} + Agent过滤(≥{min_score}分)"
    result["agent_score"] = agent_score
    result["min_score"] = min_score
    return result
