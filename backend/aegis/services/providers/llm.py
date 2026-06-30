"""Aegis Alpha — LLM Provider（支持 DeepSeek / OpenAI / 通用兼容 API）

改进点：
- 统一 _call_provider 消除 DeepSeek/OpenAI 重复代码
- 全局复用 httpx.AsyncClient（连接池，避免每次新建）
- 429 限流自动重试（指数退避，最多 3 次）
- 网络超时、服务端错误统一处理
"""

import asyncio
import logging
from typing import Optional

import httpx

from aegis.config import settings

logger = logging.getLogger("aegis.llm")

# 全局复用的 AsyncClient（懒加载）
_client: Optional[httpx.AsyncClient] = None


def _get_client() -> httpx.AsyncClient:
    global _client
    if _client is None:
        _client = httpx.AsyncClient(
            timeout=httpx.Timeout(60.0),
            limits=httpx.Limits(max_keepalive_connections=5, max_connections=10),
        )
    return _client


async def chat(messages: list[dict], model: str = "deepseek-chat") -> str:
    """调用 LLM 聊天接口，返回文本响应"""
    providers = [
        ("deepseek", settings.deepseek_api_key, settings.deepseek_base_url),
        ("openai", settings.openai_api_key, settings.openai_base_url),
    ]

    for provider_name, api_key, base_url in providers:
        if api_key:
            logger.info("使用 %s 调用模型 %s", provider_name, model)
            return await _call_with_retry(messages, model, base_url.rstrip("/"), api_key)

    raise RuntimeError("未配置任何 LLM API Key（请设置 DEEPSEEK_API_KEY 或 OPENAI_API_KEY）")


async def _call_with_retry(
    messages: list[dict],
    model: str,
    base_url: str,
    api_key: str,
    max_retries: int = 3,
) -> str:
    """带重试的 LLM 调用"""
    client = _get_client()
    last_error: Optional[Exception] = None

    for attempt in range(max_retries):
        try:
            resp = await client.post(
                f"{base_url}/chat/completions",
                headers={
                    "Authorization": f"Bearer {api_key}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": model,
                    "messages": messages,
                    "temperature": 0.7,
                    "max_tokens": 2048,
                },
            )

            # 429 限流 — 指数退避后重试
            if resp.status_code == 429:
                wait = 2 ** attempt
                logger.warning("API 限流 (429)，%d秒后重试 (第%d/%d次)", wait, attempt + 1, max_retries)
                await asyncio.sleep(wait)
                continue

            # 5xx 服务端错误 — 短暂等待后重试
            if resp.status_code >= 500:
                logger.warning("服务端错误 (%d)，1秒后重试 (第%d/%d次)", resp.status_code, attempt + 1, max_retries)
                await asyncio.sleep(1)
                continue

            resp.raise_for_status()
            data = resp.json()
            return data["choices"][0]["message"]["content"]

        except httpx.TimeoutException as e:
            last_error = e
            logger.warning("请求超时，重试 (第%d/%d次)", attempt + 1, max_retries)
            await asyncio.sleep(1)
        except httpx.HTTPStatusError as e:
            # 429/5xx 已在上面处理，这里处理 4xx（非 429）不重试
            last_error = e
            logger.error("LLM 请求失败: %s", e)
            break
        except Exception as e:
            last_error = e
            logger.warning("LLM 调用异常 (%s)，重试 (第%d/%d次)", type(e).__name__, attempt + 1, max_retries)
            await asyncio.sleep(1)

    raise RuntimeError(f"LLM 调用失败（已重试 {max_retries} 次）: {last_error}")
