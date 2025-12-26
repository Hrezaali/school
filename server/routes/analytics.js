// server/routes/analytics.js

import express from 'express';
import Interaction from '../models/Interaction.js';
import { requireAuth } from '../lib/middleware/auth.js';
import { databaseConfig } from '../config/database.js';

const router = express.Router();

router.post('/interact', requireAuth, async (req, res) => {
  try {
    await databaseConfig.connect();
    
    // ✅ تغییر propertyId به examId یا questionId
    const { examId, questionId, action, metadata } = req.body;
    const userId = req.user.userId;

    if (action.startsWith('undo_')) {
        const originalAction = action.replace('undo_', '');
        await Interaction.findOneAndDelete({ userId, action: originalAction, examId: examId || null }).sort({ createdAt: -1 });
        return res.json({ success: true });
    }

    await Interaction.create({
      userId,
      examId: examId || null,
      questionId: questionId || null,
      action,
      metadata: metadata || {}
    });

    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ success: false });
  }
});

export default router;