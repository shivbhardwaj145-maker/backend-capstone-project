const mongoose = require('mongoose');

const CATEGORIES = ['Billing', 'Technical', 'Account', 'General', 'Feature Request'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: [true, 'Title is required'], trim: true, maxlength: 150 },
    description: { type: String, required: [true, 'Description is required'], trim: true },
    category: { type: String, enum: CATEGORIES, required: [true, 'Category is required'] },
    priority: { type: String, enum: PRIORITIES, default: 'medium' },
    status: { type: String, enum: STATUSES, default: 'open' },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    assignedAgent: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    assignedAt: Date,
    resolvedAt: Date,
    closedAt: Date,
  },
  { timestamps: true }
);
ticketSchema.statics.CATEGORIES = CATEGORIES;
ticketSchema.statics.PRIORITIES = PRIORITIES;
ticketSchema.statics.STATUSES = STATUSES;
module.exports = mongoose.model('Ticket', ticketSchema);
