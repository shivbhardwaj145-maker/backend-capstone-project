import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Navbar() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  return (
    <header className="nav">
      <Link to="/" className="brand">HelpDesk</Link>
      <nav>
        {user && <Link to="/">Tickets</Link>}
        {user?.role === 'admin' && <Link to="/admin">Admin</Link>}
        {user ? (
          <><span className="muted">{user.name} ({user.role})</span><button className="btn small" onClick={() => { logout(); nav('/login'); }}>Logout</button></>
        ) : (
          <><Link to="/login">Login</Link><Link to="/register" className="btn small">Sign up</Link></>
        )}
      </nav>
    </header>
  );
}
