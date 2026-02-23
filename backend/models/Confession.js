const mongoose = require('mongoose');

const ConfessionSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
  },
  secretCode: {
    type: String,
    required: true,
  },
  reactions: {
    like: [{ type: String }], // Array of user IDs
    love: [{ type: String }],
    laugh: [{ type: String }],
  },
  userId: {
    type: String, // Google ID
    required: false, // Optional for anonymous? User req says "User must login... before posting" so maybe required.
  },
  category: {
    type: String,
    enum: ['General', 'Life_Glitch', 'Personal', 'Love', 'Hidden_Secret'],
    default: 'General',
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Confession', ConfessionSchema);
