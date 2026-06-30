import { useState, useEffect, useCallback } from 'react'
import { SectionHeader, StatusDot } from '../components/ui'

interface UpdateInfo {
  current: string
  latest: string
  has_update: boolean
  download_url: string
  release_notes: string
  error: string | null
}

interface DownloadStatus {
  active: boolean
  progress: number
  status: 'idle' | 'downloading' | 'extracting' | 'done' | 'error'
  message: string
  version: string
}

export default function Settings() {
  const [version, setVersion] = useState('')
  const [updateInfo, setUpdateInfo] = useState<UpdateInfo | null>(null)
  const [checking, setChecking] = useState(false)
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus | null>(null)
  const [error, setError] = useState('')

  // 加载当前版本
  useEffect(() => {
    fetch('/api/')
      .then(r => r.json())
      .then(d => setVersion(d.version))
      .catch(() => setVersion('0.2.0'))
  }, [])

  // 轮询下载进度
  useEffect(() => {
    if (!downloadStatus?.active && downloadStatus?.status !== 'done') return
    const timer = setInterval(async () => {
      try {
        const r = await fetch('/api/update/status')
        const s = await r.json()
        setDownloadStatus(s)
        if (!s.active && s.status !== 'downloading' && s.status !== 'extracting') {
          clearInterval(timer)
        }
      } catch {
        // 忽略
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [downloadStatus?.active])

  const checkUpdate = useCallback(async () => {
    setChecking(true)
    setError('')
    setUpdateInfo(null)
    try {
      const r = await fetch('/api/update/check')
      const info = await r.json()
      setUpdateInfo(info)
      if (info.error) setError(info.error)
    } catch (e) {
      setError('检查更新失败，请检查网络连接')
    } finally {
      setChecking(false)
    }
  }, [])

  const startDownload = useCallback(async () => {
    setError('')
    try {
      const r = await fetch('/api/update/download', { method: 'POST' })
      const data = await r.json()
      if (!data.ok) {
        setError(data.error || '下载失败')
        return
      }
      setDownloadStatus({
        active: true,
        progress: 0,
        status: 'downloading',
        message: '开始下载...',
        version: data.version || updateInfo?.latest || '',
      })
    } catch (e) {
      setError('启动下载失败')
    }
  }, [updateInfo])

  const installUpdate = useCallback(async () => {
    if (!confirm('更新将重启应用，确认继续？')) return
    try {
      await fetch('/api/update/install', { method: 'POST' })
    } catch {
      // 进程退出时请求自然会失败，这是预期的
    }
  }, [])

  return (
    <div style={{ padding: '28px 32px', maxWidth: 800 }}>
      <SectionHeader title="设置" subtitle="AI 模型、数据源与系统更新" />

      {/* AI Provider */}
      <div style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: 24, marginBottom: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ fontSize: 18 }}>🤖</span>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
            AI 模型配置
          </h3>
          <StatusDot status="online" />
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          Phase 3 将支持管理多个 LLM Provider（DeepSeek / OpenAI / Claude / Ollama 等）
        </p>
        <div style={{
          marginTop: 14, padding: '12px 14px',
          backgroundColor: 'var(--bg-tertiary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-md)',
          fontSize: 12, color: 'var(--text-muted)',
        }}>
          当前状态：即将推出。届时可在此界面配置 API Key、模型参数、以及 Prompt 模板。
        </div>
      </div>

      {/* Data Source */}
      <div style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: 24, marginBottom: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ fontSize: 18 }}>📡</span>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
            数据源管理
          </h3>
        </div>
        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          当前使用 AkShare 作为 A 股数据源。后续将支持添加多个数据源（东方财富、Tushare、Wind 等），并配置自动同步策略。
        </p>
      </div>

      {/* Auto Update */}
      <div style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: 24,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
          <span style={{ fontSize: 18 }}>🔄</span>
          <h3 style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
            自动更新
          </h3>
          <StatusDot status={updateInfo?.has_update ? 'warning' : 'online'} />
        </div>

        <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.6 }}>
          当前版本：v{version || '—'}
        </p>

        {/* 检查更新按钮 */}
        {!downloadStatus || downloadStatus.status === 'idle' || downloadStatus.status === 'error' ? (
          <div style={{ marginTop: 14 }}>
            <button
              onClick={checkUpdate}
              disabled={checking}
              style={{
                padding: '8px 20px',
                backgroundColor: checking ? 'var(--bg-tertiary)' : 'var(--accent-blue)',
                color: checking ? 'var(--text-muted)' : '#fff',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                fontSize: 13,
                fontWeight: 500,
                cursor: checking ? 'not-allowed' : 'pointer',
                transition: 'background-color var(--duration-fast)',
              }}
            >
              {checking ? '检查中...' : '检查更新'}
            </button>
          </div>
        ) : null}

        {/* 错误信息 */}
        {error && (
          <div style={{
            marginTop: 12,
            padding: '10px 14px',
            backgroundColor: error.includes('未配置') ? 'var(--bg-tertiary)' : 'rgba(239, 68, 68, 0.08)',
            border: error.includes('未配置') ? '1px solid var(--border-subtle)' : '1px solid rgba(239, 68, 68, 0.2)',
            borderRadius: 'var(--radius-md)',
            fontSize: 13,
            color: error.includes('未配置') ? 'var(--text-muted)' : 'var(--accent-red)',
          }}>
            {error.includes('未配置') ? '⚠️ ' : ''}{error}
          </div>
        )}

        {/* 有新版本 */}
        {updateInfo?.has_update && downloadStatus?.status !== 'done' && (
          <div style={{
            marginTop: 14,
            padding: '16px',
            backgroundColor: 'rgba(34, 197, 94, 0.06)',
            border: '1px solid rgba(34, 197, 94, 0.2)',
            borderRadius: 'var(--radius-md)',
          }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--accent-green)', marginBottom: 8 }}>
              🎉 发现新版本 v{updateInfo.latest}
            </div>
            {updateInfo.release_notes && (
              <p style={{
                fontSize: 12,
                color: 'var(--text-secondary)',
                lineHeight: 1.6,
                marginBottom: 12,
                whiteSpace: 'pre-wrap',
                maxHeight: 200,
                overflow: 'auto',
              }}>
                {updateInfo.release_notes}
              </p>
            )}
            <button
              onClick={startDownload}
              disabled={downloadStatus?.active}
              style={{
                padding: '8px 20px',
                backgroundColor: 'var(--accent-green)',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                fontSize: 13,
                fontWeight: 500,
                cursor: downloadStatus?.active ? 'not-allowed' : 'pointer',
                opacity: downloadStatus?.active ? 0.5 : 1,
              }}
            >
              下载更新
            </button>
          </div>
        )}

        {/* 下载进度 */}
        {downloadStatus && downloadStatus.status === 'downloading' && (
          <div style={{ marginTop: 14 }}>
            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: 12,
              color: 'var(--text-secondary)',
              marginBottom: 6,
            }}>
              <span>{downloadStatus.message}</span>
              <span>{downloadStatus.progress}%</span>
            </div>
            <div style={{
              height: 4,
              backgroundColor: 'var(--bg-tertiary)',
              borderRadius: 2,
              overflow: 'hidden',
            }}>
              <div style={{
                height: '100%',
                width: `${downloadStatus.progress}%`,
                backgroundColor: 'var(--accent-blue)',
                borderRadius: 2,
                transition: 'width 300ms var(--ease-out)',
              }} />
            </div>
          </div>
        )}

        {/* 解压中 */}
        {downloadStatus?.status === 'extracting' && (
          <div style={{
            marginTop: 14,
            padding: '10px 14px',
            backgroundColor: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-md)',
            fontSize: 13,
            color: 'var(--text-secondary)',
          }}>
            📦 正在解压更新包...
          </div>
        )}

        {/* 下载完成 */}
        {downloadStatus?.status === 'done' && (
          <div style={{
            marginTop: 14,
            padding: '16px',
            backgroundColor: 'rgba(34, 197, 94, 0.06)',
            border: '1px solid rgba(34, 197, 94, 0.2)',
            borderRadius: 'var(--radius-md)',
          }}>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--accent-green)', marginBottom: 8 }}>
              ✅ 更新已就绪
            </div>
            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>
              新版本 v{downloadStatus.version} 已下载完成，点击下方按钮重启应用完成安装。
            </p>
            <button
              onClick={installUpdate}
              style={{
                padding: '8px 24px',
                backgroundColor: 'var(--accent-green)',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--radius-md)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              重启并安装
            </button>
          </div>
        )}

        {/* 已是最新 */}
        {updateInfo && !updateInfo.has_update && !updateInfo.error && (
          <div style={{
            marginTop: 12,
            padding: '10px 14px',
            backgroundColor: 'var(--bg-tertiary)',
            borderRadius: 'var(--radius-md)',
            fontSize: 13,
            color: 'var(--text-muted)',
          }}>
            ✅ 已是最新版本 v{updateInfo.current}
          </div>
        )}
      </div>
    </div>
  )
}
