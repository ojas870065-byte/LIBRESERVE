const express = require('express');
const router = express.Router();
const Room = require('../models/Room');
const Seat = require('../models/Seat');

// Seed test data
router.post('/seed', async (req, res) => {
  try {
    await Room.deleteMany({});
    await Seat.deleteMany({});
    
    const room = new Room({
      roomId: 1,
      name: "Main Library Floor",
      capacity: 100,
      matrixConfig: { rows: 8, columns: 12 }
    });
    await room.save();

    const seatsToInsert = [];
    for(let r=1; r<=8; r++) {
      for(let c=1; c<=12; c++) {
        // Leave gaps for aisles
        let isRendered = !(c === 6 || c === 7);
        // Add random charging points
        let hasCharging = (c === 5 || c === 8) && (r % 2 === 0); 
        
        // Randomly reserve some initially for demo
        let isReserved = Math.random() > 0.8 && isRendered;

        seatsToInsert.push({
          seatId: `1${r}${c}`,
          roomId: 1,
          row: r,
          col: c,
          status: isReserved ? 'RESERVED' : 'AVAILABLE',
          hasChargingPoint: hasCharging,
          isRendered: isRendered,
          currentStudentId: isReserved ? `25bec${Math.floor(Math.random()*100)}` : null
        });
      }
    }
    await Seat.insertMany(seatsToInsert);
    res.json({ message: "Seeded DB successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/rooms', async (req, res) => {
  try {
    const rooms = await Room.find();
    res.json(rooms);
  } catch(err) {
    res.status(500).json({error: err.message});
  }
});

router.get('/seats/:roomId', async (req, res) => {
  try {
    const seats = await Seat.find({ roomId: req.params.roomId });
    res.json(seats);
  } catch(err) {
    res.status(500).json({error: err.message});
  }
});

router.post('/reserve', async (req, res) => {
  try {
    const { seatId, studentId } = req.body;
    const seat = await Seat.findOne({ seatId });
    if (!seat) return res.status(404).json({error: 'Seat not found'});
    if (seat.status !== 'AVAILABLE') return res.status(400).json({error: 'Seat is not available'});

    seat.status = 'RESERVED';
    seat.currentStudentId = studentId;
    await seat.save();

    req.app.get('io').emit('seatUpdate', seat);
    res.json(seat);
  } catch(err) {
    res.status(500).json({error: err.message});
  }
});

router.post('/release', async (req, res) => {
  try {
    const { seatId } = req.body;
    const seat = await Seat.findOne({ seatId });
    if (!seat) return res.status(404).json({error: 'Seat not found'});

    seat.status = 'AVAILABLE';
    seat.currentStudentId = null;
    await seat.save();

    req.app.get('io').emit('seatUpdate', seat);
    res.json(seat);
  } catch(err) {
    res.status(500).json({error: err.message});
  }
});

module.exports = router;
