const mongoose = require('mongoose');

const RoomSchema = new mongoose.Schema({
  roomNo: { type: Number, required: true, unique: true },
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  isLocked: { type: Boolean, default: false },
  matrixConfig: {
    rows: { type: Number, required: true, min: 1, max: 20 },
    columns: { type: Number, required: true, min: 1, max: 20 },
    // Columns after which a charging strip appears (0-indexed)
    chargingAfterColumns: { type: [Number], default: [] }
  },
  createdAt: { type: Date, default: Date.now }
});

module.exports = mongoose.model('Room', RoomSchema);
