import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle, Trash2, ExternalLink, FolderGit2, History } from 'lucide-react';
import { api } from '../api/client.js';
import { DecisionBadge } from '../components/DecisionBadge.jsx';

export function DashboardPage() {
  const [projects, setProjects] = useState([]);
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Quick add project form
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [repoInput, setRepoInput] = useState('');
  const [environment, setEnvironment] = useState('production');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [projData, assessData] = await Promise.all([
        api.listProjects(),
        api.listAssessments(),
      ]);
      setProjects(projData.projects);
      setAssessments(assessData.assessments);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.createProject({ name, repoInput, environment });
      setName('');
      setRepoInput('');
      setShowAdd(false);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteProject = async (id) => {
    try {
      await api.deleteProject(id);
      await loadData();
    } catch (err) {
      setError(err.message);
    }
  };

  const avgScore =
    assessments.length > 0
      ? Math.round(assessments.reduce((s, a) => s + a.riskScore, 0) / assessments.length)
      : 0;
  const blockedCount = assessments.filter((a) => a.decision === 'Not Ready').length;

  return (
    <main className="container" style={{ paddingTop: 32, paddingBottom: 64 }}>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: 12,
          marginBottom: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800 }}>Deployment Risk Dashboard</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            Monitor registered repositories, release readiness scores, and scan history.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={() => setShowAdd(!showAdd)} className="btn btn-secondary">
            <FolderGit2 size={16} /> Register Project
          </button>
          <Link to="/scan" className="btn btn-primary">
            <PlusCircle size={16} /> New Risk Assessment
          </Link>
        </div>
      </div>

      {error && (
        <div className="alert-error" style={{ marginBottom: 20 }}>
          {error}
        </div>
      )}

      {showAdd && (
        <form onSubmit={handleCreateProject} className="card" style={{ marginBottom: 24 }}>
          <h3 style={{ fontSize: 17, marginBottom: 14 }}>Register New Software Project</h3>
          <div className="grid-3">
            <div>
              <label className="label">Project Name</label>
              <input
                className="input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Checkout API"
              />
            </div>
            <div>
              <label className="label">GitHub Repository (URL or owner/repo)</label>
              <input
                className="input"
                required
                value={repoInput}
                onChange={(e) => setRepoInput(e.target.value)}
                placeholder="expressjs/express"
              />
            </div>
            <div>
              <label className="label">Default Environment</label>
              <select
                className="input"
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              >
                <option value="production">production</option>
                <option value="staging">staging</option>
                <option value="development">development</option>
              </select>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            <button type="submit" className="btn btn-primary">
              Save Project
            </button>
            <button type="button" onClick={() => setShowAdd(false)} className="btn btn-secondary">
              Cancel
            </button>
          </div>
        </form>
      )}

      <div className="grid-4" style={{ marginBottom: 28 }}>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Registered Projects</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{projects.length}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Total Assessments</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{assessments.length}</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Average Risk Score</div>
          <div style={{ fontSize: 30, fontWeight: 800, marginTop: 4 }}>{avgScore} / 100</div>
        </div>
        <div className="card">
          <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>Blocked Releases</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: 'var(--blocked)', marginTop: 4 }}>
            {blockedCount}
          </div>
        </div>
      </div>

      {loading ? (
        <div className="card" style={{ color: 'var(--text-muted)' }}>
          Loading dashboard...
        </div>
      ) : (
        <div className="grid-2">
          <section className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <FolderGit2 size={16} color="#18181b" />
              <h2 style={{ fontSize: 18 }}>Projects</h2>
            </div>

            {projects.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                No projects yet. Run a New Risk Assessment or click "Register Project".
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {projects.map((p) => (
                  <div
                    key={p._id}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {p.repoFullName} · {p.environment}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      {p.lastDecision && <DecisionBadge decision={p.lastDecision} />}
                      <Link to={`/scan?projectId=${p._id}`} className="btn btn-secondary">
                        Scan
                      </Link>
                      <button
                        onClick={() => handleDeleteProject(p._id)}
                        className="btn btn-danger"
                        title="Delete project"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
              <History size={16} color="#18181b" />
              <h2 style={{ fontSize: 18 }}>Recent Assessment History</h2>
            </div>

            {assessments.length === 0 ? (
              <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
                No assessments run yet. Click "New Risk Assessment" to evaluate a release.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {assessments.slice(0, 10).map((a) => (
                  <Link
                    key={a._id}
                    to={`/assessments/${a._id}`}
                    style={{
                      padding: 12,
                      borderRadius: 8,
                      background: 'var(--bg-elevated)',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 10,
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 14 }}>{a.repoFullName}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {a.branch} · {a.environment} · Score {a.riskScore}/100
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <DecisionBadge decision={a.decision} />
                      <ExternalLink size={14} color="#94a3b8" />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </main>
  );
}

