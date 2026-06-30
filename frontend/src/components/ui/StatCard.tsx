interface StatCardProps {
  label: string
  value: string | number
  subValue?: string
  trend?: 'up' | 'down' | 'neutral'
  accent?: 'blue' | 'green' | 'red' | 'yellow' | 'purple'
  loading?: boolean
  icon?: string
}

const accentMap = {
  blue: { bg: 'rgba(59,130,246,0.08)', border: 'rgba(59,130,246,0.2)', color: '#60a5fa', glow: '0 0 12px rgba(59,130,246,0.1)' },
  green: { bg: 'rgba(34,197,94,0.08)', border: 'rgba(34,197,94,0.2)', color: '#4ade80', glow: '0 0 12px rgba(34,197,94,0.1)' },
  red: { bg: 'rgba(239,68,68,0.08)', border: 'rgba(239,68,68,0.2)', color: '#f87171', glow: '0 0 12px rgba(239,68,68,0.1)' },
  yellow: { bg: 'rgba(234,179,8,0.08)', border: 'rgba(234,179,8,0.2)', color: '#facc15', glow: '0 0 12px rgba(234,179,8,0.1)' },
  purple: { bg: 'rgba(139,92,246,0.08)', border: 'rgba(139,92,246,0.2)', color: '#a78bfa', glow: '0 0 12px rgba(139,92,246,0.1)' },
}

export default function StatCard({
  label, value, subValue, trend, accent = 'blue', loading, icon,
}: StatCardProps) {
  const colors = accentMap[accent]

  if (loading) {
    return (
      <div className="card-enter" style={{
        backgroundColor: 'var(--bg-secondary)',
        border: '1px solid var(--border-subtle)',
        borderRadius: 'var(--radius-lg)',
        padding: '18px 20px',
        display: 'flex', flexDirection: 'column', gap: 10,
      }}>
        <div className="skeleton" style={{ width: '40%', height: 12 }} />
        <div className="skeleton" style={{ width: '70%', height: 28 }} />
        <div className="skeleton" style={{ width: '50%', height: 11 }} />
      </div>
    )
  }

  return (
    <div className="card-enter" style={{
      backgroundColor: colors.bg,
      border: `1px solid ${colors.border}`,
      borderRadius: 'var(--radius-lg)',
      padding: '18px 20px',
      display: 'flex', flexDirection: 'column', gap: 4,
      transition: 'border-color var(--duration-normal) var(--ease-out), box-shadow var(--duration-normal) var(--ease-out)',
      cursor: 'default',
      position: 'relative',
      overflow: 'hidden',
    }}
      onMouseEnter={e => {
        e.currentTarget.style.borderColor = colors.color
        e.currentTarget.style.boxShadow = colors.glow
      }}
      onMouseLeave={e => {
        e.currentTarget.style.borderColor = colors.border
        e.currentTarget.style.boxShadow = 'none'
      }}
    >
      {/* Top row: icon + label */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 11, fontWeight: 500, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
          {label}
        </span>
        {icon && <span style={{ fontSize: 16, opacity: 0.6 }}>{icon}</span>}
      </div>

      {/* Value */}
      <div style={{ fontSize: 26, fontWeight: 700, color: colors.color, lineHeight: 1.2, fontFamily: '"JetBrains Mono", ui-monospace, monospace' }}>
        {value}
      </div>

      {/* Sub row: trend + sub text */}
      {subValue && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
          {trend === 'up' && <TrendArrow direction="up" />}
          {trend === 'down' && <TrendArrow direction="down" />}
          <span style={{
            fontSize: 12,
            fontFamily: '"JetBrains Mono", ui-monospace, monospace',
            color: trend === 'up' ? 'var(--accent-green)' : trend === 'down' ? 'var(--accent-red)' : 'var(--text-muted)',
          }}>
            {subValue}
          </span>
        </div>
      )}
    </div>
  )
}

function TrendArrow({ direction }: { direction: 'up' | 'down' }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" style={{ flexShrink: 0 }}>
      {direction === 'up' ? (
        <path d="M6 2L10 7H2L6 2Z" fill="var(--accent-green)" />
      ) : (
        <path d="M6 10L2 5H10L6 10Z" fill="var(--accent-red)" />
      )}
    </svg>
  )
}
