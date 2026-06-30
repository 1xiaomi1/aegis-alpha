import { BrowserRouter, Routes, Route, Link, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import Dashboard from './pages/Dashboard'
import StockDetail from './pages/StockDetail'
import News from './pages/News'
import Analysis from './pages/Analysis'
import Backtest from './pages/Backtest'
import Settings from './pages/Settings'
import { StatusDot } from './components/ui'
import './App.css'

function Sidebar() {
  const location = useLocation()
  const isActive = (path: string) => location.pathname === path
  const [version, setVersion] = useState('')

  useEffect(() => {
    fetch('/api/')
      .then(r => r.json())
      .then(d => setVersion(`v${d.version}`))
      .catch(() => setVersion('v0.2.0'))
  }, [])

  const menuItems = [
    { path: '/', label: '仪表盘', icon: '📊' },
    { path: '/stock', label: '股票详情', icon: '📈' },
    { path: '/analysis', label: 'AI 分析', icon: '🤖' },
    { path: '/news', label: '新闻', icon: '📰' },
    { path: '/backtest', label: '回测', icon: '📋' },
    { path: '/settings', label: '设置', icon: '⚙️' },
  ]

  return (
    <aside style={{
      width: 220,
      backgroundColor: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-subtle)',
      display: 'flex',
      flexDirection: 'column',
      padding: '16px 0',
      flexShrink: 0,
    }}>
      {/* Brand */}
      <div style={{
        padding: '0 16px 18px',
        borderBottom: '1px solid var(--border-subtle)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span style={{
            width: 28, height: 28, borderRadius: 'var(--radius-md)',
            background: 'linear-gradient(135deg, var(--accent-blue), var(--accent-purple))',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 14, fontWeight: 700, color: '#fff',
          }}>
            A
          </span>
          <div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--text-primary)', letterSpacing: '-0.01em' }}>
              Aegis Alpha
            </div>
            <div style={{ fontSize: 10, color: 'var(--text-muted)', marginTop: 1, letterSpacing: '0.04em' }}>
              AI 投资研究平台
            </div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '14px 10px' }}>
        {menuItems.map(item => {
          const active = isActive(item.path)
          return (
            <Link
              key={item.path}
              to={item.path}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '9px 12px',
                borderRadius: 'var(--radius-md)',
                textDecoration: 'none',
                color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                backgroundColor: active ? 'var(--bg-hover)' : 'transparent',
                fontSize: 13,
                fontWeight: active ? 500 : 400,
                marginBottom: 1,
                transition: 'all var(--duration-fast) var(--ease-out)',
                position: 'relative',
              }}
              onMouseEnter={e => {
                if (!active) {
                  e.currentTarget.style.backgroundColor = 'var(--bg-tertiary)'
                  e.currentTarget.style.color = 'var(--text-primary)'
                }
              }}
              onMouseLeave={e => {
                if (!active) {
                  e.currentTarget.style.backgroundColor = 'transparent'
                  e.currentTarget.style.color = 'var(--text-secondary)'
                }
              }}
            >
              {/* Active indicator bar */}
              {active && (
                <span style={{
                  position: 'absolute', left: 0, top: '50%', transform: 'translateY(-50%)',
                  width: 2, height: 18, borderRadius: 2,
                  backgroundColor: 'var(--accent-blue)',
                }} />
              )}
              <span style={{ fontSize: 15, opacity: active ? 1 : 0.55, transition: 'opacity var(--duration-fast)' }}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          )
        })}
      </nav>

      {/* Footer */}
      <div style={{
        padding: '12px 16px',
        borderTop: '1px solid var(--border-subtle)',
        display: 'flex', flexDirection: 'column', gap: 6,
      }}>
        <StatusDot status="online" label="系统运行中" />
        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
          {version || 'v0.2.0'}
        </span>
      </div>
    </aside>
  )
}

function Layout() {
  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <Sidebar />
      <main style={{
        flex: 1,
        overflow: 'auto',
        backgroundColor: 'var(--bg-primary)',
      }}>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/stock" element={<StockDetail />} />
          <Route path="/news" element={<News />} />
          <Route path="/analysis" element={<Analysis />} />
          <Route path="/backtest" element={<Backtest />} />
          <Route path="/settings" element={<Settings />} />
        </Routes>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Layout />
    </BrowserRouter>
  )
}
