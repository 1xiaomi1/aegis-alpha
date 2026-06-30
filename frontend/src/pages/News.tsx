import { useEffect, useState } from 'react'
import { SectionHeader, StatusDot } from '../components/ui'

interface NewsItem {
  title: string
  content: string
  url: string
  source: string
  time: string
}

export default function News() {
  const [items, setItems] = useState<NewsItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/news/market')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(data => setItems(data.items || []))
      .catch(e => setError(e.message))
      .finally(() => setLoading(false))
  }, [])

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1200 }}>
      <SectionHeader title="新闻" subtitle="A 股市场最新资讯" />

      {/* 加载中 */}
      {loading && (
        <div style={{
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '32px 24px', textAlign: 'center',
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        }}>
          <StatusDot status="loading" />
          <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>正在获取市场新闻...</span>
        </div>
      )}

      {/* 错误 */}
      {error && (
        <div style={{
          backgroundColor: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.2)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 18px', marginBottom: 20,
          fontSize: 13, color: 'var(--accent-red)',
        }}>
          ⚠️ 新闻加载失败：{error}
        </div>
      )}

      {/* 空状态 */}
      {!loading && !error && items.length === 0 && (
        <div style={{
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: 40, textAlign: 'center', color: 'var(--text-muted)',
        }}>
          📰 暂无新闻数据
        </div>
      )}

      {/* 新闻列表 */}
      {items.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {items.map((item, i) => (
            <a
              key={i}
              href={item.url || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="card-enter"
              style={{
                display: 'block',
                textDecoration: 'none',
                color: 'inherit',
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px 20px',
                transition: 'border-color var(--duration-fast) var(--ease-out)',
                animationDelay: `${i * 40}ms`,
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--border-default)' }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border-subtle)' }}
            >
              <div style={{
                display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between',
                gap: 16, marginBottom: 8,
              }}>
                <span style={{
                  fontSize: 14, fontWeight: 500, color: 'var(--text-primary)',
                  lineHeight: 1.5, flex: 1,
                }}>
                  {item.title}
                </span>
                <span style={{
                  fontSize: 11, color: 'var(--text-muted)',
                  whiteSpace: 'nowrap', flexShrink: 0,
                }}>
                  {item.time}
                </span>
              </div>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 12,
                fontSize: 12,
              }}>
                {item.source && (
                  <span style={{
                    color: 'var(--accent-blue)', fontWeight: 500,
                  }}>
                    {item.source}
                  </span>
                )}
                {item.content && (
                  <span style={{
                    color: 'var(--text-muted)',
                    overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                    flex: 1,
                  }}>
                    {item.content}
                  </span>
                )}
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  )
}
