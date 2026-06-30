interface MetricBadgeProps {
  value: string | number
  label?: string
  positive?: boolean
  neutral?: boolean
}

export default function MetricBadge({ value, label, positive, neutral }: MetricBadgeProps) {
  const isPositive = positive === true
  const isNeutral = neutral === true
  const color = isPositive ? 'var(--accent-green)'
    : isNeutral ? 'var(--text-muted)'
    : 'var(--accent-red)'

  return (
    <div style={{ display: 'inline-flex', alignItems: 'baseline', gap: 4 }}>
      {label && (
        <span style={{ fontSize: 11, color: 'var(--text-muted)', fontWeight: 500 }}>
          {label}
        </span>
      )}
      <span style={{
        fontSize: 13,
        fontWeight: 600,
        color,
        fontFamily: '"JetBrains Mono", ui-monospace, monospace',
      }}>
        {value}
      </span>
    </div>
  )
}
