export function RiskGauge({ score, decision }) {
  const color =
    decision === 'Ready'
      ? '#10b981'
      : decision === 'Conditional'
      ? '#f59e0b'
      : '#ef4444';

  const clamped = Math.min(100, Math.max(0, score));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}>
        <span style={{ fontSize: 44, fontWeight: 800, color, lineHeight: 1 }}>
          {clamped}
        </span>
        <span style={{ color: 'var(--text-muted)', fontSize: 16 }}>/ 100</span>
      </div>
      <div
        style={{
          height: 10,
          borderRadius: 999,
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            width: `${clamped}%`,
            height: '100%',
            background: color,
            transition: 'width 0.3s ease',
          }}
        />
      </div>
    </div>
  );
}

