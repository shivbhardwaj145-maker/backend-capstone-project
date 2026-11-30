const router = require('express').Router();
const User = require('../models/User');
const Ticket = require('../models/Ticket');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

// Agents with their current workload (in-progress tickets)
router.get('/agents', async (req, res, next) => {
  try {
    const agents = await User.find({ role: 'agent' }).sort('name').lean();
    const load = await Ticket.aggregate([
      { $match: { status: 'in_progress', assignedAgent: { $ne: null } } },
      { $group: { _id: '$assignedAgent', n: { $sum: 1 } } },
    ]);
    const map = Object.fromEntries(load.map((l) => [String(l._id), l.n]));
    res.json(agents.map((a) => ({ _id: a._id, name: a.name, email: a.email, activeTickets: map[String(a._id)] || 0 })));
  } catch (e) { next(e); }
});

router.post('/agents', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (await User.findOne({ email: (email || '').toLowerCase() })) return res.status(409).json({ message: 'Email already registered' });
    const a = await User.create({ name, email, password, role: 'agent' });
    res.status(201).json({ _id: a._id, name: a.name, email: a.email });
  } catch (e) { next(e); }
});

module.exports = router;
