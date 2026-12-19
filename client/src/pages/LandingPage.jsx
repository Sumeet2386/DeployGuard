import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  GitBranch,
  Activity,
  Sliders,
  Database,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const FEATURES = [
  {
    icon: GitBranch,
    title: 'Code & Test Analysis',
    desc: 'Inspects modified files, sensitive paths (auth, payments), and GitHub Actions CI status.',
  },
  {
    icon: Database,
    title: 'Dependencies, Config & Migrations',
    desc: 'Flags package updates, .env/infrastructure changes, and potentially breaking schema migrations.',
  },
  {
    icon: Activity,
    title: '0–100 Risk Scoring & Decision',
    desc: 'Environment-aware scoring outputs Ready, Conditional, or Not Ready with clear explanations.',
  },
  {
    icon: Sliders,
    title: 'Interactive What-If Simulator',
    desc: 'Preview how fixing failing tests or adding a rollback plan lowers your release risk in real time.',
  },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <main className="container" style={{ paddingTop: 56, paddingBottom: 72 }}>
      <section style={{ textAlign: 'center', maxWidth: 760, margin: '0 auto 56px' }}>
        <div
          className="badge badge-neutral"
          style={{ marginBottom: 18, padding: '6px 14px', fontSize: 13 }}
        >
          <ShieldCheck size={15} color="#3b82f6" /> Pre-Deployment Release Readiness Platform
        </div>
        <h1 style={{ fontSize: 'clamp(32px, 5vw, 52px)', fontWeight: 800, lineHeight: 1.15, marginBottom: 18 }}>
          Know if your release is safe <span style={{ color: '#3b82f6' }}>before</span> you deploy.
        </h1>
        <p style={{ fontSize: 18, color: 'var(--text-muted)', marginBottom: 28 }}>
          DeployGuard evaluates code changes, test runs, dependencies, configuration, database migrations,
          and rollback readiness to produce an actionable 0–100 deployment risk score.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          <Link to={user ? '/scan' : '/login'} className="btn btn-primary" style={{ padding: '12px 22px' }}>
            {user ? 'Start Risk Assessment' : 'Try Live Demo'} <ArrowRight size={16} />
          </Link>
          <Link to="/register" className="btn btn-secondary" style={{ padding: '12px 22px' }}>
            Create Free Account
          </Link>
        </div>
      </section>

      <section className="grid-2" style={{ marginBottom: 48 }}>
        {FEATURES.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.title} className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                <Icon size={20} color="#3b82f6" />
                <h3 style={{ fontSize: 17 }}>{item.title}</h3>
              </div>
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>{item.desc}</p>
            </div>
          );
        })}
      </section>

      <section className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <h3 style={{ fontSize: 18, marginBottom: 4 }}>Ready to evaluate a repository?</h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Analyze any public GitHub repository immediately, connect GitHub OAuth, or run sample release scenarios.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 12, alignItems: 'center', color: '#34d399', fontSize: 14, fontWeight: 600 }}>
          <CheckCircle2 size={18} /> MongoDB + Express + React + Node.js
        </div>
      </section>
    </main>
  );
}

