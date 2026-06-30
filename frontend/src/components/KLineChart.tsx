import { useEffect, useRef } from 'react'
import { createChart, ColorType, CandlestickSeries, LineSeries, HistogramSeries, type Time } from 'lightweight-charts'

interface KLineData {
  date: string; open: number; high: number; low: number; close: number; volume: number
}

interface MALine { time: string; value: number }

interface Props {
  data: KLineData[]
  maData?: { ma5: MALine[]; ma10: MALine[]; ma20: MALine[] }
  height?: number
}

export default function KLineChart({ data, maData, height = 500 }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null)

  useEffect(() => {
    if (!containerRef.current || data.length === 0) return
    if (chartRef.current) { chartRef.current.remove(); chartRef.current = null }

    const chart = createChart(containerRef.current, {
      height,
      layout: { background: { type: ColorType.Solid, color: '#0d1117' }, textColor: '#8b949e' },
      grid: { vertLines: { color: '#21262d' }, horzLines: { color: '#21262d' } },
      crosshair: { mode: 0 },
      timeScale: { borderColor: '#30363d', timeVisible: true, secondsVisible: false },
      rightPriceScale: { borderColor: '#30363d' },
    })

    const candleSeries = chart.addSeries(CandlestickSeries, {
      upColor: '#3fb950', downColor: '#f85149',
      borderDownColor: '#f85149', borderUpColor: '#3fb950',
      wickDownColor: '#f85149', wickUpColor: '#3fb950',
    })
    candleSeries.setData(data.map(d => ({
      time: d.date as Time, open: d.open, high: d.high, low: d.low, close: d.close,
    })))

    if (maData) {
      const maConfig = [
        { key: 'ma5' as const, color: '#f2c94c', width: 1 },
        { key: 'ma10' as const, color: '#f2994a', width: 1 },
        { key: 'ma20' as const, color: '#9b51e0', width: 2 },
      ]
      for (const cfg of maConfig) {
        const line = maData[cfg.key]
        if (line?.length) {
          const s = chart.addSeries(LineSeries, { color: cfg.color, lineWidth: cfg.width as any, priceLineVisible: false, lastValueVisible: false })
          s.setData(line.map(d => ({ time: d.time as Time, value: d.value })))
        }
      }
    }

    const volumeSeries = chart.addSeries(HistogramSeries, { priceFormat: { type: 'volume' }, priceScaleId: '' })
    volumeSeries.priceScale().applyOptions({ scaleMargins: { top: 0.8, bottom: 0 } })
    volumeSeries.setData(data.map(d => ({
      time: d.date as Time, value: d.volume, color: d.close >= d.open ? '#3fb95040' : '#f8514940',
    })))

    chart.timeScale().fitContent()
    chartRef.current = chart
    return () => { chart.remove(); chartRef.current = null }
  }, [data, maData, height])

  return <div ref={containerRef} className="chart-container" style={{ minHeight: height }} />
}
