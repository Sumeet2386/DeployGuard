import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { api } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';

export function AuthPage({ mode = 'login' }) {
  const isRegister = mode === 'register';
  const navigate = useNavigate();
  const { loginWithPayload } = useAuth();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = isRegister
        ? await api.register({ name, email, password })
        : await api.login({ email, password });
      loginWithPayload(data);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await api.demoLogin();
      loginWithPayload(data);
      navigate('/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="container" style={{ maxWidth: 460, paddingTop: 56, paddingBottom: 64 }}>
      <div className="card">
        <h2 style={{ fontSize: 24, marginBottom: 6 }}>
          {isRegister ? 'Create DeployGuard Account' : 'Sign In to DeployGuard'}
        </h2>
        <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 20 }}>
          {isRegister
            ? 'Start tracking projects and evaluating deployment risks.'
            : 'Access your projects, assessment history, and What-If Simulator.'}
        </p>

        {error && (
          <div className="alert-error" style={{ marginBottom: 16 }}>
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {isRegister && (
            <div>
              <label className="label">Full Name</label>
              <input
                className="input"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Sumeet Gite"
              />
            </div>
          )}

          <div>
            <label className="label">Email</label>
            <input
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@company.com"
            />
          </div>

          <div>
            <label className="label">Password</label>
            <input
              className="input"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? 'Please wait...' : isRegister ? 'Create Account' : 'Sign In'}
          </button>
        </form>

        <div style={{ margin: '18px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
          OR
        </div>

        <button
          type="button"
          onClick={handleDemoLogin}
          disabled={loading}
          className="btn btn-secondary"
          style={{ width: '100%' }}
        >
          <Sparkles size={16} color="#3b82f6" /> Instant 1-Click Demo Login
        </button>

        <p style={{ marginTop: 18, textAlign: 'center', fontSize: 14, color: 'var(--text-muted)' }}>
          {isRegister ? (
            <>
              Already have an account?{' '}
              <Link to="/login" style={{ color: '#3b82f6', fontWeight: 600 }}>
                Sign in
              </Link>
            </>
          ) : (
            <>
              Need an account?{' '}
              <Link to="/register" style={{ color: '#3b82f6', fontWeight: 600 }}>
                Register
              </Link>
            </>
          )}
        </p>
      </div>
    </main>
  );
}

