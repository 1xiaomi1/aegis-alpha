import { useState } from 'react'
import { SectionHeader, StatCard, StatusDot } from '../components/ui'

interface Trade { date: string; action: string; price: number; shares: number; amount: number }
interface BacktestResult {
  code: string
  strategy?: string
  initial_capital?: number
  final_equity?: number
  total_return_pct: number
  buy_hold_return_pct: number
  total_trades: number
  win_rate_pct: number
  max_drawdown_pct: number
  trades?: Trade[]
  filtered_buys?: number
}

interface AgentBacktestResult {
  code: string
  agent: {
    overall_score: number
    recommendation: string
    dimensions: { name: string; score: number }[]
  }
  baseline: BacktestResult
  filtered: BacktestResult
}

type StrategyMode = 'ma' | 'agent'

const dimColors: Record<string, string> = {
  '基本面': '#3b82f6', '技术面': '#22c55e', '资金面': '#f97316', '新闻面': '#8b5cf6',
}

export default function Backtest() {
  const [code, setCode] = useState('600519')
  const [fast, setFast] = useState(5)
  const [slow, setSlow] = useState(20)
  const [capital, setCapital] = useState(100000)
  const [minScore, setMinScore] = useState(60)
  const [mode, setMode] = useState<StrategyMode>('ma')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<BacktestResult | null>(null)
  const [agentResult, setAgentResult] = useState<AgentBacktestResult | null>(null)

  const runBacktest = async () => {
    const trimmed = code.trim()
    if (!trimmed) return
    setLoading(true)
    setError(null)
    setResult(null)
    setAgentResult(null)
    try {
      if (mode === 'ma') {
        const params = new URLSearchParams({ fast: String(fast), slow: String(slow), capital: String(capital) })
        const res = await fetch(`/api/backtest/${trimmed}?${params}`)
        if (!res.ok) { const d = await res.json(); throw new Error(d.detail || `HTTP ${res.status}`) }
        setResult(await res.json())
      } else {
        const params = new URLSearchParams({
          fast: String(fast), slow: String(slow), capital: String(capital), min_score: String(minScore),
        })
        const res = await fetch(`/api/backtest/${trimmed}/agent?${params}`)
        if (!res.ok) { const d = await res.json(); throw new Error(d.detail || `HTTP ${res.status}`) }
        setAgentResult(await res.json())
      }
    } catch (e: any) { setError(e.message) }
    finally { setLoading(false) }
  }

  const numStyle: React.CSSProperties = { width: 80, padding: '6px 10px', backgroundColor: 'var(--bg-tertiary)', border: '1px solid var(--border-default)', borderRadius: 'var(--radius-md)', color: 'var(--text-primary)', fontSize: 13, fontFamily: '"JetBrains Mono", ui-monospace, monospace', outline: 'none' }
  const labelStyle: React.CSSProperties = { fontSize: 12, color: 'var(--text-muted)', whiteSpace: 'nowrap' }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 1200 }}>
      <SectionHeader title="回测" subtitle="策略历史回测与绩效分析" />

      {/* 参数区 + 策略切换 */}
      <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 16, padding: '16px 20px', marginBottom: 24, backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ display: 'flex', gap: 4, backgroundColor: 'var(--bg-tertiary)', borderRadius: 'var(--radius-md)', padding: 3 }}>
          {([
            ['ma', 'MA 交叉'],
            ['agent', 'Agent 过滤'],
          ] as const).map(([key, label]) => (
            <button key={key} onClick={() => setMode(key)}
              style={{
                padding: '6px 14px', border: 'none', borderRadius: 'var(--radius-sm)',
                backgroundColor: mode === key ? 'var(--accent-blue)' : 'transparent',
                color: mode === key ? '#fff' : 'var(--text-muted)',
                fontSize: 12, fontWeight: 500, cursor: 'pointer',
              }}
            >{label}</button>
          ))}
        </div>
        <span style={{ color: 'var(--border-strong)' }}>|</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={labelStyle}>代码</span>
          <input value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') runBacktest() }} placeholder="600519" style={{ ...numStyle, width: 100 }} />
        </div>
        <span style={{ color: 'var(--border-strong)' }}>|</span>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={labelStyle}>快线</span><input type="number" value={fast} onChange={e => setFast(Number(e.target.value))} min={2} max={60} style={numStyle} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={labelStyle}>慢线</span><input type="number" value={slow} onChange={e => setSlow(Number(e.target.value))} min={5} max={120} style={numStyle} /></div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={labelStyle}>资金</span><input type="number" value={capital} onChange={e => setCapital(Number(e.target.value))} min={10000} step={10000} style={{ ...numStyle, width: 100 }} /></div>
        {mode === 'agent' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={labelStyle}>最低分</span>
            <input type="number" value={minScore} onChange={e => setMinScore(Number(e.target.value))} min={0} max={100} style={{ ...numStyle, width: 60 }} />
          </div>
        )}
        <button onClick={runBacktest} disabled={loading}
          style={{ marginLeft: 'auto', padding: '8px 20px', backgroundColor: loading ? 'var(--bg-tertiary)' : 'var(--accent-blue)', border: 'none', borderRadius: 'var(--radius-md)', color: '#fff', fontSize: 13, fontWeight: 500, cursor: loading ? 'not-allowed' : 'pointer', opacity: loading ? 0.6 : 1 }}
        >{loading ? '运行中...' : '运行回测'}</button>
      </div>

      {/* 加载/错误 */}
      {loading && <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '32px 24px', textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
        <StatusDot status="loading" />
        <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{mode === 'agent' ? '正在调用 Agent 评分 + 回测...' : '正在运行回测...'}</span>
      </div>}
      {error && <div style={{ backgroundColor: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 'var(--radius-lg)', padding: '14px 18px', marginBottom: 20, fontSize: 13, color: 'var(--accent-red)' }}>⚠️ 回测失败：{error}</div>}

      {/* MA 交叉结果 */}
      {result && mode === 'ma' && <MaResult data={result} />}

      {/* Agent 过滤结果 */}
      {agentResult && mode === 'agent' && <AgentResult data={agentResult} />}
    </div>
  )
}

