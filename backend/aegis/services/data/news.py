"""Aegis Alpha — 新闻数据服务（基于 AkShare）"""

import akshare as ak


def get_market_news() -> list[dict]:
    """获取 A 股市场最新新闻，返回最近 30 条"""
    try:
        df = ak.stock_news_em()
        if df.empty:
            return []
        # 取最近 30 条
        recent = df.head(30)
        news_list = []
        for _, row in recent.iterrows():
            news_list.append({
                "title": str(row.get("新闻标题", "")),
                "content": str(row.get("新闻内容", ""))[:200],
                "url": str(row.get("新闻链接", "")),
                "source": str(row.get("文章来源", "")),
                "time": str(row.get("发布时间", "")),
            })
        return news_list
    except Exception as e:
        raise RuntimeError(f"获取新闻失败: {e}")
