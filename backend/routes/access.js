const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const Admin = require('../models/Staff');

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { adminId, password } = req.body;

    if (!adminId || !password) {
      return res.status(400).json({ error: 'Admin ID and password are required.' });
    }

    const admin = await Admin.findOne({ adminId: adminId.trim() });
    if (!admin) {
      return res.status(401).json({ error: 'Invalid Admin ID or password.' });
    }

    const isMatch = await admin.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid Admin ID or password.' });
    }

    const token = jwt.sign(
      { id: admin._id, adminId: admin.adminId, name: admin.name, role: admin.role },
      process.env.JWT_SECRET,
      { expiresIn: '12h' }
    );

    res.json({
      token,
      admin: { id: admin._id, adminId: admin.adminId, name: admin.name, role: admin.role }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Server error during login.' });
  }
});

// POST /api/auth/seed-admin  — Run ONCE to create default admin
router.post('/seed-admin', async (req, res) => {
  try {
    const exists = await Admin.findOne({ adminId: 'admin' });
    if (exists) return res.json({ message: 'Admin already exists.' });

    const admin = new Admin({
      adminId: 'admin',
      password: 'admin123',
      name: 'Library Admin',
      role: 'superadmin'
    });
    await admin.save();
    res.json({ message: 'Default admin created. ID: admin / Password: admin123' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
