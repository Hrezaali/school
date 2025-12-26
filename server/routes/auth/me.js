// server/routes/auth/me.js
import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../../models/User.js';

const router = express.Router();

router.get('/me', async (req, res) => {
  try {
    // اولویت با کوکی است، سپس هدر Authorization
    const token = req.cookies?.session_token || req.headers['authorization']?.split('Bearer ')?.[1];
    
    if (!token) {
      return res.status(401).json({ success: false, message: 'No session' });
    }

    let payload;
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET);
    } catch (err) {
      return res.status(401).json({ success: false, message: 'Invalid session' });
    }

    if (!payload.userId) {
        return res.status(401).json({ success: false, message: 'Invalid token payload' });
    }

    // استفاده از lean برای سرعت بیشتر
    const user = await User.findById(payload.userId).select('-password -__v').lean();
    
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // نرمال‌سازی پاسخ (تبدیل _id به id)
    const { _id, ...rest } = user;
    const normalizedUser = { id: _id, ...rest };

    return res.json({ success: true, user: normalizedUser });

  } catch (err) {
    return res.status(500).json({ success: false, message: 'internal_error' });
  }
});

export default router;