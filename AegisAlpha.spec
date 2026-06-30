# -*- mode: python ; coding: utf-8 -*-
"""PyInstaller spec for Aegis Alpha desktop app"""

import sys
from pathlib import Path

PROJECT_ROOT = Path("D:/gao/xue/ai")
BACKEND_ROOT = PROJECT_ROOT / "backend"
import akshare

AKSHARE_DIR = Path(akshare.__file__).parent
AKSHARE_DATAS = []
for sub in ["file_fold", "air", "data", "stock_feature"]:
    d = AKSHARE_DIR / sub
    if d.exists():
        AKSHARE_DATAS.append((str(d), f"akshare/{sub}"))

FRONTEND_DIST = PROJECT_ROOT / "frontend" / "dist"

a = Analysis(
    [str(PROJECT_ROOT / "launcher.py")],
    pathex=[str(BACKEND_ROOT)],
    binaries=[],
    datas=[
        (str(FRONTEND_DIST), "frontend/dist"),
    ] + AKSHARE_DATAS,
    hiddenimports=[
        "uvicorn",
        "uvicorn.loops",
        "uvicorn.loops.auto",
        "uvicorn.protocols",
        "uvicorn.protocols.http",
        "uvicorn.protocols.http.auto",
        "webview",
        "webview.platforms.edgechromium",
        "webview.platforms.cef",
        "webview.platforms.winforms",
        "webview.js",
        "webview.js.css",
        "webview.js.api",
        "bottle",
        "proxy_tools",
        "bs4",
        "lxml",
        "aegis",
        "aegis.config",
        "aegis.database",
        "aegis.logging_config",
        "aegis.main",
        "aegis.models",
        "aegis.models.stock",
        "aegis.models.analysis",
        "aegis.routers",
        "aegis.routers.system",
        "aegis.routers.stocks",
        "aegis.routers.news",
        "aegis.routers.analysis",
        "aegis.routers.backtest",
        "aegis.services",
        "aegis.services.data",
        "aegis.services.data.stock_data",
        "aegis.services.data.news",
        "aegis.services.analysis",
        "aegis.services.analysis.indicators",
        "aegis.services.agents",
        "aegis.services.agents.scorer",
        "aegis.services.agents.evidence",
        "aegis.services.providers",
        "aegis.services.providers.llm",
        "aegis.services.backtest",
        "aegis.services.backtest.engine",
        "aegis.services.updater",
        "aegis.routers.update",
        "aegis.routers.reports",
        "apscheduler",
        "apscheduler.schedulers",
        "apscheduler.schedulers.asyncio",
        "akshare",
        "sqlalchemy",
        "sqlalchemy.dialects.sqlite",
        "pydantic_settings",
        "httpx",
        "pandas",
        "ta",
        "ta.momentum",
        "ta.trend",
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        "tkinter",
        "matplotlib",
        "numpy.random._examples",
        # 以下是被间接拖进来但 Aegis Alpha 不需要的大家伙
        "torch",
        "torchvision",
        "torchaudio",
        "tensorflow",
        "tensorboard",
        "onnxruntime",
        "onnx",
        "PySide6",
        "PyQt5",
        "PyQt6",
        "shiboken6",
        "scipy",
        "pyarrow",
        "IPython",
        "ipykernel",
        "jupyter",
        "jupyter_client",
        "jupyter_core",
        "nbconvert",
        "nbformat",
        "notebook",
        "ipywidgets",
        "traitlets",
        "prompt_toolkit",
        "PIL",
        "Pillow",
        "caffe2",
        "transformers",
        "sentencepiece",
        "tokenizers",
        "tiktoken",
        "sympy",
        "mpmath",
        "numexpr",
        "bottleneck",
        "xlsxwriter",
        "openpyxl",
        "xlrd",
        "xlwt",
        # lxml 和 bs4 是 akshare 解析网页数据的依赖，不能排
        "psutil",
        "pytest",
        "setuptools",
    ],
    noarchive=False,
    optimize=2,
)

pyz = PYZ(a.pure)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.datas,
    [],
    name="AegisAlpha",
    debug=False,
    bootloader_ignore_signals=False,
    strip=True,
    upx=False,           # ⚠️ 关掉 UPX，杀毒软件经常误报 UPX 压缩的可执行文件
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    icon="frontend/public/favicon.ico",
    version="version_info.txt",
)

# 把 EXE + 所有依赖收集到一个发布目录（单目录模式，像 Cursor 那样）
coll = COLLECT(
    exe,
    a.binaries,
    a.datas,
    strip=True,
    upx=False,
    upx_exclude=[],
    name="AegisAlpha",
)
