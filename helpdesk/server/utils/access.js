// Who may see / reply on a ticket
exports.canAccess = (user, ticket) => {
  if (user.role === 'admin') return true;
  if (user.role === 'customer') return String(ticket.customer._id || ticket.customer) === String(user._id);
  if (user.role === 'agent') return !!ticket.assignedAgent && String(ticket.assignedAgent._id || ticket.assignedAgent) === String(user._id);
  return false;
};

// status -> statuses each role may move to
exports.TRANSITIONS = {
  open: { agent: ['in_progress'], admin: ['in_progress'] },
  in_progress: { agent: ['resolved'], admin: ['resolved'] },
  resolved: { agent: ['in_progress', 'closed'], admin: ['in_progress', 'closed'], customer: ['in_progress', 'closed'] },
  closed: {},
};
