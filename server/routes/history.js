// server/routes/history.js

import express from 'express';
import mongoose from 'mongoose';
import ChatSession from '../models/ChatSession.js';
import { requireAuth } from '../lib/middleware/auth.js';
import { databaseConfig } from '../config/database.js'; // ➕ اضافه شد

const router = express.Router();

// دریافت لیست مکالمات (برای سایدبار)
router.get('/', requireAuth, async (req, res) => {
  try {
    await databaseConfig.connect(); // ➕ اطمینان از اتصال دیتابیس

    const userId = req.user.userId;
    console.log(`📜 Fetching history for user: ${userId}`);

    const sessions = await ChatSession.find({ userId })
      .select('_id title lastActive') 
      .sort({ lastActive: -1 }) 
      .limit(50); 
    
    res.json({ success: true, sessions });
  } catch (error) {
    console.error('❌ Error fetching history:', error);
    res.status(500).json({ success: false, message: 'خطا در دریافت تاریخچه مکالمات' });
  }
});

// دریافت پیام‌های یک مکالمه خاص
router.get('/:sessionId', requireAuth, async (req, res) => {
  try {
    await databaseConfig.connect(); // ➕ اطمینان از اتصال دیتابیس

    const { sessionId } = req.params;
    const userId = req.user.userId;

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ success: false, message: 'شناسه نامعتبر است' });
    }

    const session = await ChatSession.findOne({ 
        _id: sessionId, 
        userId: userId 
    }).lean();
    
    if (!session) {
        return res.status(404).json({ success: false, message: 'گفتگو یافت نشد' });
    }

    res.json({ success: true, messages: session.messages });
  } catch (error) {
    console.error('❌ Error fetching session:', error);
    res.status(500).json({ success: false, message: 'خطا در بازیابی گفتگو' });
  }
});

// حذف مکالمه
router.delete('/:sessionId', requireAuth, async (req, res) => {
  try {
    await databaseConfig.connect(); // ➕ اطمینان از اتصال دیتابیس

    const { sessionId } = req.params;
    const userId = req.user.userId;

    if (!mongoose.Types.ObjectId.isValid(sessionId)) {
        return res.status(400).json({ success: false, message: 'شناسه نامعتبر است' });
    }

    const result = await ChatSession.findOneAndDelete({ 
        _id: sessionId, 
        userId: userId 
    });

    if (!result) {
        return res.status(404).json({ success: false, message: 'گفتگو یافت نشد' });
    }

    res.json({ success: true, message: 'گفتگو حذف شد' });
  } catch (error) {
    console.error('❌ Error deleting session:', error);
    res.status(500).json({ success: false, message: 'خطا در حذف گفتگو' });
  }
});

export default router;