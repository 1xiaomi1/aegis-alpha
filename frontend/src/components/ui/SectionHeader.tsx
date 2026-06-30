interface SectionHeaderProps {
  title: string
  subtitle?: string
  action?: React.ReactNode
}

export default function SectionHeader({ title, subtitle, action }: SectionHeaderProps) {
  return (
    <div style={{
      display: 'flex', alignItems: 'baseline', justifyContent: 'space-between',
      marginBottom: 16,
      paddingBottom: 10,
      borderBottom: '1px solid var(--border-subtle)',
    }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10 }}>
        <h2 style={{
          fontSize: 16, fontWeight: 600, color: 'var(--text-primary)',
          letterSpacing: '-0.01em',
        }}>
          {title}
        </h2>
        {subtitle && (
          <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
            {subtitle}
          </span>
        )}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
