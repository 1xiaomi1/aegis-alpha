"""Aegis Alpha - 数据库连接管理"""

import sys
from pathlib import Path

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, DeclarativeBase

from aegis.config import settings

# 确定数据根目录：
# - 打包模式：exe 所在目录（可写）
# - 开发模式：backend 目录（向后兼容）
if getattr(sys, "frozen", False):
    _DATA_ROOT = Path(sys.executable).parent
else:
    _DATA_ROOT = Path(__file__).parent.parent

# 确保数据目录存在
data_dir = Path(settings.database_url.replace("sqlite:///", ""))
if not data_dir.is_absolute():
    data_dir = _DATA_ROOT / data_dir
data_dir.parent.mkdir(parents=True, exist_ok=True)

# 使用绝对路径构建数据库 URL
db_path = data_dir.resolve()
engine = create_engine(
    f"sqlite:///{db_path}",
    connect_args={"check_same_thread": False},
    echo=settings.debug,
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


class Base(DeclarativeBase):
    """所有 ORM 模型的基类"""
    pass


def get_db():
    """FastAPI 依赖：获取数据库会话"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def init_db():
    """创建所有表"""
    import aegis.models  # noqa: F401 — 确保模型被注册
    Base.metadata.create_all(bind=engine)
