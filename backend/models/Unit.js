const mongoose = require('mongoose');

const SeatSchema = new mongoose.Schema({
  // Seat ID format: RoomNo + RowNo + ColNo (e.g. 111, 245)
  seatId: { type: String, required: true, unique: true, index: true },
  roomNo: { type: Number, required: true, index: true },
  row: { type: Number, required: true },
  col: { type: Number, required: true },
  status: {
    type: String,
    enum: ['available', 'reserved', 'maintenance'],
    default: 'available',
    index: true
  },
  hasChargingPoint: { type: Boolean, default: false },
  currentStudentId: { type: String, default: null },
  reservedAt: { type: Date, default: null },
  reservedBy: { type: String, default: null } // Admin ID who reserved
});

module.exports = mongoose.model('Seat', SeatSchema);
