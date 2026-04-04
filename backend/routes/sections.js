const express = require('express');
const router = express.Router();
const Room = require('../models/Section');
const Seat = require('../models/Unit');
const protect = require('../middleware/authMiddleware');

const makeSeatId = (roomNo, row, col) => `${roomNo}${row}${col}`;

// GET /api/rooms  — Public: anyone can view rooms
router.get('/', async (req, res) => {
  try {
    const rooms = await Room.find().sort({ roomNo: 1 });
    const roomsWithStats = await Promise.all(
      rooms.map(async (room) => {
        const total     = await Seat.countDocuments({ roomNo: room.roomNo });
        const available = await Seat.countDocuments({ roomNo: room.roomNo, status: 'available' });
        const reserved  = await Seat.countDocuments({ roomNo: room.roomNo, status: 'reserved' });
        return { ...room.toObject(), stats: { total, available, reserved } };
      })
    );
    res.json(roomsWithStats);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/rooms  — Admin only
router.post('/', protect, async (req, res) => {
  try {
    const { roomNo, name, description, matrixConfig } = req.body;
    const existing = await Room.findOne({ roomNo });
    if (existing) return res.status(400).json({ error: `Room ${roomNo} already exists.` });

    const room = new Room({ roomNo, name, description, matrixConfig });
    await room.save();

    const { rows, columns, chargingAfterColumns = [] } = matrixConfig;
    const seats = [];
    for (let r = 1; r <= rows; r++) {
      for (let c = 1; c <= columns; c++) {
        seats.push({
          seatId: makeSeatId(roomNo, r, c),
          roomNo, row: r, col: c,
          hasChargingPoint: chargingAfterColumns.includes(c),
          status: 'available'
        });
      }
    }
    await Seat.insertMany(seats);

    req.app.get('io').emit('roomListUpdate');
    res.status(201).json({ room, seatsCreated: seats.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT /api/rooms/:roomNo/lock  — Admin only
router.put('/:roomNo/lock', protect, async (req, res) => {
  try {
    const { isLocked } = req.body;
    const room = await Room.findOneAndUpdate({ roomNo: req.params.roomNo }, { isLocked }, { new: true });
    if (!room) return res.status(404).json({ error: 'Room not found.' });
    req.app.get('io').emit('roomUpdate', { roomNo: room.roomNo, isLocked: room.isLocked });
    res.json(room);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/rooms/:roomNo  — Admin only
router.delete('/:roomNo', protect, async (req, res) => {
  try {
    await Seat.deleteMany({ roomNo: req.params.roomNo });
    await Room.findOneAndDelete({ roomNo: req.params.roomNo });
    req.app.get('io').emit('roomListUpdate');
    res.json({ message: 'Room deleted.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/rooms/seed  — Admin only
router.post('/seed', protect, async (req, res) => {
  try {
    await Room.deleteMany({});
    await Seat.deleteMany({});

    const defaultRooms = [
      {
        roomNo: 1, name: 'Main Hall',
        description: 'Ground floor · General reading area',
        matrixConfig: { rows: 6, columns: 8, chargingAfterColumns: [2, 5] }
      },
      {
        roomNo: 2, name: 'Reference Room',
        description: 'First floor · Quiet zone',
        matrixConfig: { rows: 5, columns: 6, chargingAfterColumns: [3] }
      },
      {
        roomNo: 3, name: 'Digital Lab',
        description: 'Second floor · Computers & resources',
        matrixConfig: { rows: 4, columns: 6, chargingAfterColumns: [2, 4] }
      }
    ];

    for (const rd of defaultRooms) {
      const room = new Room(rd);
      await room.save();
      const { rows, columns, chargingAfterColumns = [] } = rd.matrixConfig;
      const seats = [];
      for (let r = 1; r <= rows; r++) {
        for (let c = 1; c <= columns; c++) {
          seats.push({
            seatId: makeSeatId(rd.roomNo, r, c),
            roomNo: rd.roomNo, row: r, col: c,
            hasChargingPoint: chargingAfterColumns.includes(c),
            status: 'available'
          });
        }
      }
      await Seat.insertMany(seats);
    }

    res.json({ message: 'Seeded 3 default rooms successfully.' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
