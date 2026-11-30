import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

export default function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); setError('');
    try { await register(f); nav('/'); } catch (err) { setError(err.message); }
  };
  return (
    <form className="form narrow" onSubmit={submit}>
      <h2>Create customer account</h2>
      {error && <p className="error">{error}</p>}
      <input placeholder="Name" required value={f.name} onChange={set('name')} />
      <input type="email" placeholder="Email" required value={f.email} onChange={set('email')} />
      <input type="password" placeholder="Password (min 6)" minLength={6} required value={f.password} onChange={set('password')} />
      <button className="btn">Sign up</button>
      <p className="muted">Have an account? <Link to="/login">Login</Link></p>
    </form>
  );
}
