import { useState, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import KLineChart from '../components/KLineChart'
import IndicatorsChart from '../components/IndicatorsChart'
import { StatCard, StatusDot, TabBar } from '../components/ui'

interface KLineItem {
  date: string; open: number; high: number; low: number; close: number; volume: number
}

interface QuoteInfo {
  code: string; name: string; price: number; change_pct: number; change_amount: number
  volume: number; high: number; low: number; open: number; pre_close: number
}

interface SearchResult { code: string; name: string }

interface IndicatorsData {
  dates: string[]
  macd: { dif: (number | null)[]; dea: (number | null)[]; histogram: (number | null)[] }
  kdj: { k: (number | null)[]; d: (number | null)[]; j: (number | null)[] }
  rsi: (number | null)[]
}

type IndicatorTab = 'macd' | 'kdj' | 'rsi'

export default function StockDetail() {
  const [keyword, setKeyword] = useState('600519')
  const navigate = useNavigate()
  const [quote, setQuote] = useState<QuoteInfo | null>(null)
  const [klines, setKlines] = useState<KLineItem[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [suggestions, setSuggestions] = useState<SearchResult[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  const [indicators, setIndicators] = useState<IndicatorsData | null>(null)
  const [indicatorTab, setIndicatorTab] = useState<IndicatorTab>('macd')

  useEffect(() => {
    fetchStockData('600519')
  }, [])

  const fetchStockData = async (code: string) => {
    setLoading(true)
    setError(null)
    setShowSuggestions(false)
    try {
      const end = new Date().toISOString().slice(0, 10)
      const start = new Date(Date.now() - 180 * 86400000).toISOString().slice(0, 10)

      const [klineRes, quoteRes] = await Promise.all([
        fetch(`/api/stocks/${code}/kline?start=${start}&end=${end}`),
        fetch(`/api/stocks/${code}/quote`),
      ])

      if (!klineRes.ok) throw new Error('K 线数据获取失败')
      setKlines((await klineRes.json()).data || [])

      if (quoteRes.ok) {
        setQuote(await quoteRes.json())
      } else {
        setQuote(null)
      }

      // 技术指标
      try {
        const indRes = await fetch(`/api/stocks/${code}/indicators`)
        if (indRes.ok) setIndicators(await indRes.json())
      } catch { /* non-blocking */ }
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }

  const handleSearch = async () => {
    const trimmed = keyword.trim()
    if (!trimmed) return

    if (/^\d{6}$/.test(trimmed)) {
      setKeyword(trimmed)
      fetchStockData(trimmed)
      return
    }

    try {
      const res = await fetch(`/api/stocks/search?q=${encodeURIComponent(trimmed)}`)
      const data = await res.json()
      if (data.hint) {
        setError(data.hint)
        return
      }
      if (data.results?.length === 1) {
        setKeyword(data.results[0].code)
        fetchStockData(data.results[0].code)
      } else if (data.results?.length > 1) {
        setSuggestions(data.results)
        setShowSuggestions(true)
      } else {
        setSuggestions([])
        setError('未找到匹配的股票')
      }
    } catch (e: any) {
      setError(e.message)
    }
  }

  const handleSelect = (item: SearchResult) => {
    setKeyword(item.code)
    fetchStockData(item.code)
  }

  // MA data
  const maData = useMemo(() => {
    if (klines.length === 0) return { ma5: [], ma10: [], ma20: [] }
    const calcMA = (period: number) => {
      const result: { time: string; value: number }[] = []
      for (let i = period - 1; i < klines.length; i++) {
        const slice = klines.slice(i - period + 1, i + 1)
        const sum = slice.reduce((s, k) => s + k.close, 0)
        result.push({ time: klines[i].date, value: sum / period })
      }
      return result
    }
    return { ma5: calcMA(5), ma10: calcMA(10), ma20: calcMA(20) }
  }, [klines])

  const isUp = quote && quote.change_pct >= 0
  const changeColor = isUp ? 'var(--accent-green)' : 'var(--accent-red)'
  const trend: 'up' | 'down' | undefined = quote ? (isUp ? 'up' : 'down') : undefined

  return (
    <div style={{ padding: '24px 28px', height: '100%', display: 'flex', flexDirection: 'column' }}>
      {/* Search + Quote Bar */}
      <div style={{
        display: 'flex', gap: 12, marginBottom: 20, alignItems: 'center',
        flexWrap: 'wrap', position: 'relative',
      }}>
        {/* Search input */}
        <div style={{ position: 'relative' }}>
          <div style={{ display: 'flex', gap: 8 }}>
            <input
              type="text"
              value={keyword}
              onChange={e => { setKeyword(e.target.value); setShowSuggestions(false) }}
              onKeyDown={e => e.key === 'Enter' && handleSearch()}
              onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
              placeholder="输入代码或名称，如 600519 或 茅台"
              style={{
                width: 260, padding: '9px 14px', borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-default)',
                backgroundColor: 'var(--bg-secondary)',
                color: 'var(--text-primary)', fontSize: 13, outline: 'none',
                transition: 'border-color var(--duration-fast) var(--ease-out)',
              }}
              onFocusCapture={e => (e.target.style.borderColor = 'var(--accent-blue)')}
              onBlurCapture={e => (e.target.style.borderColor = 'var(--border-default)')}
            />
            <button onClick={handleSearch} disabled={loading} style={{
              padding: '9px 18px', borderRadius: 'var(--radius-md)', border: 'none',
              backgroundColor: loading ? 'var(--bg-tertiary)' : 'var(--accent-blue)',
              color: loading ? 'var(--text-muted)' : '#fff',
              fontSize: 13, fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'background-color var(--duration-fast) var(--ease-out)',
            }}>
              {loading ? '加载中...' : '查询'}
            </button>
          </div>

          {/* Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div style={{
              position: 'absolute', top: '100%', left: 0, right: 0,
              backgroundColor: 'var(--bg-elevated)',
              border: '1px solid var(--border-strong)', borderRadius: 'var(--radius-md)',
              marginTop: 4, zIndex: 100, maxHeight: 200, overflow: 'auto',
              boxShadow: 'var(--shadow-dropdown)',
            }}>
              {suggestions.map(s => (
                <div key={s.code} onClick={() => handleSelect(s)} style={{
                  padding: '9px 14px', cursor: 'pointer', fontSize: 13,
                  borderBottom: '1px solid var(--border-subtle)',
                  display: 'flex', justifyContent: 'space-between',
                  transition: 'background-color var(--duration-fast)',
                }}
                  onMouseEnter={e => (e.currentTarget.style.backgroundColor = 'var(--bg-hover)')}
                  onMouseLeave={e => (e.currentTarget.style.backgroundColor = 'transparent')}
                >
                  <span style={{ color: 'var(--text-primary)' }}>{s.name}</span>
                  <span style={{ color: 'var(--text-muted)', fontFamily: '"JetBrains Mono", monospace' }}>{s.code}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Quote info (inline) */}
        {quote && (
          <div style={{
            display: 'flex', alignItems: 'baseline', gap: 16,
            marginLeft: 8, padding: '6px 0',
          }}>
            <span style={{ fontSize: 17, fontWeight: 600, color: 'var(--text-primary)' }}>
              {quote.name}
              <span style={{ color: 'var(--text-muted)', fontSize: 12, marginLeft: 6, fontFamily: '"JetBrains Mono", monospace' }}>
                {quote.code}
              </span>
            </span>
            <span style={{
              fontSize: 22, fontWeight: 700, fontFamily: '"JetBrains Mono", monospace',
              color: changeColor,
            }}>
              {quote.price?.toFixed(2)}
            </span>
            <span style={{
              fontSize: 14, fontWeight: 600, fontFamily: '"JetBrains Mono", monospace',
              color: changeColor,
            }}>
              {isUp ? '+' : ''}{quote.change_pct?.toFixed(2)}%
            </span>

            {/* AI 分析入口 */}
            <button
              onClick={() => navigate(`/analysis?code=${quote.code}`)}
              title="AI 综合分析此股"
              style={{
                marginLeft: 8, padding: '5px 12px',
                backgroundColor: 'var(--accent-purple)',
                border: 'none', borderRadius: 'var(--radius-md)',
                color: '#fff', fontSize: 12, fontWeight: 500,
                cursor: 'pointer', whiteSpace: 'nowrap',
                display: 'flex', alignItems: 'center', gap: 4,
              }}
            >
              🤖 AI分析
            </button>
          </div>
        )}
      </div>

      {/* Quote detail cards */}
      {quote && (
        <div style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))',
          gap: 10, marginBottom: 18,
        }}>
          <StatCard label="开盘" value={quote.open?.toFixed(2)} accent="blue" icon="🟢" />
          <StatCard label="最高" value={quote.high?.toFixed(2)}
            trend={quote.high >= quote.open ? 'up' : 'down'} accent="green" />
          <StatCard label="最低" value={quote.low?.toFixed(2)}
            trend={quote.low <= quote.open ? 'down' : 'up'} accent="red" />
          <StatCard label="昨收" value={quote.pre_close?.toFixed(2)} accent="purple" />
          <StatCard label="成交量"
            value={quote.volume > 100000000
              ? (quote.volume / 100000000).toFixed(2) + '亿'
              : (quote.volume / 10000).toFixed(0) + '万'}
            accent="yellow" />
          <StatCard label="涨跌额"
            value={(quote.change_amount >= 0 ? '+' : '') + quote.change_amount?.toFixed(2)}
            trend={trend}
            subValue={`${isUp ? '+' : ''}${quote.change_pct?.toFixed(2)}%`}
            accent={isUp ? 'green' : 'red'} />
        </div>
      )}

      {/* Main content: chart + indicators */}
      <div style={{ flex: 1, minHeight: 0 }}>
        {error ? (
          <div style={{
            backgroundColor: 'rgba(239,68,68,0.08)',
            border: '1px solid rgba(239,68,68,0.2)',
            borderRadius: 'var(--radius-lg)', padding: 24,
            color: 'var(--accent-red)', fontSize: 14,
          }}>
            ❌ {error}
          </div>
        ) : loading && klines.length === 0 ? (
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)', padding: 40,
            textAlign: 'center', color: 'var(--text-muted)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
          }}>
            <StatusDot status="loading" />
            数据加载中...
          </div>
        ) : klines.length > 0 ? (
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)', overflow: 'hidden',
            display: 'flex', flexDirection: 'column',
          }}>
            {/* K线图 */}
            <div style={{ padding: '8px 14px', borderBottom: '1px solid var(--border-subtle)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                📈 K 线图
              </span>
              <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                MA5/MA10/MA20 · {klines.length} 条数据
              </span>
            </div>
            <KLineChart data={klines} maData={maData} height={420} />

            {/* Indicators with tabs */}
            {indicators && (
              <div style={{ borderTop: '1px solid var(--border-subtle)' }}>
                <div style={{ padding: '6px 14px 0' }}>
                  <TabBar
                    tabs={[
                      { key: 'macd', label: 'MACD' },
                      { key: 'kdj', label: 'KDJ' },
                      { key: 'rsi', label: 'RSI(14)' },
                    ]}
                    activeKey={indicatorTab}
                    onChange={k => setIndicatorTab(k as IndicatorTab)}
                  />
                </div>
                <IndicatorsChart
                  dates={indicators.dates}
                  macd={indicatorTab === 'macd' ? indicators.macd : undefined}
                  kdj={indicatorTab === 'kdj' ? indicators.kdj : undefined}
                  rsi={indicatorTab === 'rsi' ? indicators.rsi : undefined}
                />
              </div>
            )}
          </div>
        ) : (
          <div style={{
            backgroundColor: 'var(--bg-secondary)',
            border: '1px solid var(--border-subtle)',
            borderRadius: 'var(--radius-lg)', padding: 40,
            textAlign: 'center', color: 'var(--text-muted)',
          }}>
            📈 输入股票代码或名称查看 K 线图
          </div>
        )}
      </div>
    </div>
  )
}
