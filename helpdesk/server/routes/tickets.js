const router = require('express').Router();
const Ticket = require('../models/Ticket');
const Reply = require('../models/Reply');
const User = require('../models/User');
const { protect, authorize } = require('../middleware/auth');
const { canAccess, TRANSITIONS } = require('../utils/access');

router.use(protect);

const populate = (q) => q.populate('customer', 'name email').populate('assignedAgent', 'name email');

// Tell everyone who cares that a ticket changed
const broadcast = (req, ticket) => {
  const io = req.app.get('io');
  const cid = String(ticket.customer._id || ticket.customer);
  const aid = ticket.assignedAgent && String(ticket.assignedAgent._id || ticket.assignedAgent);
  let r = io.to(`ticket:${ticket._id}`).to(`user:${cid}`).to('admins');
  if (aid) r = r.to(`user:${aid}`);
  r.emit('ticket:updated', ticket);
};

router.get('/meta', (req, res) => res.json({ categories: Ticket.CATEGORIES, priorities: Ticket.PRIORITIES, statuses: Ticket.STATUSES }));

// Role-scoped list
router.get('/', async (req, res, next) => {
  try {
    const q = {};
    if (req.user.role === 'customer') q.customer = req.user._id;
    if (req.user.role === 'agent') q.assignedAgent = req.user._id;
    if (req.query.status) q.status = req.query.status;
    if (req.query.priority) q.priority = req.query.priority;
    if (req.query.unassigned === 'true' && req.user.role === 'admin') q.assignedAgent = null;
    res.json(await populate(Ticket.find(q).sort('-updatedAt')));
  } catch (e) { next(e); }
});

router.post('/', authorize('customer'), async (req, res, next) => {
  try {
    const { title, description, category, priority } = req.body;
    const t = await Ticket.create({ title, description, category, priority, customer: req.user._id });
    await Reply.create({ ticket: t._id, author: req.user._id, authorRole: 'customer', message: description }); // first message of the thread
    const full = await populate(Ticket.findById(t._id));
    broadcast(req, full);
    res.status(201).json(full);
  } catch (e) { next(e); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const t = await populate(Ticket.findById(req.params.id));
    if (!t || !canAccess(req.user, t)) return res.status(404).json({ message: 'Ticket not found' });
    res.json(t);
  } catch (e) { next(e); }
});

// Admin assigns to an agent
router.patch('/:id/assign', authorize('admin'), async (req, res, next) => {
  try {
    const agent = await User.findOne({ _id: req.body.agentId, role: 'agent' });
    if (!agent) return res.status(400).json({ message: 'Agent not found' });
    const t = await Ticket.findById(req.params.id);
    if (!t) return res.status(404).json({ message: 'Ticket not found' });
    if (['resolved', 'closed'].includes(t.status)) return res.status(400).json({ message: 'Cannot reassign a resolved or closed ticket' });
    t.assignedAgent = agent._id;
    t.assignedAt = new Date();
    if (t.status === 'open') t.status = 'in_progress';
    await t.save();
    const full = await populate(Ticket.findById(t._id));
    broadcast(req, full);
    res.json(full);
  } catch (e) { next(e); }
});

// Status flow: open -> in_progress -> resolved -> closed (resolved can be reopened)
router.patch('/:id/status', async (req, res, next) => {
  try {
    const t = await Ticket.findById(req.params.id);
    if (!t || !canAccess(req.user, t)) return res.status(404).json({ message: 'Ticket not found' });
    const { status } = req.body;
    const allowed = (TRANSITIONS[t.status] || {})[req.user.role] || [];
    if (!allowed.includes(status)) return res.status(400).json({ message: `Cannot move from ${t.status} to ${status} as ${req.user.role}` });
    if (status === 'in_progress' && !t.assignedAgent) return res.status(400).json({ message: 'Assign an agent first' });
    t.status = status;
    if (status === 'resolved') t.resolvedAt = new Date();
    if (status === 'closed') t.closedAt = new Date();
    if (status === 'in_progress') t.resolvedAt = undefined; // reopened
    await t.save();
    const full = await populate(Ticket.findById(t._id));
    broadcast(req, full);
    res.json(full);
  } catch (e) { next(e); }
});

router.get('/:id/replies', async (req, res, next) => {
  try {
    const t = await Ticket.findById(req.params.id);
    if (!t || !canAccess(req.user, t)) return res.status(404).json({ message: 'Ticket not found' });
    res.json(await Reply.find({ ticket: t._id }).populate('author', 'name').sort('createdAt'));
  } catch (e) { next(e); }
});

router.post('/:id/replies', async (req, res, next) => {
  try {
    const t = await Ticket.findById(req.params.id);
    if (!t || !canAccess(req.user, t)) return res.status(404).json({ message: 'Ticket not found' });
    if (t.status === 'closed') return res.status(400).json({ message: 'Ticket is closed' });
    if (!(req.body.message || '').trim()) return res.status(400).json({ message: 'Message is required' });
    const r = await Reply.create({ ticket: t._id, author: req.user._id, authorRole: req.user.role, message: req.body.message });
    await Ticket.updateOne({ _id: t._id }, { $set: { updatedAt: new Date() } });
    const full = await r.populate('author', 'name');
    req.app.get('io').to(`ticket:${t._id}`).emit('reply:new', full); // live thread
    res.status(201).json(full);
  } catch (e) { next(e); }
});

module.exports = router;
