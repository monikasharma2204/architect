import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';

export default function Header() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  return (
    <header className="site-header">
      <div className="header-inner">
        <Link to="/" className="brand">
          Studio Mira
        </Link>
        <nav className="main-nav">
          <NavLink to="/work">Work</NavLink>
          <NavLink to="/services">Services</NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/contact">Contact</NavLink>
        </nav>
        <div className="header-actions">
          {user ? (
            <>
              <Link to="/dashboard" className="btn btn-outline">
                Dashboard
              </Link>
              <span className="user-chip" title={user.email}>
                {user.name}
              </span>
              <button className="btn btn-quiet" onClick={handleLogout}>
                Sign out
              </button>
            </>
          ) : (
            <Link to="/login" className="btn btn-solid">
              Project Login
            </Link>
          )}
        </div>
      </div>
    </header>
  );
}
