"""Aegis Alpha — 日志配置（按模块分级，输出到控制台 + 文件）"""

import logging
import sys
from pathlib import Path

# 日志目录：
# - 打包模式：exe 同级目录（可写）
# - 开发模式：backend 同级目录
if getattr(sys, "frozen", False):
    LOG_DIR = Path(sys.executable).parent / "logs"
else:
    LOG_DIR = Path(__file__).parent.parent / "logs"
LOG_FORMAT = "%(asctime)s [%(levelname)s] %(name)s: %(message)s"
DATE_FORMAT = "%Y-%m-%d %H:%M:%S"


def setup_logging(level: int = logging.INFO) -> None:
    """初始化日志系统：控制台 + 文件双输出"""
    LOG_DIR.mkdir(exist_ok=True)

    root = logging.getLogger()
    root.setLevel(level)

    # 避免重复添加 handler
    if root.handlers:
        return

    # 控制台 handler
    console = logging.StreamHandler(sys.stdout)
    console.setLevel(level)
    console.setFormatter(logging.Formatter(LOG_FORMAT, DATE_FORMAT))
    root.addHandler(console)

    # 文件 handler（按天轮转，保留最近 7 天）
    try:
        from logging.handlers import TimedRotatingFileHandler
        file_handler = TimedRotatingFileHandler(
            LOG_DIR / "aegis.log",
            when="midnight",
            interval=1,
            backupCount=7,
            encoding="utf-8",
        )
    except ImportError:
        file_handler = logging.FileHandler(LOG_DIR / "aegis.log", encoding="utf-8")

    file_handler.setLevel(level)
    file_handler.setFormatter(logging.Formatter(LOG_FORMAT, DATE_FORMAT))
    root.addHandler(file_handler)

    # 降低第三方库的日志噪音
    for lib in ("urllib3", "httpx", "sqlalchemy.engine", "apscheduler"):
        logging.getLogger(lib).setLevel(logging.WARNING)

    logger = logging.getLogger("aegis")
    logger.info("日志系统初始化完成")


def get_logger(name: str) -> logging.Logger:
    """获取按模块命名空间的 logger"""
    return logging.getLogger(f"aegis.{name}")
