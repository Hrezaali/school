// server/routes/security.js
import express from 'express';
import { SecurityLogger } from '../lib/utils/securityLogger.js';
import { apiKeyAuth } from '../lib/middleware/auth.js';

const router = express.Router();

// این روت با API Key محافظت می‌شود تا هر کسی نتواند لاگ فیک بفرستد
router.post('/log', apiKeyAuth, async (req, res) => {
  try {
    const { eventType, details } = req.body;
    const ip = req.headers['x-forwarded-for'] || req.ip;
    
    // ثبت در دیتابیس توسط تابع موجود در بک‌اند
    await SecurityLogger.logSecurityEvent(eventType || 'FRONTEND_EVENT', {
      ...details,
      ip,
      source: 'frontend'
    });

    res.json({ success: true });
  } catch (error) {
    console.error('Frontend Log Error:', error);
    res.status(500).json({ success: false });
  }
});

export default router;