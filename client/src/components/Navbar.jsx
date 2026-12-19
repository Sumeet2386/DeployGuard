import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Shield, LogOut, Plus, LayoutGrid } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header
      style={{
        borderBottom: '1px solid var(--border)',
        background: '#ffffff',
        position: 'sticky',
        top: 0,
        zIndex: 20,
      }}
    >
      <div
        className="container"
        style={{
          height: 56,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <Link
          to={user ? '/dashboard' : '/'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            fontWeight: 700,
            fontSize: 15,
            letterSpacing: '-0.02em',
          }}
        >
          <span
            style={{
              width: 26,
              height: 26,
              borderRadius: 6,
              background: '#18181b',
              color: '#ffffff',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Shield size={15} />
          </span>
          <span>DeployGuard</span>
        </Link>

        {user ? (
          <nav style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link
              to="/dashboard"
              className={`btn ${isActive('/dashboard') ? 'btn-primary' : 'btn-secondary'}`}
            >
              <LayoutGrid size={14} />
              Overview
            </Link>
            <Link
              to="/scan"
              className={`btn ${isActive('/scan') ? 'btn-primary' : 'btn-secondary'}`}
            >
              <Plus size={14} />
              New Scan
            </Link>
            <span
              style={{
                color: 'var(--text-muted)',
                fontSize: 12,
                paddingLeft: 8,
                borderLeft: '1px solid var(--border)',
                marginLeft: 4,
              }}
            >
              {user.name}
            </span>
            <button onClick={handleLogout} className="btn btn-secondary" title="Log out">
              <LogOut size={14} />
            </button>
          </nav>
        ) : (
          <nav style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Link to="/login" className="btn btn-secondary">
              Sign in
            </Link>
            <Link to="/register" className="btn btn-primary">
              Get started
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}
