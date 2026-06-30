interface StatusDotProps {
  status: 'online' | 'offline' | 'warning' | 'loading'
  label?: string
}

const statusColors = {
  online: 'var(--accent-green)',
  offline: 'var(--accent-red)',
  warning: 'var(--accent-yellow)',
  loading: 'var(--text-muted)',
}

export default function StatusDot({ status, label }: StatusDotProps) {
  const color = statusColors[status]

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <span style={{
        display: 'inline-block',
        width: 7, height: 7,
        borderRadius: '50%',
        backgroundColor: color,
        boxShadow: `0 0 6px ${color}`,
        animation: (status === 'loading' || status === 'warning') ? 'pulse-dot 1.5s ease-in-out infinite' : undefined,
      }} />
      {label && (
        <span style={{ fontSize: 12, color: 'var(--text-secondary)', lineHeight: 1 }}>
          {label}
        </span>
      )}
    </div>
  )
}
