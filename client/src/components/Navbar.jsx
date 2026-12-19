import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ShieldCheck, LogOut, PlusCircle, LayoutDashboard } from 'lucide-react';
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
        background: 'rgba(11, 16, 32, 0.9)',
        backdropFilter: 'blur(8px)',
        position: 'sticky',
        top: 0,
        zIndex: 20,
      }}
    >
      <div
        className="container"
        style={{
          height: 64,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 16,
        }}
      >
        <Link
          to={user ? '/dashboard' : '/'}
          style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 700, fontSize: 18 }}
        >
          <ShieldCheck size={24} color="#3b82f6" />
          <span>DeployGuard</span>
        </Link>

        {user ? (
          <nav style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <Link
              to="/dashboard"
              className={`btn ${isActive('/dashboard') ? 'btn-primary' : 'btn-secondary'}`}
            >
              <LayoutDashboard size={16} />
              Dashboard
            </Link>
            <Link
              to="/scan"
              className={`btn ${isActive('/scan') ? 'btn-primary' : 'btn-secondary'}`}
            >
              <PlusCircle size={16} />
              New Assessment
            </Link>
            <span style={{ color: 'var(--text-muted)', fontSize: 13, marginLeft: 4 }}>
              {user.name}
            </span>
            <button onClick={handleLogout} className="btn btn-secondary" title="Log out">
              <LogOut size={16} />
            </button>
          </nav>
        ) : (
          <nav style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <Link to="/login" className="btn btn-secondary">
              Login
            </Link>
            <Link to="/register" className="btn btn-primary">
              Get Started
            </Link>
          </nav>
        )}
      </div>
    </header>
  );
}