function MaResult({ data }: { data: BacktestResult }) {
  return <BacktestCards title={data.strategy || 'MA 交叉'} data={data} />
}

function AgentResult({ data }: { data: AgentBacktestResult }) {
  const { agent, baseline, filtered } = data
  const agentImproved = filtered.total_return_pct > baseline.total_return_pct
  const agentDims = agent.dimensions || []

  return (
    <>
      {/* Agent 评分概览 */}
      <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 180px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', padding: '18px 20px', textAlign: 'center' }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>Agent 评分</div>
          <div style={{ fontSize: 36, fontWeight: 800, fontFamily: '"JetBrains Mono", ui-monospace, monospace', color: agent.overall_score >= 70 ? 'var(--accent-green)' : agent.overall_score >= 40 ? 'var(--accent-yellow)' : 'var(--accent-red)', margin: '4px 0' }}>{agent.overall_score}</div>
          <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{agent.recommendation}</div>
        </div>
        <div style={{ flex: '3 1 400px', display: 'flex', gap: 8, flexWrap: 'wrap', alignContent: 'flex-start' }}>
          {agentDims.map(d => (
            <div key={d.name} style={{ flex: '1 1 80px', backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-md)', padding: '10px 14px', textAlign: 'center', minWidth: 75 }}>
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>{d.name}</div>
              <div style={{ fontSize: 18, fontWeight: 700, fontFamily: '"JetBrains Mono", ui-monospace, monospace', color: dimColors[d.name] || 'var(--text-secondary)' }}>{d.score}</div>
            </div>
          ))}
        </div>
        {filtered.filtered_buys != null && filtered.filtered_buys > 0 && (
          <div style={{ flex: '1 1 140px', backgroundColor: 'rgba(249,115,22,0.08)', border: '1px solid rgba(249,115,22,0.2)', borderRadius: 'var(--radius-lg)', padding: '14px 18px', textAlign: 'center', minWidth: 120 }}>
            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>被过滤的买入信号</div>
            <div style={{ fontSize: 24, fontWeight: 700, fontFamily: '"JetBrains Mono", ui-monospace, monospace', color: 'var(--accent-orange)' }}>{filtered.filtered_buys}</div>
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>评分不足 {data.agent.overall_score} &lt; 阈值</div>
          </div>
        )}
      </div>

      {/* 对比卡片 */}
      <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>
        基准：{baseline.strategy} &nbsp;|&nbsp; 过滤：{filtered.strategy}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14, marginBottom: 24 }}>
        <StatCard label="基准收益" value={`${baseline.total_return_pct >= 0 ? '+' : ''}${baseline.total_return_pct}%`} trend={baseline.total_return_pct > 0 ? 'up' : 'down'} accent={baseline.total_return_pct > 0 ? 'green' : 'red'} />
        <StatCard label="Agent 过滤收益" value={`${filtered.total_return_pct >= 0 ? '+' : ''}${filtered.total_return_pct}%`} trend={filtered.total_return_pct > 0 ? 'up' : 'down'} accent={agentImproved ? 'green' : 'red'} icon={agentImproved ? '✅' : '❌'} />
        <StatCard label="买入持有" value={`${baseline.buy_hold_return_pct >= 0 ? '+' : ''}${baseline.buy_hold_return_pct}%`} trend={baseline.buy_hold_return_pct > 0 ? 'up' : 'down'} accent="yellow" />
        <StatCard label="基准胜率" value={`${baseline.win_rate_pct}%`} accent="blue" />
        <StatCard label="过滤胜率" value={`${filtered.win_rate_pct}%`} accent="purple" />
        <StatCard label="过滤交易次数" value={String(filtered.total_trades)} accent="blue" />
      </div>

      {/* 结论 */}
      {agentImproved ? (
        <div style={{ backgroundColor: 'rgba(34,197,94,0.06)', border: '1px solid rgba(34,197,94,0.15)', borderRadius: 'var(--radius-lg)', padding: '12px 18px', marginBottom: 24, fontSize: 13, color: 'var(--accent-green)' }}>
          🎯 Agent 过滤后收益提升 {Math.abs(filtered.total_return_pct - baseline.total_return_pct).toFixed(1)}%，同时交易次数从 {baseline.total_trades} 降至 {filtered.total_trades}（过滤了 {filtered.filtered_buys || 0} 个低质量买入信号），胜率 {baseline.win_rate_pct}% → {filtered.win_rate_pct}%
        </div>
      ) : (
        <div style={{ backgroundColor: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 'var(--radius-lg)', padding: '12px 18px', marginBottom: 24, fontSize: 13, color: 'var(--accent-red)' }}>
          ⚠️ Agent 过滤未提升收益（回撤 {Math.abs(filtered.total_return_pct - baseline.total_return_pct).toFixed(1)}%），当前 Agent 评分可能不适合作为买入过滤信号。
        </div>
      )}

      {/* 交易记录 */}
      {filtered.trades && filtered.trades.length > 0 && <TradesTable trades={filtered.trades} />}
    </>
  )
}

