"""Aegis Alpha 桌面启动器

用 pywebview 打开原生窗口，窗口内运行 Aegis Alpha。
后台启动 FastAPI，前台开一个桌面窗口。
"""

import sys
import os
import time
import threading
import socket
import logging

# 确保工作目录是项目根
if getattr(sys, 'frozen', False):
    # 打包模式：数据存到 exe 同级目录
    APP_DIR = os.path.dirname(sys.executable)
    PROJECT_ROOT = sys._MEIPASS
else:
    APP_DIR = os.path.dirname(os.path.abspath(__file__))
    PROJECT_ROOT = APP_DIR

# 工作目录设为 APP_DIR（可写），PROJECT_ROOT 是只读资源
os.chdir(APP_DIR)
sys.path.insert(0, os.path.join(PROJECT_ROOT, "backend"))

# 必须在导入 aegis 之前设好 desktop 模式
from aegis.config import settings
settings.desktop = True

# 去掉 Aegis 的日志配置（否则会和 uvicorn 冲突），直接用 print
logging.basicConfig(level=logging.WARNING)

os.environ["DESKTOP"] = "true"


def _find_free_port():
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def _start_backend(port: int):
    """在后台线程启动 FastAPI"""
    import uvicorn
    uvicorn.run(
        "aegis.main:app",
        host="127.0.0.1",
        port=port,
        log_level="warning",
        reload=False,
    )


def main():
    port = _find_free_port()
    print(f"[Aegis Alpha] 启动后端服务 (端口 {port})...")

    backend = threading.Thread(target=_start_backend, args=(port,), daemon=True)
    backend.start()

    # 等待后端就绪
    import urllib.request
    url = f"http://127.0.0.1:{port}/health"
    for _ in range(20):
        try:
            urllib.request.urlopen(url, timeout=0.5)
            print("[Aegis Alpha] 后端就绪")
            break
        except Exception:
            time.sleep(0.2)
    else:
        print("[Aegis Alpha] 警告：后端启动超时")

    # 打开桌面窗口
    import webview
    print("[Aegis Alpha] 打开桌面窗口...")
    webview.create_window(
        title="Aegis Alpha — AI 投资研究平台",
        url=f"http://127.0.0.1:{port}",
        width=1280,
        height=800,
        min_size=(900, 600),
        text_select=True,
    )
    webview.start()
    print("[Aegis Alpha] 窗口已关闭")


if __name__ == "__main__":
    main()
