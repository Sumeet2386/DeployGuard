export function RiskGauge({ score, decision }) {
  const color =
    decision === 'Ready'
      ? 'var(--ready)'
      : decision === 'Conditional'
      ? 'var(--conditional)'
      : 'var(--blocked)';

  const clamped = Math.min(100, Math.max(0, score));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 6 }}>
          <span
            className="mono"
            style={{
              fontSize: 38,
              fontWeight: 800,
              color,
              lineHeight: 1,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            {clamped}
          </span>
          <span style={{ color: 'var(--text-muted)', fontSize: 14 }}>/ 100 risk</span>
        </div>
        <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
          0–30 Ready · 31–65 Conditional · 66+ Blocked
        </span>
      </div>

      <div
        style={{
          height: 8,
          borderRadius: 4,
          background: 'var(--bg-elevated)',
          border: '1px solid var(--border)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            background: color,
            transition: 'width 0.25s ease',
          }}
        />
      </div>
    </div>
  );
}
