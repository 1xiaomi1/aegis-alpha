import { useState, useEffect, useCallback } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SectionHeader, StatCard, StatusDot, TabBar } from '../components/ui'

// ── Types ──

interface DimensionResult {
  name: string
  score: number
  analysis: string
  weight: number
}

interface FullAnalysisResult {
  code: string
  name: string
  price: number
  change_pct: number
  overall_score: number
  recommendation: string
  dimensions: DimensionResult[]
}

interface EvidenceItem {
  type: string
  description: string
  confidence: number
  source: string
}

interface EvidenceResult {
  code: string
  name: string
  price: number
  change_pct: number
  evidence: EvidenceItem[]
  overall_score: number
  recommendation: string
}

interface BasicAnalysisResult {
  code: string
  name: string
  price: number
  change_pct: number
  analysis: string
  indicators: Record<string, string>
}

interface HistoryItem {
  id: number
  stock_code: string
  stock_name: string
  price: number
  change_pct: number
  overall_score: number | null
  recommendation: string | null
  created_at: string
}

// ── Constants ──

type AnalysisTab = 'full' | 'evidence' | 'basic'

const MODELS = [
  { value: 'deepseek-chat', label: 'DeepSeek V3' },
  { value: 'deepseek-reasoner', label: 'DeepSeek R1' },
  { value: 'gpt-4o', label: 'GPT-4o' },
  { value: 'gpt-4o-mini', label: 'GPT-4o Mini' },
  { value: 'claude-3-5-sonnet', label: 'Claude 3.5' },
]

const dimColors: Record<string, { bar: string; bg: string }> = {
  '基本面': { bar: '#3b82f6', bg: 'rgba(59,130,246,0.08)' },
  '技术面': { bar: '#22c55e', bg: 'rgba(34,197,94,0.08)' },
  '资金面': { bar: '#f97316', bg: 'rgba(249,115,22,0.08)' },
  '新闻面': { bar: '#8b5cf6', bg: 'rgba(139,92,246,0.08)' },
}

const evidenceTypeColor: Record<string, string> = {
  '技术指标': '#3b82f6',
  '成交量': '#f97316',
  '趋势': '#22c55e',
  '资金': '#8b5cf6',
}

function scoreColor(s: number) {
  return s >= 70 ? 'var(--accent-green)' : s >= 40 ? 'var(--accent-yellow)' : 'var(--accent-red)'
}

function ScoreBar({ score, color }: { score: number; color: string }) {
  return (
    <div style={{
      height: 6, borderRadius: 3,
      backgroundColor: 'var(--bg-tertiary)',
      marginTop: 4, marginBottom: 4, overflow: 'hidden',
    }}>
      <div style={{
        height: '100%', borderRadius: 3,
        width: `${Math.max(2, score)}%`,
        backgroundColor: color,
        transition: 'width 0.6s var(--ease-out)',
      }} />
    </div>
  )
}

// ── Component ──

