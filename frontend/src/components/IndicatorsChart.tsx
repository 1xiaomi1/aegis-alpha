import { useEffect, useRef } from 'react'
import { createChart, ColorType, LineSeries, HistogramSeries, type Time } from 'lightweight-charts'

interface Props {
  dates: string[]
  macd?: { dif: (number | null)[]; dea: (number | null)[]; histogram: (number | null)[] }
  kdj?: { k: (number | null)[]; d: (number | null)[]; j: (number | null)[] }
  rsi?: (number | null)[]
}

const chartOpts = (h: number) => ({
  height: h,
  layout: { background: { type: ColorType.Solid, color: '#0d1117' }, textColor: '#8b949e' },
  grid: { vertLines: { color: '#1e2430' }, horzLines: { color: '#1e2430' } },
  crosshair: { mode: 0 as const },
  timeScale: { borderColor: '#2a3040', visible: true, timeVisible: false },
  rightPriceScale: { borderColor: '#2a3040' },
})

export default function IndicatorsChart({ dates, macd, kdj, rsi }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const chartRef = useRef<ReturnType<typeof createChart> | null>(null)
  const legendRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    // 每次 effect 执行时，先清理上一次的图表（处理属性变化导致的重新渲染）
    if (chartRef.current) {
      chartRef.current.remove()
      chartRef.current = null
    }
    if (legendRef.current) {
      legendRef.current.remove()
      legendRef.current = null
    }

    if (!containerRef.current) return
    if (!macd?.histogram && !kdj?.k && !rsi?.length) return

    const height = 180

    if (macd?.histogram) {
      const c = createChart(containerRef.current, chartOpts(height))
      chartRef.current = c

      const dif = c.addSeries(LineSeries, { color: '#58a6ff', lineWidth: 1 as any, priceLineVisible: false, lastValueVisible: false })
      dif.setData(macd.dif.map((v, i) => v != null ? { time: dates[i] as Time, value: v } : null).filter(Boolean) as any)

      const dea = c.addSeries(LineSeries, { color: '#f2c94c', lineWidth: 1 as any, priceLineVisible: false, lastValueVisible: false })
      dea.setData(macd.dea.map((v, i) => v != null ? { time: dates[i] as Time, value: v } : null).filter(Boolean) as any)

      const hist = c.addSeries(HistogramSeries, { priceFormat: { type: 'price' } })
      hist.setData(macd.histogram.map((v, i) => v != null ? { time: dates[i] as Time, value: v, color: v >= 0 ? 'rgba(34,197,94,0.45)' : 'rgba(239,68,68,0.45)' } : null).filter(Boolean) as any)

      legendRef.current = createLegend(containerRef.current, [
        { label: 'DIF', color: '#58a6ff' },
        { label: 'DEA', color: '#f2c94c' },
        { label: 'MACD', color: '#94a3b8' },
      ])

      c.timeScale().fitContent()
      return
    }

    if (kdj?.k) {
      const c = createChart(containerRef.current, chartOpts(height))
      chartRef.current = c

      for (const [key, color] of [['K', '#58a6ff'], ['D', '#f2c94c'], ['J', '#a371f7']] as const) {
        const s = c.addSeries(LineSeries, { color, lineWidth: 1 as any, priceLineVisible: false, lastValueVisible: false })
        s.setData((kdj[key.toLowerCase() as 'k' | 'd' | 'j'] as (number | null)[]).map((v, i) => v != null ? { time: dates[i] as Time, value: v } : null).filter(Boolean) as any)
      }

      legendRef.current = createLegend(containerRef.current, [
        { label: 'K', color: '#58a6ff' },
        { label: 'D', color: '#f2c94c' },
        { label: 'J', color: '#a371f7' },
      ])

      c.timeScale().fitContent()
      return
    }

    if (rsi?.length) {
      const c = createChart(containerRef.current, chartOpts(height))
      chartRef.current = c

      const s = c.addSeries(LineSeries, { color: '#eab308', lineWidth: 1 as any, priceLineVisible: false, lastValueVisible: false })
      s.setData(rsi.map((v, i) => v != null ? { time: dates[i] as Time, value: v } : null).filter(Boolean) as any)

      legendRef.current = createLegend(containerRef.current, [
        { label: 'RSI(14)', color: '#eab308' },
      ])

      c.timeScale().fitContent()
      return
    }

    // 组件卸载时的清理
    return () => {
      if (chartRef.current) {
        chartRef.current.remove()
        chartRef.current = null
      }
      if (legendRef.current) {
        legendRef.current.remove()
        legendRef.current = null
      }
    }
  }, [dates, macd, kdj, rsi])

  return <div ref={containerRef} style={{ minHeight: 180 }} />
}

/** Simple floating legend inside the chart container */
function createLegend(container: HTMLDivElement, items: { label: string; color: string }[]) {
  const el = document.createElement('div')
  el.style.cssText = 'position:absolute; top:8px; left:12px; display:flex; gap:14px; font-size:11px; z-index:10; pointer-events:none;'
  for (const item of items) {
    const span = document.createElement('span')
    span.style.cssText = `color:${item.color}; display:flex; align-items:center; gap:4px;`
    span.innerHTML = `<span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${item.color};"></span>${item.label}`
    el.appendChild(span)
  }
  container.style.position = 'relative'
  container.appendChild(el)
  return el
}
