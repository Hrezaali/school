// server\lib\utils\rateLimiter.js
import rateLimit from 'express-rate-limit';
import { SecurityLogger } from './securityLogger.js';

// Rate Limiter عمومی
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقیقه
  max: 100, // حداکثر درخواست‌ها
  message: {
    success: false,
    message: 'تعداد درخواست‌های شما بیش از حد مجاز است. لطفاً 15 دقیقه دیگر تلاش کنید.'
  },
  handler: (req, res) => {
    SecurityLogger.logSecurityEvent('RATE_LIMIT_EXCEEDED', {
      ip: req.ip,
      endpoint: req.originalUrl,
      count: 100
    });
    res.status(429).json({
      success: false,
      message: 'تعداد درخواست‌های شما بیش از حد مجاز است.'
    });
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Rate Limiter مخصوص OTP
export const otpLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 ساعت
  max: 3, // حداکثر درخواست‌های OTP
  keyGenerator: (req) => req.body.phone || req.ip, // استفاده از شماره تلفن یا آی‌پی
  message: {
    success: false,
    message: 'تعداد درخواست‌های کد تایید بیش از حد مجاز است. لطفاً 1 ساعت دیگر تلاش کنید.'
  },
  handler: (req, res) => {
    SecurityLogger.logSecurityEvent('OTP_RATE_LIMIT_EXCEEDED', {
      ip: req.ip,
      phone: req.body.phone,
      endpoint: req.originalUrl
    });
    res.status(429).json({
      success: false,
      message: 'تعداد درخواست‌های کد تایید بیش از حد مجاز است.'
    });
  }
});

// Rate Limiter برای ورود
export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 دقیقه
  max: 5, // حداکثر تلاش‌های ورود
  keyGenerator: (req) => req.body.username || req.ip, // استفاده از نام کاربری یا آی‌پی
  message: {
    success: false,
    message: 'تعداد تلاش‌های ورود بیش از حد مجاز است. لطفاً 15 دقیقه دیگر تلاش کنید.'
  },
  handler: (req, res) => {
    SecurityLogger.logSecurityEvent('LOGIN_RATE_LIMIT_EXCEEDED', {
      ip: req.ip,
      username: req.body.username,
      endpoint: req.originalUrl
    });
    res.status(429).json({
      success: false,
      message: 'تعداد تلاش‌های ورود بیش از حد مجاز است.'
    });
  }
});