function TradesTable({ trades }: { trades: Trade[] }) {
  return (
    <div style={{ backgroundColor: 'var(--bg-secondary)', border: '1px solid var(--border-subtle)', borderRadius: 'var(--radius-lg)', overflow: 'hidden' }}>
      <div style={{ padding: '14px 20px', borderBottom: '1px solid var(--border-subtle)', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>最近 {trades.length} 笔交易</div>
      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}>
          <thead><tr style={{ borderBottom: '1px solid var(--border-subtle)' }}>
            <th style={th}>日期</th><th style={th}>操作</th><th style={{ ...th, textAlign: 'right' }}>价格</th><th style={{ ...th, textAlign: 'right' }}>股数</th><th style={{ ...th, textAlign: 'right' }}>金额</th>
          </tr></thead>
          <tbody>
            {trades.map((t, i) => (
              <tr key={i} style={{ borderBottom: '1px solid var(--border-subtle)' }}>
                <td style={td}>{t.date}</td>
                <td style={{ ...td, color: t.action === '买入' ? 'var(--accent-green)' : 'var(--accent-red)', fontWeight: 600 }}>{t.action}</td>
                <td style={{ ...td, textAlign: 'right' }}>{t.price.toFixed(2)}</td>
                <td style={{ ...td, textAlign: 'right' }}>{t.shares.toLocaleString()}</td>
                <td style={{ ...td, textAlign: 'right' }}>¥{t.amount.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function BacktestCards({ title, data }: { title: string; data: BacktestResult }) {
  const isWin = data.total_return_pct > 0
  const beatMarket = data.total_return_pct > data.buy_hold_return_pct
  return (
    <>
      <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 16 }}>
        策略：<span style={{ color: 'var(--accent-blue)', fontWeight: 600 }}>{title}</span>
        {beatMarket && <span style={{ marginLeft: 12, color: 'var(--accent-green)', fontSize: 12 }}>✓ 跑赢买入持有</span>}
        {!beatMarket && <span style={{ marginLeft: 12, color: 'var(--accent-red)', fontSize: 12 }}>✗ 未跑赢买入持有</span>}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 14, marginBottom: 24 }}>
        <StatCard label="策略收益" value={`${data.total_return_pct >= 0 ? '+' : ''}${data.total_return_pct}%`} trend={isWin ? 'up' : 'down'} accent={isWin ? 'green' : 'red'} icon="📈" />
        <StatCard label="买入持有收益" value={`${data.buy_hold_return_pct >= 0 ? '+' : ''}${data.buy_hold_return_pct}%`} trend={data.buy_hold_return_pct > 0 ? 'up' : 'down'} accent="yellow" />
        <StatCard label="最终权益" value={`¥${(data.final_equity || 0).toLocaleString()}`} accent="blue" icon="💰" />
        <StatCard label="最大回撤" value={`${data.max_drawdown_pct}%`} accent="red" />
        <StatCard label="交易次数" value={String(data.total_trades)} accent="purple" />
        <StatCard label="胜率" value={`${data.win_rate_pct}%`} accent="green" />
      </div>
      {data.trades && data.trades.length > 0 && <TradesTable trades={data.trades} />}
    </>
  )
}

const th: React.CSSProperties = { padding: '10px 16px', textAlign: 'left', fontSize: 11, fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase' }
const td: React.CSSProperties = { padding: '9px 16px', color: 'var(--text-secondary)' }
