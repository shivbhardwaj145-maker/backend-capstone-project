const mongoose = require('mongoose');

const replySchema = new mongoose.Schema(
  {
    ticket: { type: mongoose.Schema.Types.ObjectId, ref: 'Ticket', required: true, index: true },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    authorRole: { type: String, enum: ['customer', 'agent', 'admin'], required: true },
    message: { type: String, required: [true, 'Message is required'], trim: true, maxlength: 2000 },
  },
  { timestamps: true }
);
module.exports = mongoose.model('Reply', replySchema);
