import { useEffect, useState } from 'react'
import { StatCard, StatusDot, SectionHeader } from '../components/ui'

interface SystemStatus {
  name: string; version: string; status: string
}

interface MarketOverview {
  total?: number; up?: number; down?: number; flat?: number
  limit_up?: number; limit_down?: number
}

export default function Dashboard() {
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [market, setMarket] = useState<MarketOverview | null>(null)
  const [marketError, setMarketError] = useState<string | null>(null)
  const [systemError, setSystemError] = useState<string | null>(null)

  useEffect(() => {
    // Fast: system status
    fetch('/api/')
      .then(r => r.json())
      .then(setStatus)
      .catch(e => setSystemError(e.message))

    // Slow: market overview
    fetch('/api/stocks/market/overview')
      .then(r => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then(setMarket)
      .catch(e => setMarketError(e.message))
  }, [])

  const marketLoading = !market && !marketError

  const totalCount = market?.total ?? 0
  const upPercent = totalCount > 0 && market?.up != null
    ? ((market.up / totalCount) * 100).toFixed(1) + '%'
    : null
  const downPercent = totalCount > 0 && market?.down != null
    ? ((market.down / totalCount) * 100).toFixed(1) + '%'
    : null

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1200 }}>
      {/* Header */}
      <SectionHeader
        title="仪表盘"
        subtitle={status ? `${status.name} v${status.version}` : undefined}
      />

      {/* System status bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 16,
        padding: '10px 16px', marginBottom: 24,
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        fontSize: 12,
      }}>
        {systemError ? (
          <StatusDot status="offline" label={`后端连接失败: ${systemError}`} />
        ) : status ? (
          <StatusDot status="online" label={`后端运行中`} />
        ) : (
          <StatusDot status="loading" label="正在连接后端..." />
        )}
        <span style={{ color: 'var(--text-muted)' }}>|</span>
        <span style={{ color: 'var(--text-secondary)' }}>
          数据更新: {market?.total != null ? `${market.total.toLocaleString()} 只股票` : '--'}
        </span>
      </div>

      {/* Market Overview Cards */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))',
        gap: 14, marginBottom: 28,
      }}>
        {/* 上涨家数 */}
        <StatCard
          label="今日上涨"
          value={market?.up?.toLocaleString() ?? '--'}
          subValue={upPercent ? `占比 ${upPercent}` : undefined}
          trend={market?.up != null && market.up > 0 ? 'up' : undefined}
          accent="green"
          loading={marketLoading}
          icon="🔥"
        />

        {/* 下跌家数 */}
        <StatCard
          label="今日下跌"
          value={market?.down?.toLocaleString() ?? '--'}
          subValue={downPercent ? `占比 ${downPercent}` : undefined}
          trend={market?.down != null && market.down > 0 ? 'down' : undefined}
          accent="red"
          loading={marketLoading}
          icon="📉"
        />

        {/* 涨停 */}
        <StatCard
          label="涨停家数"
          value={market?.limit_up?.toLocaleString() ?? '--'}
          accent="red"
          loading={marketLoading}
          icon="🚀"
        />

        {/* 跌停 */}
        <StatCard
          label="跌停家数"
          value={market?.limit_down?.toLocaleString() ?? '--'}
          accent="green"
          loading={marketLoading}
          icon="⚠️"
        />

        {/* 平盘 / 总览 */}
        <StatCard
          label="平盘家数"
          value={market?.flat?.toLocaleString() ?? '--'}
          accent="yellow"
          loading={marketLoading}
          icon="➖"
        />

        {/* 总上市 */}
        <StatCard
          label="总上市家数"
          value={market?.total?.toLocaleString() ?? '--'}
          accent="blue"
          loading={marketLoading}
          icon="📊"
        />
      </div>

      {/* Market error */}
      {marketError && (
        <div style={{
          backgroundColor: 'rgba(239,68,68,0.08)',
          border: '1px solid rgba(239,68,68,0.2)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 18px', marginBottom: 24,
          fontSize: 13, color: 'var(--accent-red)',
        }}>
          ⚠️ 市场概览数据加载失败：{marketError}（可稍后刷新重试）
        </div>
      )}

      {/* Market loading hint */}
      {marketLoading && (
        <div style={{
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 18px',
          fontSize: 13, color: 'var(--text-muted)',
          display: 'flex', alignItems: 'center', gap: 8,
        }}>
          <StatusDot status="loading" />
          正在获取市场实时数据（约需 30 秒）...
        </div>
      )}
    </div>
  )
}
