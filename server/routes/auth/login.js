// server/routes/auth/login.js

import express from 'express';
import User from '../../models/User.js';
import { generateAuthToken } from '../../lib/middleware/auth.js';
import SecurityLogger from '../../lib/utils/securityLogger.js';
import { loginLimiter } from '../../lib/utils/rateLimiter.js';
import { databaseConfig } from '../../config/database.js';

const router = express.Router();
const TAG = '[AUTH-LOGIN]';

router.post('/login', loginLimiter, async (req, res) => {
    const startTime = Date.now();
    const clientIP = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
    const { username, password } = req.body;

    console.log(`\n${TAG} 🔑 Login Request | User: ${username} | IP: ${clientIP}`);

    if (!username || !password) {
        console.warn(`${TAG} ⚠️ Missing credentials.`);
        return res.status(400).json({ success: false, message: 'نام کاربری و رمز عبور الزامی است.' });
    }
    
    try {
        await databaseConfig.connect();

        const user = await User.findOne({ 
            $or: [
                { username: username.toLowerCase() }, 
                { phone: username } 
            ] 
        });

        if (!user) {
            console.warn(`${TAG} ❌ User not found: ${username}`);
            await SecurityLogger.logLoginFailure(username, clientIP, 'user_not_found');
            return res.status(401).json({ success: false, message: 'یوزرنیم یا پسورد اشتباه است.' });
        }
        
        if (!user.isActive) {
            console.warn(`${TAG} ⛔ Account disabled: ${user._id}`);
            await SecurityLogger.logLoginFailure(username, clientIP, 'account_disabled');
            return res.status(403).json({ success: false, message: 'حساب کاربری شما غیرفعال شده است.' });
        }

        const isMatch = user.comparePassword(password);
        if (!isMatch) {
            console.warn(`${TAG} ❌ Invalid password for user: ${user._id}`);
            await SecurityLogger.logLoginFailure(username, clientIP, 'invalid_password');
            return res.status(401).json({ success: false, message: 'یوزرنیم یا پسورد اشتباه است.' });
        }
        
        console.log(`${TAG} ✅ Credentials valid. Role: ${user.role}`);

        user.lastLogin = new Date();
        user.lastLoginIp = clientIP;
        user.failedLoginAttempts = 0;
        await user.save();

        const token = generateAuthToken(user);
        const isProduction = process.env.NODE_ENV === 'production';
        
        const cookieOptions = {
            httpOnly: true,           
            secure: isProduction,     
            sameSite: isProduction ? 'none' : 'lax', 
            path: '/',
            maxAge: 7 * 24 * 60 * 60 * 1000 
        };

        console.log(`${TAG} 🍪 Cookie Set. Secure: ${isProduction}`);
        res.cookie('session_token', token, cookieOptions);
        
        await SecurityLogger.logSecurityEvent('LOGIN_SUCCESS', { 
            username: user.username, 
            ip: clientIP, 
            userId: user._id,
            method: 'password'
        });

        const duration = Date.now() - startTime;
        console.log(`${TAG} 🎉 Login successful in ${duration}ms`);

        // ✅ پاسخ تمیز شده (بدون agencyId)
        return res.json({
            success: true,
            message: 'ورود موفقیت‌آمیز بود.',
            user: {
                id: user._id,
                phone: user.phone,
                username: user.username,
                role: user.role,
                name: user.name,
                // agencyId removed 🗑️
                access: user.access,
                studentProfile: user.studentProfile, // اضافه شده برای راحتی فرانت
                teacherProfile: user.teacherProfile  // اضافه شده برای راحتی فرانت
            },
        });

    } catch (err) {
        console.error(`${TAG} 🔥 System Error:`, err);
        await SecurityLogger.logSecurityEvent('SERVER_ERROR_LOGIN', { ip: clientIP, username, error: err.message });
        return res.status(500).json({ success: false, message: 'خطای سیستمی در ورود.' });
    }
});

export default router;