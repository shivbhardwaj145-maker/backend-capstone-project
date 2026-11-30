import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSocket } from '../context/SocketContext.jsx';
import { StatusBadge, PriorityBadge } from '../components/Badges.jsx';

// Which status buttons each role sees for each status (server enforces the same rules)
const ACTIONS = {
  open: { agent: ['in_progress'], admin: ['in_progress'] },
  in_progress: { agent: ['resolved'], admin: ['resolved'] },
  resolved: { agent: ['in_progress', 'closed'], admin: ['in_progress', 'closed'], customer: ['in_progress', 'closed'] },
  closed: {},
};
const BTN = { in_progress: 'Start / Reopen', resolved: 'Mark resolved', closed: 'Close ticket' };

export default function TicketDetail() {
  const { id } = useParams();
  const { user, token } = useAuth();
  const socket = useSocket();
  const [t, setT] = useState(null);
  const [replies, setReplies] = useState([]);
  const [agents, setAgents] = useState([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState('');
  const [error, setError] = useState('');
  const bottom = useRef(null);
  const typingTimer = useRef(null);
  const lastTyping = useRef(0);

  useEffect(() => {
    api(`/tickets/${id}`, { token }).then(setT).catch((e) => setError(e.message));
    api(`/tickets/${id}/replies`, { token }).then(setReplies).catch(() => {});
    if (user.role === 'admin') api('/users/agents', { token }).then(setAgents).catch(() => {});
  }, [id, token]);

  // Join this ticket's Socket.IO room for the live thread
  useEffect(() => {
    if (!socket) return;
    const join = () => socket.emit('ticket:join', id, () => {});
    join();
    socket.on('connect', join); // rejoin after reconnect
    const onReply = (r) => { setReplies((p) => (p.some((x) => x._id === r._id) ? p : [...p, r])); setTyping(''); };
    const onTicket = (tk) => { if (tk._id === id) setT(tk); };
    const onTyping = (d) => {
      if (d.ticketId !== id) return;
      setTyping(`${d.name} is typing…`);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(''), 2000);
    };
    socket.on('reply:new', onReply); socket.on('ticket:updated', onTicket); socket.on('typing', onTyping);
    return () => { socket.emit('ticket:leave', id); socket.off('connect', join); socket.off('reply:new', onReply); socket.off('ticket:updated', onTicket); socket.off('typing', onTyping); };
  }, [socket, id]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [replies]);

  const send = async (e) => {
    e.preventDefault(); setError('');
    if (!text.trim()) return;
    try { await api(`/tickets/${id}/replies`, { method: 'POST', token, body: { message: text } }); setText(''); }
    catch (err) { setError(err.message); }
  };
  const onType = (e) => {
    setText(e.target.value);
    if (socket && Date.now() - lastTyping.current > 1000) { lastTyping.current = Date.now(); socket.emit('typing', id); }
  };
  const changeStatus = async (status) => {
    try { setT(await api(`/tickets/${id}/status`, { method: 'PATCH', token, body: { status } })); } catch (err) { setError(err.message); }
  };
  const assign = async (agentId) => {
    if (!agentId) return;
    try { setT(await api(`/tickets/${id}/assign`, { method: 'PATCH', token, body: { agentId } })); } catch (err) { setError(err.message); }
  };

  if (!t) return error ? <p className="error">{error}</p> : <p>Loading…</p>;
  const actions = (ACTIONS[t.status] || {})[user.role] || [];
  const canReply = t.status !== 'closed';

  return (
    <>
      <Link to="/">← All tickets</Link>
      <div className="panel">
        <div className="row between wrap"><h2 style={{ margin: 0 }}>{t.title}</h2><span><PriorityBadge p={t.priority} /> <StatusBadge s={t.status} /></span></div>
        <p className="muted small-text">{t.category} · opened by {t.customer?.name} · {t.assignedAgent ? `assigned to ${t.assignedAgent.name}` : 'unassigned'}</p>
        <div className="row gap wrap">
          {user.role === 'admin' && !['resolved', 'closed'].includes(t.status) && (
            <select value={t.assignedAgent?._id || ''} onChange={(e) => assign(e.target.value)}>
              <option value="">Assign to agent…</option>
              {agents.map((a) => <option key={a._id} value={a._id}>{a.name} ({a.activeTickets} active)</option>)}
            </select>
          )}
          {actions.map((s) => <button key={s} className="btn small" onClick={() => changeStatus(s)}>{BTN[s]}</button>)}
        </div>
      </div>

      {error && <p className="error">{error}</p>}
      <div className="thread">
        {replies.map((r) => {
          const mine = r.author?._id === user.id;
          return (
            <div key={r._id} className={`bubble ${mine ? 'mine' : ''} role-${r.authorRole}`}>
              <div className="meta">{r.author?.name} · {r.authorRole} · {new Date(r.createdAt).toLocaleTimeString()}</div>
              {r.message}
            </div>
          );
        })}
        <div className="typing">{typing}</div>
        <div ref={bottom} />
      </div>

      {canReply ? (
        <form className="row gap" onSubmit={send}>
          <input value={text} onChange={onType} placeholder="Write a reply…" />
          <button className="btn">Send</button>
        </form>
      ) : <p className="muted">This ticket is closed.</p>}
    </>
  );
}
