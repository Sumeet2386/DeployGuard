import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Github, Play, Sparkles, KeyRound, CheckCircle2 } from 'lucide-react';
import { api } from '../api/client.js';

export function ScanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialProjectId = searchParams.get('projectId') || '';

  const [projects, setProjects] = useState([]);
  const [selectedProjectId, setSelectedProjectId] = useState(initialProjectId);
  const [repoInput, setRepoInput] = useState('');
  const [branch, setBranch] = useState('');
  const [commitSha, setCommitSha] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [rollbackPlanProvided, setRollbackPlanProvided] = useState(false);
  const [rollbackNotes, setRollbackNotes] = useState('');

  // GitHub connection state
  const [ghStatus, setGhStatus] = useState({
    oauthConfigured: false,
    connected: false,
    githubUsername: '',
  });
  const [ghRepos, setGhRepos] = useState([]);
  const [patInput, setPatInput] = useState('');
  const [showPatBox, setShowPatBox] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    Promise.all([api.listProjects(), api.githubStatus()])
      .then(([projData, statusData]) => {
        setProjects(projData.projects);
        setGhStatus(statusData);
        if (initialProjectId) {
          const found = projData.projects.find((p) => p._id === initialProjectId);
          if (found) {
            setRepoInput(found.repoFullName);
            setBranch(found.defaultBranch || 'main');
            setEnvironment(found.environment || 'production');
          }
        }
        if (statusData.connected) {
          api.listGithubRepos().then((d) => setGhRepos(d.repos)).catch(() => {});
        }
      })
      .catch(() => {});
  }, [initialProjectId]);

  const handleProjectSelect = (id) => {
    setSelectedProjectId(id);
    const found = projects.find((p) => p._id === id);
    if (found) {
      setRepoInput(found.repoFullName);
      setBranch(found.defaultBranch || 'main');
      setEnvironment(found.environment || 'production');
    }
  };

  const handleConnectOAuth = async () => {
    setError('');
    try {
      const data = await api.githubAuthUrl();
      window.location.href = data.authorizeUrl;
    } catch (err) {
      setError(err.message);
      setShowPatBox(true);
    }
  };

  const handleSavePat = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    try {
      const data = await api.saveGithubToken(patInput);
      setGhStatus((prev) => ({
        ...prev,
        connected: true,
        githubUsername: data.githubUsername,
      }));
      setPatInput('');
      setShowPatBox(false);
      setInfo(`Connected to GitHub as @${data.githubUsername}`);
      const repoData = await api.listGithubRepos();
      setGhRepos(repoData.repos);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDisconnect = async () => {
    await api.disconnectGithub();
    setGhStatus((prev) => ({ ...prev, connected: false, githubUsername: '' }));
    setGhRepos([]);
  };

  const handleAnalyze = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await api.analyzeRelease({
        ...(selectedProjectId ? { projectId: selectedProjectId } : {}),
        repoInput,
        branch: branch || undefined,
        commitSha: commitSha || undefined,
        environment,
        rollbackPlanProvided,
        rollbackNotes,
      });
      navigate(`/assessments/${data.assessment._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const runPreset = async (presetId, presetEnv, hasRollback) => {
    setError('');
    setLoading(true);
    try {
      const data = await api.analyzeRelease({
        presetId,
        environment: presetEnv,
        rollbackPlanProvided: hasRollback,
        rollbackNotes: hasRollback ? 'Revert tag v2.3.9 via ArgoCD rollback.' : '',
      });
      navigate(`/assessments/${data.assessment._id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container" style={{ maxWidth: 880, paddingTop: 32, paddingBottom: 64 }}>
      <h1 style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}>New Deployment Assessment</h1>
      <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 24 }}>
        Connect a GitHub repository, configure target release settings, and evaluate deployment risk.
      </p>

      {error && (
        <div className="alert-error" style={{ marginBottom: 16 }}>
          {error}
        </div>
      )}
      {info && (
        <div className="alert-success" style={{ marginBottom: 16 }}>
          {info}
        </div>
      )}

      {/* Quick Demo Presets */}
      <section className="card" style={{ marginBottom: 20 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <Sparkles size={18} color="#3b82f6" />
          <h2 style={{ fontSize: 16 }}>Instant Sample Scenarios (Zero GitHub Setup)</h2>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, marginBottom: 12 }}>
          Test all 6 analyzers and the What-If Simulator immediately with realistic release snapshots:
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            disabled={loading}
            onClick={() => runPreset('payment-hotfix-risky', 'production', false)}
            className="btn btn-danger"
          >
            Simulate Risky Payment Release (Production)
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => runPreset('safe-ui-release', 'staging', true)}
            className="btn btn-secondary"
          >
            Simulate Safe UI Release (Staging)
          </button>
        </div>
      </section>

      {/* GitHub Connection Card */}
      <section className="card" style={{ marginBottom: 20 }}>
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Github size={20} />
            <div>
              <div style={{ fontWeight: 600 }}>GitHub Access</div>
              <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                {ghStatus.connected
                  ? `Connected as @${ghStatus.githubUsername} (private repos & higher rate limits enabled)`
                  : 'Public repositories work without login. Connect GitHub for private repos.'}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {ghStatus.connected ? (
              <button type="button" onClick={handleDisconnect} className="btn btn-secondary">
                Disconnect @{ghStatus.githubUsername}
              </button>
            ) : (
              <>
                {ghStatus.oauthConfigured && (
                  <button type="button" onClick={handleConnectOAuth} className="btn btn-primary">
                    <Github size={16} /> Connect GitHub OAuth
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPatBox(!showPatBox)}
                  className="btn btn-secondary"
                >
                  <KeyRound size={16} /> Use Personal Access Token
                </button>
              </>
            )}
          </div>
        </div>

        {showPatBox && !ghStatus.connected && (
          <form
            onSubmit={handleSavePat}
            style={{ display: 'flex', gap: 10, marginTop: 14, flexWrap: 'wrap' }}
          >
            <input
              className="input"
              style={{ flex: 1, minWidth: 220 }}
              type="password"
              required
              value={patInput}
              onChange={(e) => setPatInput(e.target.value)}
              placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
            />
            <button type="submit" className="btn btn-primary">
              Save Token
            </button>
          </form>
        )}
      </section>

      {/* Main Assessment Form */}
      <form onSubmit={handleAnalyze} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {projects.length > 0 && (
          <div>
            <label className="label">Select Existing Project (Optional)</label>
            <select
              className="input"
              value={selectedProjectId}
              onChange={(e) => handleProjectSelect(e.target.value)}
            >
              <option value="">-- Enter repository manually --</option>
              {projects.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} ({p.repoFullName})
                </option>
              ))}
            </select>
          </div>
        )}

        {ghRepos.length > 0 && (
          <div>
            <label className="label">Pick from Your GitHub Repositories</label>
            <select
              className="input"
              value=""
              onChange={(e) => {
                const chosen = ghRepos.find((r) => r.fullName === e.target.value);
                if (chosen) {
                  setRepoInput(chosen.fullName);
                  setBranch(chosen.defaultBranch || 'main');
                }
              }}
            >
              <option value="">-- Select a GitHub repository --</option>
              {ghRepos.map((r) => (
                <option key={r.id} value={r.fullName}>
                  {r.fullName} {r.private ? '(Private)' : ''}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid-2">
          <div>
            <label className="label">GitHub Repository (URL or owner/repo) *</label>
            <input
              className="input"
              required
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="e.g. expressjs/express"
            />
          </div>
          <div>
            <label className="label">Target Environment</label>
            <select
              className="input"
              value={environment}
              onChange={(e) => setEnvironment(e.target.value)}
            >
              <option value="production">production (1.2x risk weight)</option>
              <option value="staging">staging (1.0x risk weight)</option>
              <option value="development">development (0.75x risk weight)</option>
            </select>
          </div>
        </div>

        <div className="grid-2">
          <div>
            <label className="label">Branch (Optional, defaults to repo default)</label>
            <input
              className="input"
              value={branch}
              onChange={(e) => setBranch(e.target.value)}
              placeholder="main"
            />
          </div>
          <div>
            <label className="label">Commit SHA (Optional, defaults to latest)</label>
            <input
              className="input"
              value={commitSha}
              onChange={(e) => setCommitSha(e.target.value)}
              placeholder="Latest commit on branch"
            />
          </div>
        </div>

        <div
          style={{
            padding: 14,
            borderRadius: 8,
            background: 'var(--bg-elevated)',
            border: '1px solid var(--border)',
          }}
        >
          <label style={{ display: 'flex', alignItems: 'center', gap: 10, cursor: 'pointer', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={rollbackPlanProvided}
              onChange={(e) => setRollbackPlanProvided(e.target.checked)}
            />
            <CheckCircle2 size={16} color="#10b981" />
            Rollback / recovery plan is documented for this release
          </label>
          {rollbackPlanProvided && (
            <textarea
              className="input"
              rows={2}
              style={{ marginTop: 10 }}
              value={rollbackNotes}
              onChange={(e) => setRollbackNotes(e.target.value)}
              placeholder="e.g. Revert to release tag v2.3.1 and run down-migration 20261219_down.sql"
            />
          )}
        </div>

        <button type="submit" disabled={loading} className="btn btn-primary" style={{ padding: '12px 20px' }}>
          <Play size={16} />
          {loading ? 'Analyzing Repository & Signals...' : 'Start Risk Analysis'}
        </button>
      </form>
    </main>
  );
}

