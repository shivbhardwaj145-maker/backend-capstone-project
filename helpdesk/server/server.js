require('dotenv').config();
const express = require('express');
const http = require('http');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
const User = require('./models/User');
const Ticket = require('./models/Ticket');
const { canAccess } = require('./utils/access');

const app = express();
const server = http.createServer(app);
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:5173';
const io = new Server(server, { cors: { origin: CLIENT_URL, methods: ['GET', 'POST'] } });
app.set('io', io);

// Authenticate every socket with the same JWT used for REST
io.use(async (socket, next) => {
  try {
    const { id } = jwt.verify(socket.handshake.auth?.token || '', process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) throw new Error('no user');
    socket.user = user;
    next();
  } catch { next(new Error('unauthorized')); }
});

io.on('connection', (socket) => {
  socket.join(`user:${socket.user._id}`);
  if (socket.user.role === 'admin') socket.join('admins');

  // One room per ticket; joining is permission-checked
  socket.on('ticket:join', async (ticketId, ack) => {
    try {
      const t = await Ticket.findById(ticketId);
      if (!t || !canAccess(socket.user, t)) return ack?.({ ok: false });
      socket.join(`ticket:${ticketId}`);
      ack?.({ ok: true });
    } catch { ack?.({ ok: false }); }
  });
  socket.on('ticket:leave', (id) => socket.leave(`ticket:${id}`));
  socket.on('typing', (id) => {
    if (socket.rooms.has(`ticket:${id}`)) socket.to(`ticket:${id}`).emit('typing', { ticketId: id, name: socket.user.name });
  });
});

app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', CLIENT_URL);
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});
app.use(express.json());

app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/tickets', require('./routes/tickets'));
app.use('/api/stats', require('./routes/stats'));
app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));
app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === 'ValidationError') return res.status(400).json({ message: Object.values(err.errors).map((e) => e.message).join(', ') });
  if (err.name === 'CastError') return res.status(400).json({ message: 'Invalid id' });
  if (err.code === 11000) return res.status(409).json({ message: 'Duplicate value' });
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

const PORT = process.env.PORT || 5000;
mongoose.connect(process.env.MONGO_URI)
  .then(() => { console.log('MongoDB connected'); server.listen(PORT, () => console.log(`Server running on port ${PORT}`)); })
  .catch((e) => { console.error('DB connection failed:', e.message); process.exit(1); });
