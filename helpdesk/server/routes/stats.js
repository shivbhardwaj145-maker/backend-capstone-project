const router = require('express').Router();
const Ticket = require('../models/Ticket');
const Reply = require('../models/Reply');
const { protect, authorize } = require('../middleware/auth');

router.use(protect, authorize('admin'));

const RESOLVED = ['resolved', 'closed'];
// resolution time = createdAt -> resolvedAt (only for tickets that have been resolved)
const resolutionMs = { $cond: [{ $gt: ['$resolvedAt', null] }, { $subtract: ['$resolvedAt', '$createdAt'] }, null] };

// Per-agent performance
router.get('/agents', async (req, res, next) => {
  try {
    const perf = await Ticket.aggregate([
      { $match: { assignedAgent: { $ne: null } } },
      { $group: {
        _id: '$assignedAgent',
        assigned: { $sum: 1 },
        active: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
        resolved: { $sum: { $cond: [{ $in: ['$status', RESOLVED] }, 1, 0] } },
        avgResolutionMs: { $avg: resolutionMs },
      } },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'agent' } },
      { $unwind: '$agent' },
      { $project: { _id: 0, agentId: '$_id', name: '$agent.name', assigned: 1, active: 1, resolved: 1, avgResolutionMs: 1,
        resolutionRate: { $cond: [{ $gt: ['$assigned', 0] }, { $round: [{ $multiply: [{ $divide: ['$resolved', '$assigned'] }, 100] }, 0] }, 0] } } },
      { $sort: { resolved: -1, avgResolutionMs: 1 } },
    ]);
    const replies = await Reply.aggregate([{ $match: { authorRole: 'agent' } }, { $group: { _id: '$author', n: { $sum: 1 } } }]);
    const rm = Object.fromEntries(replies.map((r) => [String(r._id), r.n]));
    res.json(perf.map((p) => ({ ...p, replies: rm[String(p.agentId)] || 0 })));
  } catch (e) { next(e); }
});

// Overall numbers
router.get('/overview', async (req, res, next) => {
  try {
    const [r] = await Ticket.aggregate([{ $facet: {
      byStatus: [{ $group: { _id: '$status', count: { $sum: 1 } } }],
      byPriority: [{ $group: { _id: '$priority', count: { $sum: 1 } } }],
      byCategory: [{ $group: { _id: '$category', count: { $sum: 1 } } }, { $sort: { count: -1 } }],
      avg: [{ $match: { resolvedAt: { $ne: null } } }, { $group: { _id: null, avgResolutionMs: { $avg: { $subtract: ['$resolvedAt', '$createdAt'] } } } }],
      total: [{ $count: 'n' }],
    } }]);
    const toObj = (a) => Object.fromEntries(a.map((x) => [x._id, x.count]));
    res.json({
      total: r.total[0]?.n || 0,
      avgResolutionMs: r.avg[0]?.avgResolutionMs || 0,
      byStatus: toObj(r.byStatus), byPriority: toObj(r.byPriority), byCategory: toObj(r.byCategory),
    });
  } catch (e) { next(e); }
});

module.exports = router;
