import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, duration, label } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';

export default function AdminDashboard() {
  const { token } = useAuth();
  const socket = useSocket();
  const [perf, setPerf] = useState([]);
  const [ov, setOv] = useState(null);
  const [unassigned, setUnassigned] = useState([]);
  const [agents, setAgents] = useState([]);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  const load = () => {
    api('/stats/agents', { token }).then(setPerf).catch((e) => setError(e.message));
    api('/stats/overview', { token }).then(setOv).catch(() => {});
    api('/tickets?unassigned=true', { token }).then(setUnassigned).catch(() => {});
    api('/users/agents', { token }).then(setAgents).catch(() => {});
  };
  useEffect(load, [token]);
  useEffect(() => {
    if (!socket) return;
    socket.on('ticket:updated', load);
    return () => socket.off('ticket:updated', load);
  }, [socket]);

  const assign = async (ticketId, agentId) => {
    if (!agentId) return;
    try { await api(`/tickets/${ticketId}/assign`, { method: 'PATCH', token, body: { agentId } }); load(); } catch (e) { setError(e.message); }
  };
  const createAgent = async (e) => {
    e.preventDefault(); setError(''); setMsg('');
    try { await api('/users/agents', { method: 'POST', token, body: form }); setMsg('Agent created'); setForm({ name: '', email: '', password: '' }); load(); }
    catch (err) { setError(err.message); }
  };

  return (
    <>
      <h2>Admin dashboard</h2>
      {error && <p className="error">{error}</p>}
      {ov && (
        <div className="panel stats">
          <div><span className="big">{ov.total}</span><span className="muted">Tickets</span></div>
          <div><span className="big">{duration(ov.avgResolutionMs)}</span><span className="muted">Avg resolution time</span></div>
          {['open', 'in_progress', 'resolved', 'closed'].map((s) => <div key={s}><span className="big">{ov.byStatus[s] || 0}</span><span className="muted">{label(s)}</span></div>)}
        </div>
      )}

      <h3>Agent performance</h3>
      <table className="table">
        <thead><tr><th>Agent</th><th>Assigned</th><th>Active</th><th>Resolved</th><th>Rate</th><th>Avg resolution</th><th>Replies</th></tr></thead>
        <tbody>
          {perf.map((p) => (
            <tr key={p.agentId}><td>{p.name}</td><td>{p.assigned}</td><td>{p.active}</td><td>{p.resolved}</td><td>{p.resolutionRate}%</td><td>{duration(p.avgResolutionMs)}</td><td>{p.replies}</td></tr>
          ))}
          {perf.length === 0 && <tr><td colSpan="7" className="muted">No assigned tickets yet.</td></tr>}
        </tbody>
      </table>

      <h3>Unassigned tickets</h3>
      {unassigned.length === 0 && <p className="muted">All tickets are assigned.</p>}
      {unassigned.map((t) => (
        <div key={t._id} className="panel row between wrap">
          <span><Link to={`/tickets/${t._id}`}>{t.title}</Link> <span className="muted small-text">· {t.priority} · {t.customer?.name}</span></span>
          <select defaultValue="" onChange={(e) => assign(t._id, e.target.value)}>
            <option value="">Assign to…</option>
            {agents.map((a) => <option key={a._id} value={a._id}>{a.name} ({a.activeTickets})</option>)}
          </select>
        </div>
      ))}

      <form className="form" onSubmit={createAgent}>
        <h3>Add support agent</h3>
        {msg && <p className="success">{msg}</p>}
        <div className="row gap wrap">
          <input placeholder="Name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          <input type="email" placeholder="Email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input type="password" placeholder="Password" minLength={6} required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
          <button className="btn">Create</button>
        </div>
      </form>
    </>
  );
}
