"""验证证据引擎：模型、解析、存储"""

import json
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))

import pytest

MOCK_RESPONSE = json.dumps({
    "evidence": [
        {"type": "技术指标", "description": "MACD 金叉", "confidence": 80, "source": "MACD"},
        {"type": "成交量", "description": "放量突破", "confidence": 70, "source": "成交量"},
        {"type": "价格形态", "description": "突破平台", "confidence": 65, "source": "K线"},
        {"type": "资金流向", "description": "北向流入", "confidence": 75, "source": "资金数据"},
    ],
    "overall_score": 74,
    "recommendation": "关注"
}, ensure_ascii=False)

MOCK_MARKDOWN_WRAPPED = """```json
{
  "evidence": [
    {"type": "测试", "description": "aa", "confidence": 50, "source": "src"}
  ],
  "overall_score": 50,
  "recommendation": "观望"
}
```"""

MOCK_BARE_JSON = '{"evidence": [{"type": "测试", "description": "bb", "confidence": 60, "source": "s"}], "overall_score": 60, "recommendation": "谨慎"}'


def test_model_table_exists():
    """agent_reports 表存在"""
    from aegis.database import init_db, engine
    from sqlalchemy import inspect
    init_db()
    tables = inspect(engine).get_table_names()
    assert "agent_reports" in tables


def test_model_save_and_read():
    """写入 AgentReport 并从 DB 读回"""
    from aegis.database import SessionLocal, init_db
    from aegis.models.analysis import AgentReport
    init_db()

    db = SessionLocal()
    try:
        report = AgentReport(
            stock_code="000001",
            stock_name="平安银行",
            price=12.34,
            change_pct=2.5,
            evidence=[
                {"type": "技术指标", "description": "MACD 金叉", "confidence": 85, "source": "MACD"},
            ],
            overall_score=70,
            recommendation="关注",
            raw_response="mock",
        )
        db.add(report)
        db.commit()

        saved = db.query(AgentReport).filter(AgentReport.stock_code == "000001").first()
        assert saved is not None
        assert saved.stock_name == "平安银行"
        assert saved.price == 12.34
        assert saved.change_pct == 2.5
        assert saved.overall_score == 70
        assert saved.recommendation == "关注"
        assert saved.evidence is not None
        assert len(saved.evidence) == 1
        assert saved.evidence[0]["type"] == "技术指标"
    finally:
        db.close()


def test_parse_clean_json():
    """解析干净的 JSON"""
    from aegis.services.agents.evidence import _parse_evidence_json
    result = _parse_evidence_json(MOCK_RESPONSE)
    assert len(result["evidence"]) == 4
    assert result["overall_score"] == 74
    assert result["recommendation"] == "关注"


def test_parse_markdown_wrapped_json():
    """解析 markdown 代码块包裹的 JSON"""
    from aegis.services.agents.evidence import _parse_evidence_json
    result = _parse_evidence_json(MOCK_MARKDOWN_WRAPPED)
    assert len(result["evidence"]) == 1
    assert result["overall_score"] == 50


def test_parse_bare_json():
    """解析无包裹的 JSON 字符串"""
    from aegis.services.agents.evidence import _parse_evidence_json
    result = _parse_evidence_json(MOCK_BARE_JSON)
    assert result["overall_score"] == 60
    assert result["recommendation"] == "谨慎"


def test_parse_invalid_json():
    """解析无效文本时返回空字典"""
    from aegis.services.agents.evidence import _parse_evidence_json
    result = _parse_evidence_json("这不是有效的 JSON")
    assert result == {}


def test_import_existing_modules_not_broken():
    """确保新增模块没有影响已有模块的导入"""
    from aegis.config import settings
    from aegis.database import SessionLocal, init_db, Base
    from aegis.models.stock import Stock, KLine
    from aegis.models.analysis import AgentReport
    from aegis.services.data import stock_data
    from aegis.services.analysis import indicators
    from aegis.services.providers import llm
    from aegis.services.agents import scorer, evidence
    from aegis.routers import system, stocks, analysis, backtest, news
    assert settings.app_name == "Aegis Alpha"