export default function Analysis() {
  const [searchParams] = useSearchParams()
  const initialCode = searchParams.get('code') || '600519'

  const [code, setCode] = useState(initialCode)
  const [model, setModel] = useState('deepseek-chat')
  const [activeTab, setActiveTab] = useState<AnalysisTab>('full')

  // Per-tab state
  const [loadingFull, setLoadingFull] = useState(false)
  const [loadingEvidence, setLoadingEvidence] = useState(false)
  const [loadingBasic, setLoadingBasic] = useState(false)

  const [errorFull, setErrorFull] = useState<string | null>(null)
  const [errorEvidence, setErrorEvidence] = useState<string | null>(null)
  const [errorBasic, setErrorBasic] = useState<string | null>(null)

  const [resultFull, setResultFull] = useState<FullAnalysisResult | null>(null)
  const [resultEvidence, setResultEvidence] = useState<EvidenceResult | null>(null)
  const [resultBasic, setResultBasic] = useState<BasicAnalysisResult | null>(null)

  // History
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [historyTotal, setHistoryTotal] = useState(0)

  // Load history on mount
  useEffect(() => {
    fetch('/api/reports?limit=15')
      .then(r => r.json())
      .then(d => { setHistory(d.items); setHistoryTotal(d.total) })
      .catch(() => {})
  }, [])

  const refreshHistory = useCallback(() => {
    fetch('/api/reports?limit=15')
      .then(r => r.json())
      .then(d => { setHistory(d.items); setHistoryTotal(d.total) })
      .catch(() => {})
  }, [])

  // ── Full Analysis ──

  const runFull = async () => {
    const trimmed = code.trim()
    if (!trimmed) return
    setLoadingFull(true); setErrorFull(null); setResultFull(null)
    try {
      const res = await fetch(`/api/analysis/${trimmed}/full`)
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || `HTTP ${res.status}`) }
      setResultFull(await res.json())
      refreshHistory()
    } catch (e: any) { setErrorFull(e.message) }
    finally { setLoadingFull(false) }
  }

  // ── Evidence Analysis ──

  const runEvidence = async () => {
    const trimmed = code.trim()
    if (!trimmed) return
    setLoadingEvidence(true); setErrorEvidence(null); setResultEvidence(null)
    try {
      const res = await fetch(`/api/analysis/${trimmed}/evidence?model=${model}`)
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || `HTTP ${res.status}`) }
      setResultEvidence(await res.json())
      refreshHistory()
    } catch (e: any) { setErrorEvidence(e.message) }
    finally { setLoadingEvidence(false) }
  }

  // ── Basic Analysis ──

  const runBasic = async () => {
    const trimmed = code.trim()
    if (!trimmed) return
    setLoadingBasic(true); setErrorBasic(null); setResultBasic(null)
    try {
      const res = await fetch(`/api/analysis/${trimmed}?model=${model}`)
      if (!res.ok) { const d = await res.json(); throw new Error(d.detail || `HTTP ${res.status}`) }
      setResultBasic(await res.json())
    } catch (e: any) { setErrorBasic(e.message) }
    finally { setLoadingBasic(false) }
  }

  const runCurrent = () => {
    if (activeTab === 'full') runFull()
    else if (activeTab === 'evidence') runEvidence()
    else runBasic()
  }

  const loading = activeTab === 'full' ? loadingFull : activeTab === 'evidence' ? loadingEvidence : loadingBasic
  const error = activeTab === 'full' ? errorFull : activeTab === 'evidence' ? errorEvidence : errorBasic

  return (
    <div style={{ padding: '24px 28px', maxWidth: 1200, display: 'flex', gap: 25 }}>
      {/* ── Left: Main ── */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <SectionHeader title="AI 分析" subtitle="多维度的 AI 驱动股票分析" />

        {/* Input + Model bar */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap',
          padding: '14px 18px', marginBottom: 16,
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
        }}>
          <span style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>股票代码</span>
          <input
            value={code}
            onChange={e => setCode(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') runCurrent() }}
            placeholder="600519"
            style={{
              width: 110, padding: '7px 10px',
              backgroundColor: 'var(--bg-tertiary)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)', fontSize: 13,
              fontFamily: '"JetBrains Mono", ui-monospace, monospace',
              outline: 'none',
            }}
          />

          <span style={{ fontSize: 13, color: 'var(--text-secondary)', whiteSpace: 'nowrap', marginLeft: 8 }}>模型</span>
          <select
            value={model}
            onChange={e => setModel(e.target.value)}
            style={{
              padding: '7px 10px',
              backgroundColor: 'var(--bg-tertiary)',
              border: '1px solid var(--border-default)',
              borderRadius: 'var(--radius-md)',
              color: 'var(--text-primary)', fontSize: 12,
              outline: 'none', cursor: 'pointer',
            }}
          >
            {MODELS.map(m => (
              <option key={m.value} value={m.value}>{m.label}</option>
            ))}
          </select>

          <button
            onClick={runCurrent}
            disabled={loading}
            style={{
              marginLeft: 8,
              padding: '7px 18px',
              backgroundColor: loading ? 'var(--bg-tertiary)' : 'var(--accent-blue)',
              border: 'none', borderRadius: 'var(--radius-md)',
              color: '#fff', fontSize: 13, fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              opacity: loading ? 0.6 : 1,
            }}
          >
            {loading ? '分析中...' : '开始分析'}
          </button>
        </div>

        {/* Tab bar */}
        <div style={{ marginBottom: 18 }}>
          <TabBar
            tabs={[
              { key: 'full', label: '📊 综合评分' },
              { key: 'evidence', label: '🔍 证据链' },
              { key: 'basic', label: '💬 快速分析' },
            ]}
            activeKey={activeTab}
            onChange={k => setActiveTab(k as AnalysisTab)}
          />
        </div>

        {/* Loading */}
        {loading && (
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)',
            padding: '28px 24px', textAlign: 'center',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          }}>
            <StatusDot status="loading" />
            <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              正在调用 AI 分析（约 15-40 秒）...
            </span>
          </div>
        )}

        {/* Error */}
        {error && (
          <div style={{
            backgroundColor: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 'var(--radius-lg)',
            padding: '14px 18px', marginBottom: 20,
            fontSize: 13, color: 'var(--accent-red)',
          }}>
            ⚠️ 分析失败：{error}
          </div>
        )}

        {/* ── Tab Content ── */}

        {activeTab === 'full' && resultFull && <FullResult result={resultFull} />}
        {activeTab === 'evidence' && resultEvidence && <EvidenceResultView result={resultEvidence} />}
        {activeTab === 'basic' && resultBasic && <BasicResult result={resultBasic} />}
      </div>

      {/* ── Right: History ── */}
      <div style={{ width: 280, flexShrink: 0 }}>
        <div style={{
          position: 'sticky', top: 24,
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)', padding: '16px 14px',
        }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>
            📋 分析历史 {historyTotal > 0 && <span style={{ color: 'var(--text-muted)', fontWeight: 400, fontSize: 11 }}>({historyTotal})</span>}
          </div>

          {history.length === 0 ? (
            <div style={{ fontSize: 12, color: 'var(--text-muted)', padding: '20px 0', textAlign: 'center' }}>
              暂无分析记录
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 500, overflow: 'auto' }}>
              {history.map(item => (
                <div
                  key={item.id}
                  onClick={() => { setCode(item.stock_code); setActiveTab('evidence') }}
                  style={{
                    padding: '10px 12px',
                    backgroundColor: 'var(--bg-tertiary)',
                    border: '1px solid var(--border-subtle)',
                    borderRadius: 'var(--radius-md)',
                    cursor: 'pointer',
                    transition: 'background-color var(--duration-fast)',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)')}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>
                      {item.stock_name}
                    </span>
                    <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: '"JetBrains Mono", monospace' }}>
                      {item.stock_code}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    {item.overall_score != null && (
                      <span style={{
                        fontSize: 14, fontWeight: 700,
                        fontFamily: '"JetBrains Mono", monospace',
                        color: scoreColor(item.overall_score),
                      }}>
                        {item.overall_score}分
                      </span>
                    )}
                    {item.recommendation && (
                      <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                        {item.recommendation}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 2 }}>
                    {item.created_at ? new Date(item.created_at).toLocaleString('zh-CN') : ''}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Sub-components ──

function FullResult({ result }: { result: FullAnalysisResult }) {
  const overallColor = scoreColor(result.overall_score)
  return (
    <>
      <div style={{ display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap' }}>
        <div style={{
          flex: '1 1 220px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '22px 24px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
        }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            综合评分
          </div>
          <div style={{
            fontSize: 44, fontWeight: 800,
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
            color: overallColor, lineHeight: 1,
          }}>
            {result.overall_score}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>满分 100</div>
        </div>

        <div style={{
          flex: '2 1 350px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 18px',
          display: 'flex', alignItems: 'flex-start', gap: 12,
        }}>
          <StatCard
            label="最新价"
            value={`¥${result.price}`}
            subValue={result.change_pct > 0 ? `+${result.change_pct}%` : `${result.change_pct}%`}
            trend={result.change_pct > 0 ? 'up' : 'down'}
            accent={result.change_pct > 0 ? 'green' : 'red'}
            icon="💰"
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
              {result.name} ({result.code})
            </div>
            {result.recommendation && (
              <div style={{
                padding: '5px 12px',
                backgroundColor: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-md)',
                fontSize: 12, color: 'var(--text-primary)', fontWeight: 500,
                display: 'inline-block', marginTop: 4,
              }}>
                {result.recommendation}
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              加权：基本面 25% · 技术面 30% · 资金面 20% · 新闻面 25%
            </div>
          </div>
        </div>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))',
        gap: 12,
      }}>
        {result.dimensions.map((dim, i) => {
          const colors = dimColors[dim.name] || { bar: '#94a3b8', bg: 'var(--bg-tertiary)' }
          return (
            <div
              key={dim.name}
              className="card-enter"
              style={{
                backgroundColor: colors.bg,
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-lg)',
                padding: '16px 18px',
                animationDelay: `${i * 80}ms`,
                display: 'flex', flexDirection: 'column', gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{dim.name}</span>
                <span style={{ fontSize: 18, fontWeight: 700, fontFamily: '"JetBrains Mono", monospace', color: scoreColor(dim.score) }}>
                  {dim.score}
                </span>
              </div>
              <ScoreBar score={dim.score} color={colors.bar} />
              <div style={{ fontSize: 10, color: 'var(--text-muted)' }}>权重 {Math.round(dim.weight * 100)}%</div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1.7, marginTop: 2 }}>
                {dim.analysis}
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function EvidenceResultView({ result }: { result: EvidenceResult }) {
  const color = scoreColor(result.overall_score)
  return (
    <>
      {/* Summary */}
      <div style={{
        display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap',
      }}>
        <div style={{
          flex: '1 1 200px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '22px 24px',
          display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6,
        }}>
          <div style={{ fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            证据评分
          </div>
          <div style={{
            fontSize: 44, fontWeight: 800,
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
            color, lineHeight: 1,
          }}>
            {result.overall_score}
          </div>
          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>满分 100</div>
        </div>

        <div style={{
          flex: '2 1 350px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 18px',
          display: 'flex', alignItems: 'flex-start', gap: 12,
        }}>
          <StatCard
            label="最新价"
            value={`¥${result.price}`}
            subValue={result.change_pct > 0 ? `+${result.change_pct}%` : `${result.change_pct}%`}
            trend={result.change_pct > 0 ? 'up' : 'down'}
            accent={result.change_pct > 0 ? 'green' : 'red'}
            icon="💰"
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 4 }}>
              {result.name} ({result.code})
            </div>
            {result.recommendation && (
              <div style={{
                padding: '5px 12px',
                backgroundColor: 'var(--bg-tertiary)',
                borderRadius: 'var(--radius-md)',
                fontSize: 12, color: 'var(--text-primary)', fontWeight: 500,
                display: 'inline-block',
              }}>
                {result.recommendation}
              </div>
            )}
            <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 6 }}>
              {result.evidence.length} 条结构化证据
            </div>
          </div>
        </div>
      </div>

      {/* Evidence cards */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        {result.evidence.map((ev, i) => {
          const typeColor = evidenceTypeColor[ev.type] || '#94a3b8'
          const confidenceColor = ev.confidence >= 70 ? 'var(--accent-green)' : ev.confidence >= 40 ? 'var(--accent-yellow)' : 'var(--accent-red)'
          return (
            <div
              key={i}
              className="card-enter"
              style={{
                backgroundColor: 'var(--bg-secondary)',
                border: '1px solid var(--border-subtle)',
                borderRadius: 'var(--radius-md)',
                padding: '14px 18px',
                animationDelay: `${i * 60}ms`,
                display: 'flex', gap: 14, alignItems: 'flex-start',
              }}
            >
              {/* Type badge */}
              <div style={{
                padding: '3px 10px',
                backgroundColor: `${typeColor}18`,
                border: `1px solid ${typeColor}30`,
                borderRadius: 'var(--radius-sm)',
                fontSize: 11, fontWeight: 600, color: typeColor,
                whiteSpace: 'nowrap', flexShrink: 0, minWidth: 60, textAlign: 'center',
              }}>
                {ev.type}
              </div>

              {/* Content */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, color: 'var(--text-primary)', lineHeight: 1.6, marginBottom: 6 }}>
                  {ev.description}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>置信度</span>
                    <div style={{
                      width: 60, height: 4, borderRadius: 2,
                      backgroundColor: 'var(--bg-tertiary)', overflow: 'hidden',
                    }}>
                      <div style={{
                        height: '100%', borderRadius: 2,
                        width: `${ev.confidence}%`,
                        backgroundColor: confidenceColor,
                      }} />
                    </div>
                    <span style={{ fontSize: 11, fontWeight: 600, color: confidenceColor, fontFamily: '"JetBrains Mono", monospace' }}>
                      {ev.confidence}%
                    </span>
                  </div>
                  {ev.source && (
                    <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                      来源：{ev.source}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}

function BasicResult({ result }: { result: BasicAnalysisResult }) {
  return (
    <>
      <div style={{
        display: 'flex', gap: 14, marginBottom: 20, flexWrap: 'wrap',
      }}>
        <div style={{
          flex: '1 1 300px',
          backgroundColor: 'var(--bg-secondary)',
          border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-lg)',
          padding: '14px 18px',
          display: 'flex', alignItems: 'flex-start', gap: 12,
        }}>
          <StatCard
            label="最新价"
            value={`¥${result.price}`}
            subValue={result.change_pct > 0 ? `+${result.change_pct}%` : `${result.change_pct}%`}
            trend={result.change_pct > 0 ? 'up' : 'down'}
            accent={result.change_pct > 0 ? 'green' : 'red'}
            icon="💰"
          />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)' }}>
              {result.name} ({result.code})
            </div>
            {result.indicators && (
              <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 6, lineHeight: 1.8 }}>
                MACD {result.indicators.macd_dif} · KDJ K{result.indicators.kdj_k} · RSI {result.indicators.rsi}
              </div>
            )}
          </div>
        </div>
      </div>

      <div style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '20px 24px',
      }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          🤖 AI 分析
        </div>
        <div style={{ fontSize: 14, color: 'var(--text-primary)', lineHeight: 1.9, whiteSpace: 'pre-wrap' }}>
          {result.analysis}
        </div>
      </div>
    </>
  )
}
