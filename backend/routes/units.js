const express = require('express');
const router = express.Router();
const Seat = require('../models/Unit');
const Room = require('../models/Section');
const protect = require('../middleware/authMiddleware');

// GET /api/seats/:roomNo  — Public: anyone can view seats
router.get('/:roomNo', async (req, res) => {
  try {
    const seats = await Seat.find({ roomNo: req.params.roomNo }).sort({ row: 1, col: 1 });
    res.json(seats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/seats/reserve  — Admin only
router.post('/reserve', protect, async (req, res) => {
  try {
    const { seatId, studentId } = req.body;

    if (!studentId || !studentId.trim()) {
      return res.status(400).json({ error: 'Student roll number is required.' });
    }

    const seat = await Seat.findOne({ seatId });
    if (!seat) return res.status(404).json({ error: 'Seat not found.' });
    if (seat.status !== 'available') {
      return res.status(400).json({ error: `Seat is already ${seat.status}.` });
    }

    const room = await Room.findOne({ roomNo: seat.roomNo });
    if (room?.isLocked) {
      return res.status(403).json({ error: 'This room is currently locked.' });
    }

    seat.status = 'reserved';
    seat.currentStudentId = studentId.trim().toLowerCase();
    seat.reservedAt = new Date();
    await seat.save();

    req.app.get('io').emit('seatUpdate', seat);
    res.json(seat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/seats/release  — Admin only
router.post('/release', protect, async (req, res) => {
  try {
    const { seatId } = req.body;
    const seat = await Seat.findOne({ seatId });
    if (!seat) return res.status(404).json({ error: 'Seat not found.' });

    seat.status = 'available';
    seat.currentStudentId = null;
    seat.reservedAt = null;
    await seat.save();

    req.app.get('io').emit('seatUpdate', seat);
    res.json(seat);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
