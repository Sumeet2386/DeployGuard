import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Copy,
  Check,
  Cpu,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Layers,
  RefreshCw,
} from 'lucide-react';
import { api } from '../api/client.js';
import { DecisionBadge } from '../components/DecisionBadge.jsx';
import { RiskGauge } from '../components/RiskGauge.jsx';

export function ReportPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [assessment, setAssessment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [rescanning, setRescanning] = useState(false);
  const [severityFilter, setSeverityFilter] = useState('all');
  const [rollbackInput, setRollbackInput] = useState('');
  const [savingRollback, setSavingRollback] = useState(false);
  const [rollbackError, setRollbackError] = useState('');

  const filterFindings = (findings) => {
    if (severityFilter === 'all') return findings;
    if (severityFilter === 'critical-high') return findings.filter(f => f.severity !== 'low');
    if (severityFilter === 'medium-low') return findings.filter(f => f.severity !== 'high');
    return findings;
  };

  useEffect(() => {
    setLoading(true);
    api
      .getAssessment(id)
      .then((data) => setAssessment(data.assessment))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleRescan = async () => {
    if (!assessment) return;
    setRescanning(true);
    setError('');
    try {
      const data = await api.analyzeRelease({
        projectId: assessment.project?._id || assessment.project,
        repoInput: assessment.repoFullName,
        branch: assessment.branch,
        environment: assessment.environment,
        rollbackPlanProvided: assessment.rollbackPlanProvided,
        rollbackNotes: assessment.rollbackNotes || '',
      });
      navigate(`/assessments/${data.assessment._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setRescanning(false);
    }
  };

  const handleSaveRollback = async (e) => {
    e.preventDefault();
    setRollbackError('');
    setSavingRollback(true);
    try {
      const data = await api.updateRollbackPlan(assessment._id, rollbackInput);
      setAssessment(data.assessment);
      setRollbackInput('');
    } catch (err) {
      setRollbackError(err.message);
    } finally {
      setSavingRollback(false);
    }
  };

  const copyMarkdownReport = async () => {
    if (!assessment) return;
    const lines = [
      `## DeployGuard Risk Report — ${assessment.repoFullName}`,
      `- **Decision:** ${assessment.decision}`,
      `- **Risk Score:** ${assessment.riskScore}/100`,
      `- **Branch / Environment:** \`${assessment.branch}\` (${assessment.environment})`,
      `- **Commit:** \`${assessment.commitSha.slice(0, 7)}\` — ${assessment.commitMessage}`,
      '',
      `### Summary`,
      assessment.aiExplanation,
      '',
      `### Recommendations`,
      ...(assessment.recommendations.length > 0
        ? assessment.recommendations.map((r) => `- ${r}`)
        : ['- No blockers detected.']),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <main className="container" style={{ paddingTop: 40 }}>
        <div className="card">Loading deployment risk report...</div>
      </main>
    );
  }

  if (error || !assessment) {
    return (
      <main className="container" style={{ paddingTop: 40 }}>
        <div className="alert-error">{error || 'Assessment not found'}</div>
      </main>
    );
  }

  const StatusIcon = ({ status }) => {
    if (status === 'pass') return <CheckCircle2 size={18} color="#10b981" />;
    if (status === 'warn') return <AlertTriangle size={18} color="#f59e0b" />;
    return <XCircle size={18} color="#ef4444" />;
  };

  return (
    <main className="container" style={{ paddingTop: 28, paddingBottom: 64 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 20,
        }}
      >
        <Link to="/dashboard" className="btn btn-secondary">
          <ArrowLeft size={16} /> Back to Dashboard
        </Link>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            onClick={handleRescan}
            disabled={rescanning}
            className="btn btn-primary"
          >
            <RefreshCw size={15} />
            {rescanning ? 'Re-scanning...' : 'Re-scan Latest'}
          </button>
          <button onClick={copyMarkdownReport} className="btn btn-secondary">
            {copied ? <Check size={16} color="#10b981" /> : <Copy size={16} />}
            {copied ? 'Copied Markdown!' : 'Copy Markdown Report'}
          </button>
        </div>
      </div>

      {/* Header Score & Decision Card */}
      <section className="card" style={{ marginBottom: 20 }}>
        <div className="grid-2" style={{ alignItems: 'center' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
              <DecisionBadge decision={assessment.decision} />
              <span className="badge badge-neutral">{assessment.environment}</span>
              <span className="badge badge-neutral">{assessment.branch}</span>
            </div>
            <h1 style={{ fontSize: 24, fontWeight: 800, marginBottom: 4 }}>
              {assessment.repoFullName}
            </h1>
            <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              Commit <code>{assessment.commitSha.slice(0, 7)}</code> · {assessment.commitMessage || 'No commit message'}
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 6 }}>
              {assessment.changeStats?.filesChanged ?? 0} files changed (+
              {assessment.changeStats?.additions ?? 0} / -{assessment.changeStats?.deletions ?? 0})
              {assessment.scoreDelta !== null && (
                <span style={{ marginLeft: 10, fontWeight: 600 }}>
                  · Delta vs. previous scan:{' '}
                  <span style={{ color: assessment.scoreDelta <= 0 ? 'var(--ready)' : 'var(--blocked)' }}>
                    {assessment.scoreDelta > 0 ? `+${assessment.scoreDelta}` : assessment.scoreDelta}
                  </span>
                </span>
              )}
            </p>
          </div>
          <RiskGauge score={assessment.riskScore} decision={assessment.decision} />
        </div>
      </section>

      {/* AI Explanation + Impacted Components */}
      <div className="grid-2" style={{ marginBottom: 20 }}>
        <section className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Cpu size={16} color="#18181b" />
              <h2 style={{ fontSize: 17 }}>Risk Explanation</h2>
            </div>
            <span className="badge badge-neutral">{assessment.aiSource}</span>
          </div>
          <p style={{ fontSize: 14, color: 'var(--text)' }}>{assessment.aiExplanation}</p>
        </section>

        <section className="card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <Layers size={16} color="#18181b" />
            <h2 style={{ fontSize: 17 }}>Impacted Components</h2>
          </div>
          {assessment.impactedComponents?.length > 0 ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>
              {assessment.impactedComponents.map((comp) => (
                <span key={comp} className="badge badge-neutral">
                  {comp}
                </span>
              ))}
            </div>
          ) : (
            <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>No components mapped.</p>
          )}

          <h3 style={{ fontSize: 14, marginBottom: 6, color: 'var(--text-muted)' }}>
            Recommended Actions
          </h3>
          {assessment.recommendations?.length > 0 ? (
            <ul style={{ paddingLeft: 18, fontSize: 13, color: 'var(--text)', display: 'flex', flexDirection: 'column', gap: 4 }}>
              {assessment.recommendations.map((rec, i) => (
                <li key={i}>{rec}</li>
              ))}
            </ul>
          ) : (
            <p style={{ fontSize: 13, color: 'var(--ready)' }}>All checks passed. Ready to deploy.</p>
          )}
        </section>
      </div>

      {/* Rollback Plan Documentation */}
      <section className="card" style={{ marginBottom: 20 }}>
        {assessment.rollbackPlanProvided ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <CheckCircle2 size={16} color="var(--ready)" />
              <h2 style={{ fontSize: 16 }}>Documented Rollback Plan</h2>
            </div>
            <p className="mono" style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {assessment.rollbackNotes || 'Rollback plan confirmed.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSaveRollback}>
            <h2 style={{ fontSize: 16, marginBottom: 4 }}>Document Rollback &amp; Recovery Plan</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>
              Add your rollback procedure (e.g., revert commit, previous release tag, or DB down-migration) to resolve the missing-rollback finding and recalculate the score.
            </p>
            {rollbackError && (
              <div className="alert-error" style={{ marginBottom: 10 }}>
                {rollbackError}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 240 }}
                required
                minLength={5}
                value={rollbackInput}
                onChange={(e) => setRollbackInput(e.target.value)}
                placeholder="e.g. git revert 9f4a2c1 and redeploy previous Vercel build"
              />
              <button type="submit" disabled={savingRollback} className="btn btn-primary">
                {savingRollback ? 'Saving...' : 'Save Rollback Plan & Re-score'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Severity filter buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button
          onClick={() => setSeverityFilter('all')}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: severityFilter === 'all' ? '2px solid #3b82f6' : '2px solid var(--border)',
            background: severityFilter === 'all' ? '#3b82f6' : 'transparent',
            color: severityFilter === 'all' ? '#fff' : 'var(--text)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          All
        </button>
        <button
          onClick={() => setSeverityFilter('critical-high')}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: severityFilter === 'critical-high' ? '2px solid #ef4444' : '2px solid var(--border)',
            background: severityFilter === 'critical-high' ? '#ef4444' : 'transparent',
            color: severityFilter === 'critical-high' ? '#fff' : 'var(--text)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Critical/High
        </button>
        <button
          onClick={() => setSeverityFilter('medium-low')}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: severityFilter === 'medium-low' ? '2px solid #f59e0b' : '2px solid var(--border)',
            background: severityFilter === 'medium-low' ? '#f59e0b' : 'transparent',
            color: severityFilter === 'medium-low' ? '#fff' : 'var(--text)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Medium/Low
        </button>
      </div>

      {/* 6 Analyzer Cards */}
      <section style={{ marginBottom: 20 }}>
        <h2 style={{ fontSize: 18, marginBottom: 12 }}>6-Point Release Analysis</h2>
        <div className="grid-3">
          {assessment.analyzers.map((item) => (
            <div key={item.category} className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <span style={{ fontWeight: 600, fontSize: 15 }}>{item.label}</span>
                <StatusIcon status={item.status} />
              </div>
              <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 8 }}>
                {item.summary}
              </p>
              <span className="badge badge-neutral">+{item.scoreContribution} raw risk pts</span>
            </div>
          ))}
        </div>
      </section>

      {/* Rollback Plan Documentation */}
      <section className="card" style={{ marginBottom: 20 }}>
        {assessment.rollbackPlanProvided ? (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <CheckCircle2 size={16} color="var(--ready)" />
              <h2 style={{ fontSize: 16 }}>Documented Rollback Plan</h2>
            </div>
            <p className="mono" style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              {assessment.rollbackNotes || 'Rollback plan confirmed.'}
            </p>
          </div>
        ) : (
          <form onSubmit={handleSaveRollback}>
            <h2 style={{ fontSize: 16, marginBottom: 4 }}>Document Rollback &amp; Recovery Plan</h2>
            <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 10 }}>
              Add your rollback procedure (e.g., revert commit, previous release tag, or DB down-migration) to resolve the missing-rollback finding and recalculate the score.
            </p>
            {rollbackError && (
              <div className="alert-error" style={{ marginBottom: 10 }}>
                {rollbackError}
              </div>
            )}
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <input
                className="input"
                style={{ flex: 1, minWidth: 240 }}
                required
                minLength={5}
                value={rollbackInput}
                onChange={(e) => setRollbackInput(e.target.value)}
                placeholder="e.g. git revert 9f4a2c1 and redeploy previous Vercel build"
              />
              <button type="submit" disabled={savingRollback} className="btn btn-primary">
                {savingRollback ? 'Saving...' : 'Save Rollback Plan & Re-score'}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Severity filter buttons */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <button
          onClick={() => setSeverityFilter('all')}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: severityFilter === 'all' ? '2px solid #3b82f6' : '2px solid var(--border)',
            background: severityFilter === 'all' ? '#3b82f6' : 'transparent',
            color: severityFilter === 'all' ? '#fff' : 'var(--text)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          All
        </button>
        <button
          onClick={() => setSeverityFilter('critical-high')}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: severityFilter === 'critical-high' ? '2px solid #ef4444' : '2px solid var(--border)',
            background: severityFilter === 'critical-high' ? '#ef4444' : 'transparent',
            color: severityFilter === 'critical-high' ? '#fff' : 'var(--text)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Critical/High
        </button>
        <button
          onClick={() => setSeverityFilter('medium-low')}
          style={{
            padding: '6px 14px',
            borderRadius: 6,
            border: severityFilter === 'medium-low' ? '2px solid #f59e0b' : '2px solid var(--border)',
            background: severityFilter === 'medium-low' ? '#f59e0b' : 'transparent',
            color: severityFilter === 'medium-low' ? '#fff' : 'var(--text)',
            fontSize: 13,
            cursor: 'pointer',
          }}
        >
          Medium/Low
        </button>
      </div>

      {/* Detailed Findings */}
      {assessment.findings.length > 0 && (
        <section className="card">
          <h2 style={{ fontSize: 18, marginBottom: 14 }}>
            Detailed Risk Findings ({assessment.findings.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {filterFindings(assessment.findings).map((f) => (
                <div
                  key={f.id}
                  style={{
                    padding: 14,
                    borderRadius: 8,
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 6 }}>
                    <strong>{f.title}</strong>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <span className="badge badge-neutral">{f.severity.toUpperCase()}</span>
                      <span className="badge badge-neutral">+{f.points} pts</span>
                    </div>
                  </div>
                  <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 6 }}>
                    {f.description}
                  </p>
                  {f.affectedFiles?.length > 0 && (
                    <p className="mono" style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 6 }}>
                      Files: {f.affectedFiles.join(', ')}
                    </p>
                  )}
                  <p style={{ fontSize: 13, color: '#047857', fontWeight: 500 }}>
                    Recommendation: {f.recommendation}
                  </p>
                </div>
              ))}
          </div>
        </section>
      )}
    </main>
  );
}

