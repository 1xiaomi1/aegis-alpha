"""Aegis Alpha - AI 投资研究平台 配置管理"""

from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    """应用配置，所有值可从环境变量覆盖"""

    # 应用
    app_name: str = "Aegis Alpha"
    app_version: str = "0.2.0"
    debug: bool = False
    desktop: bool = False  # 桌面模式：serve 前端静态文件，不启用 CORS

    # 数据库
    database_url: str = "sqlite:///./data/aegis.db"

    # AI 模型（可选配置，后续 Phase 3 使用）
    deepseek_api_key: str = ""
    deepseek_base_url: str = "https://api.deepseek.com"
    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    anthropic_api_key: str = ""
    anthropic_base_url: str = "https://api.anthropic.com"
    gemini_api_key: str = ""
    ollama_base_url: str = "http://localhost:11434"

    # 数据
    data_dir: Path = Path("./data")

    # 自动更新
    update_url: str = ""  # 版本信息 URL（GitHub Releases API 或 version.json）

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8", "extra": "ignore"}


settings = Settings()
