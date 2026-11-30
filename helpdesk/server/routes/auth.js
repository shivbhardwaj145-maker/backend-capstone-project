const router = require('express').Router();
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const sign = (u) => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES || '7d' });
const out = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

// Public sign-up creates customers only; agents are created by an admin
router.post('/register', async (req, res, next) => {
  try {
    const { name, email, password } = req.body;
    if (await User.findOne({ email: (email || '').toLowerCase() })) return res.status(409).json({ message: 'Email already registered' });
    const user = await User.create({ name, email, password, role: 'customer' });
    res.status(201).json({ token: sign(user), user: out(user) });
  } catch (e) { next(e); }
});

router.post('/login', async (req, res, next) => {
  try {
    const user = await User.findOne({ email: (req.body.email || '').toLowerCase() }).select('+password');
    if (!user || !(await user.matchPassword(req.body.password || ''))) return res.status(401).json({ message: 'Invalid email or password' });
    res.json({ token: sign(user), user: out(user) });
  } catch (e) { next(e); }
});

router.get('/me', protect, (req, res) => res.json({ user: out(req.user) }));
module.exports = router;
