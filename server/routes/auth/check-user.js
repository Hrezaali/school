// server/routes/auth/check-user.js

import express from 'express';
import User from '../../models/User.js';
import { validatePhoneNumber } from '../../lib/middleware/requestValidator.js';
import { databaseConfig } from '../../config/database.js';

const router = express.Router();

/**
 * @route   POST /api/auth/check-user
 * @desc    بررسی سریع وجود کاربر با شماره موبایل
 * @returns { userExists: boolean, hasUsername: boolean }
 */
router.post('/check-user', validatePhoneNumber, async (req, res) => {
    try {
        await databaseConfig.connect();
        const { phone } = req.body;
        
        const user = await User.findOne({ phone }).select('username isActive').lean();

        if (user && user.isActive) {
            // کاربر وجود دارد و فعال است
            return res.json({ 
                success: true, 
                userExists: true,
                hasUsername: !!user.username // آیا یوزرنیم هم دارد؟
            });
        }
        
        // کاربر وجود ندارد یا غیرفعال است
        return res.json({ 
            success: true, 
            userExists: false, 
            hasUsername: false 
        });

    } catch (error) {
        console.error('❌ User Check Error:', error);
        return res.status(500).json({ success: false, message: 'خطای سرور در بررسی کاربر.' });
    }
});

export default router;