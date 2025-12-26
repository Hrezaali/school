// server/lib/middleware/auth.js

import jwt from 'jsonwebtoken';
import { SecurityLogger } from '../utils/securityLogger.js';

const TAG = '[MIDDLEWARE-AUTH]';

// بررسی حیاتی وجود سکرت کد
if (!process.env.JWT_SECRET) {
    console.error(`${TAG} 💥 CRITICAL ERROR: JWT_SECRET is missing!`);
    if (process.env.NODE_ENV === 'production') process.exit(1);
}

/**
 * 🔑 تابع تولید توکن JWT
 * نکته: agencyId کاملاً حذف شده است.
 */
export const generateAuthToken = (user) => {
    return jwt.sign({
        userId: user._id,
        phone: user.phone,
        role: user.role,
        // agencyId removed ✅
        phoneVerified: user.phoneVerified
    }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN || '7d',
        issuer: 'sinahoosh-backend',
        subject: user._id.toString()
    });
};

/**
 * ✅ Middleware احراز هویت با API Key
 */
export const apiKeyAuth = (req, res, next) => {
    const apiKey = req.headers['x-api-key'];
    const validApiKey = process.env.API_KEY;

    if (!validApiKey) {
        console.error(`${TAG} ⚠️ Server Misconfiguration: API_KEY is not set.`);
        return res.status(500).json({ success: false, message: 'Server config error' });
    }

    if (!apiKey || apiKey !== validApiKey) {
        console.warn(`${TAG} ⛔ Invalid API Key: ${req.ip}`);
        SecurityLogger.logSecurityEvent('INVALID_API_KEY', { ip: req.ip, endpoint: req.originalUrl });
        return res.status(401).json({ success: false, message: 'Unauthorized API Access' });
    }
    next();
};

/**
 * ✅ Middleware احراز هویت کاربر (JWT)
 */
export const requireAuth = async (req, res, next) => {
    try {
        let token;

        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
            token = req.headers.authorization.split(' ')[1];
        } else if (req.cookies && req.cookies.session_token) {
            token = req.cookies.session_token;
        }

        if (!token) {
            // console.warn(`${TAG} 🕵️ No token: ${req.originalUrl}`);
            return res.status(401).json({ success: false, message: 'لطفاً وارد حساب شوید.' });
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.user = decoded;
        next();

    } catch (error) {
        const isExpired = error.name === 'TokenExpiredError';
        console.warn(`${TAG} ❌ Token Error: ${isExpired ? 'Expired' : 'Invalid'} | IP: ${req.ip}`);
        
        if (isExpired) res.clearCookie('session_token');

        return res.status(403).json({
            success: false,
            message: isExpired ? 'نشست شما منقضی شده است.' : 'توکن معتبر نیست.'
        });
    }
};

/**
 * ✅ Middleware بررسی نقش
 */
export const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) return res.status(401).json({ success: false, message: 'Auth required' });

        if (!allowedRoles.includes(req.user.role)) {
            console.warn(`${TAG} ⛔ Role Block: User=${req.user.role} Needed=${allowedRoles}`);
            SecurityLogger.logSecurityEvent('UNAUTHORIZED_ROLE', { userId: req.user.userId, role: req.user.role });
            return res.status(403).json({ success: false, message: 'دسترسی مجاز نیست.' });
        }
        next();
    };
};

/**
 * ✅ Middleware بررسی مالکیت (Resource Ownership)
 */
export const requireOwnership = (resourceOwnerIdPath = 'user.userId') => {
    return (req, res, next) => {
        if (!req.user) return res.status(401).json({ success: false, message: 'Auth required' });
        
        if (req.user.role === 'admin' || req.user.role === 'superadmin') return next();

        const resourceOwnerId = getNestedValue(req, resourceOwnerIdPath);
        
        if (resourceOwnerId && resourceOwnerId.toString() !== req.user.userId) {
            console.warn(`${TAG} ⛔ Ownership Fail: User ${req.user.userId} tried accessing ${resourceOwnerId}`);
            return res.status(403).json({ success: false, message: 'شما مالک این منبع نیستید.' });
        }
        next();
    };
};

function getNestedValue(obj, path) {
    return path.split('.').reduce((current, key) => {
        return current && current[key] !== undefined ? current[key] : undefined;
    }, obj);
}