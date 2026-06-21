import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { useTheme } from '../context/ThemeContext';
import './Navbar.css';

const ThemeIcon = ({ dark }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {dark ? (
      <path d="M21 12.6A9 9 0 1 1 11.4 3a7 7 0 0 0 9.6 9.6Z" />
    ) : (
      <>
        <circle cx="12" cy="12" r="4.5" />
        <path d="M12 2.5v2.5M12 19v2.5M4.6 4.6l1.8 1.8M17.6 17.6l1.8 1.8M2.5 12H5M19 12h2.5M4.6 19.4l1.8-1.8M17.6 6.4l1.8-1.8" />
      </>
    )}
  </svg>
);

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner container-wide">
        <Link to="/" className="navbar-brand">
          Marginalia
        </Link>

        <nav className="navbar-links">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `navbar-link${isActive ? ' is-active' : ''}`}
          >
            Read
          </NavLink>

          {isAuthenticated && (
            <NavLink
              to="/dashboard"
              className={({ isActive }) => `navbar-link${isActive ? ' is-active' : ''}`}
            >
              Dashboard
            </NavLink>
          )}

          {isAuthenticated && (
            <NavLink
              to="/blogs/new"
              className={({ isActive }) => `navbar-link${isActive ? ' is-active' : ''}`}
            >
              Write
            </NavLink>
          )}
        </nav>

        <div className="navbar-auth">
          <button
            type="button"
            className="navbar-theme-toggle"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-pressed={theme === 'dark'}
          >
            <ThemeIcon dark={theme === 'dark'} />
          </button>

          {isAuthenticated ? (
            <>
              <Link to="/profile" className="navbar-user">
                {user?.name}
              </Link>
              <button className="btn btn-text" onClick={handleLogout}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-text">
                Sign in
              </Link>
              <Link to="/signup" className="btn btn-primary btn-sm">
                Join
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;
