import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { StatusBadge, PriorityBadge } from '../components/Badges.jsx';

const blank = { title: '', description: '', category: '', priority: 'medium' };

export default function Tickets() {
  const { user, token } = useAuth();
  const socket = useSocket();
  const [list, setList] = useState([]);
  const [meta, setMeta] = useState({ categories: [], priorities: [], statuses: [] });
  const [status, setStatus] = useState('');
  const [form, setForm] = useState(blank);
  const [error, setError] = useState('');

  const load = () => api(`/tickets${status ? `?status=${status}` : ''}`, { token }).then(setList).catch((e) => setError(e.message));
  useEffect(() => { api('/tickets/meta', { token }).then(setMeta); }, [token]);
  useEffect(() => { load(); }, [status, token]);
  useEffect(() => {
    if (!socket) return;
    socket.on('ticket:updated', load); // new ticket, assignment or status change
    return () => socket.off('ticket:updated', load);
  }, [socket, status]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const create = async (e) => {
    e.preventDefault(); setError('');
    try { await api('/tickets', { method: 'POST', token, body: form }); setForm(blank); load(); } catch (err) { setError(err.message); }
  };

  return (
    <>
      {user.role === 'customer' && (
        <form className="form" onSubmit={create}>
          <h3>Raise a ticket</h3>
          <input placeholder="Subject" required value={form.title} onChange={set('title')} />
          <textarea rows={3} placeholder="Describe your issue" required value={form.description} onChange={set('description')} />
          <div className="row gap wrap">
            <select required value={form.category} onChange={set('category')}>
              <option value="">Category</option>{meta.categories.map((c) => <option key={c}>{c}</option>)}
            </select>
            <select value={form.priority} onChange={set('priority')}>{meta.priorities.map((p) => <option key={p}>{p}</option>)}</select>
            <button className="btn">Submit</button>
          </div>
        </form>
      )}
      {error && <p className="error">{error}</p>}
      <div className="row between wrap">
        <h2>{user.role === 'customer' ? 'My tickets' : user.role === 'agent' ? 'Assigned to me' : 'All tickets'}</h2>
        <select value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">All statuses</option>{meta.statuses.map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
        </select>
      </div>
      {list.length === 0 && <p className="muted">No tickets.</p>}
      {list.map((t) => (
        <Link key={t._id} to={`/tickets/${t._id}`} className="panel ticket">
          <div className="row between wrap"><b>{t.title}</b><span><PriorityBadge p={t.priority} /> <StatusBadge s={t.status} /></span></div>
          <p className="muted small-text">{t.category} · {t.customer?.name} · {t.assignedAgent ? `Agent: ${t.assignedAgent.name}` : 'Unassigned'} · {new Date(t.updatedAt).toLocaleString()}</p>
        </Link>
      ))}
    </>
  );
}
