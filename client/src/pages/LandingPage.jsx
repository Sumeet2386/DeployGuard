import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, XCircle, GitCommit } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function LandingPage() {
  const { user } = useAuth();

  return (
    <main className="container" style={{ paddingTop: 56, paddingBottom: 72 }}>
      <div
        className="grid-2"
        style={{ alignItems: 'center', gap: 36, marginBottom: 56 }}
      >
        <div>
          <div
            className="mono"
            style={{
              fontSize: 12,
              color: 'var(--text-muted)',
              marginBottom: 12,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Pre-Deployment Release Gate
          </div>
          <h1
            style={{
              fontSize: 'clamp(30px, 4vw, 44px)',
              fontWeight: 800,
              lineHeight: 1.12,
              letterSpacing: '-0.03em',
              marginBottom: 16,
            }}
          >
            Ship releases with verified readiness, not guesswork.
          </h1>
          <p style={{ fontSize: 16, color: 'var(--text-muted)', marginBottom: 24, maxWidth: 500 }}>
            DeployGuard inspects commit diffs, CI test status, dependency bumps, environment
            config, database migrations, and rollback plans before production traffic hits your code.
          </p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <Link
              to={user ? '/scan' : '/login'}
              className="btn btn-primary"
              style={{ padding: '10px 18px' }}
            >
              {user ? 'Run Assessment' : 'Open Demo Console'} <ArrowRight size={15} />
            </Link>
            <Link
              to="/register"
              className="btn btn-secondary"
              style={{ padding: '10px 18px' }}
            >
              Create Account
            </Link>
          </div>
        </div>

        {/* Realistic Release Gate Preview */}
        <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
          <div
            style={{
              padding: '10px 16px',
              borderBottom: '1px solid var(--border)',
              background: 'var(--bg-elevated)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              fontSize: 12,
            }}
          >
            <span className="mono" style={{ fontWeight: 600 }}>
              acme-corp/checkout-service
            </span>
            <span className="badge badge-not-ready">
              <XCircle size={12} /> Not Ready · 100/100
            </span>
          </div>

          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10, fontSize: 13 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text-muted)' }}>
              <GitCommit size={14} />
              <span className="mono">9f4a2c1</span>
              <span>feat(payments): update Stripe webhook &amp; billing schema</span>
            </div>

            <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>CI / Payment Integration Tests</span>
                <span className="mono" style={{ color: '#b91c1c', fontWeight: 600 }}>FAILED (+28)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Sensitive paths: payments, auth</span>
                <span className="mono" style={{ color: '#b45309', fontWeight: 600 }}>HIGH (+18)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>DB migration without rollback plan</span>
                <span className="mono" style={{ color: '#b91c1c', fontWeight: 600 }}>BLOCKED (+22)</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span>Major bump: stripe ^14 → ^17</span>
                <span className="mono" style={{ color: '#b45309', fontWeight: 600 }}>HIGH (+25)</span>
              </div>
            </div>

            <div
              style={{
                marginTop: 4,
                padding: '8px 10px',
                borderRadius: 6,
                background: '#ecfdf5',
                border: '1px solid #a7f3d0',
                color: '#047857',
                fontSize: 12,
                display: 'flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <CheckCircle2 size={14} />
              What-If Simulator: resolving CI + rollback drops score to Ready
            </div>
          </div>
        </div>
      </div>

      {/* Compact 3-column workflow strip */}
      <div
        className="grid-3"
        style={{
          borderTop: '1px solid var(--border)',
          paddingTop: 28,
        }}
      >
        <div>
          <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
            01 / CONNECT
          </div>
          <h3 style={{ fontSize: 15, marginBottom: 4 }}>GitHub Commits &amp; CI</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Works with any public repository URL, GitHub OAuth, or Personal Access Token.
          </p>
        </div>
        <div>
          <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
            02 / EVALUATE
          </div>
          <h3 style={{ fontSize: 15, marginBottom: 4 }}>6 Release Analyzers</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Scores code diffs, tests, dependencies, config, migrations, and rollback readiness.
          </p>
        </div>
        <div>
          <div className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 4 }}>
            03 / SIMULATE
          </div>
          <h3 style={{ fontSize: 15, marginBottom: 4 }}>What-If Remediation</h3>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            Toggle blockers before shipping to preview the exact score and decision impact.
          </p>
        </div>
      </div>
    </main>
  );
}
