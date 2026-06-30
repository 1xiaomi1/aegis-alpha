"""Aegis Alpha - 技术指标计算"""

from ta.momentum import RSIIndicator
from ta.trend import MACD


def compute_macd(close_prices: list[float], fast=12, slow=26, signal=9) -> dict:
    """计算 MACD 指标，返回 dif, dea, macd_histogram 列表"""
    import pandas as pd

    series = pd.Series(close_prices)
    macd = MACD(close=series, window_slow=slow, window_fast=fast, window_sign=signal)

    result = {
        "dif": _clean_series(macd.macd()),
        "dea": _clean_series(macd.macd_signal()),
        "histogram": _clean_series(macd.macd_diff()),
    }
    return result


def compute_kdj(high: list[float], low: list[float], close: list[float], n=9, m1=3, m2=3) -> dict:
    """计算 KDJ 指标，返回 k, d, j 列表"""
    import pandas as pd

    df = pd.DataFrame({"high": high, "low": low, "close": close})
    low_n = df["low"].rolling(window=n).min()
    high_n = df["high"].rolling(window=n).max()

    rsv = (df["close"] - low_n) / (high_n - low_n) * 100

    k = rsv.ewm(com=m1 - 1, adjust=False).mean()
    d = k.ewm(com=m2 - 1, adjust=False).mean()
    j = 3 * k - 2 * d

    return {
        "k": _clean_series(k),
        "d": _clean_series(d),
        "j": _clean_series(j),
    }


def compute_rsi(close_prices: list[float], period=14) -> list:
    """计算 RSI 指标"""
    import pandas as pd

    series = pd.Series(close_prices)
    rsi = RSIIndicator(close=series, window=period)
    return _clean_series(rsi.rsi())


def _clean_series(series) -> list:
    """将 pandas Series 转为 Python list，NaN 转为 None"""
    result = []
    for v in series:
        import math
        if v is None or (isinstance(v, float) and (math.isnan(v) or math.isinf(v))):
            result.append(None)
        else:
            result.append(round(float(v), 4))
    return result
