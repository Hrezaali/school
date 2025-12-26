// server\lib/middleware/requestValidator.js
import { SecurityLogger } from '../utils/securityLogger.js';

/**
 * ✅ اعتبارسنجی شماره تلفن ایرانی
 */
export const validatePhoneNumber = (req, res, next) => {
  const { phone } = req.body;

  if (!phone) {
    return res.status(400).json({
      success: false,
      message: "شماره موبایل الزامی است.",
    });
  }

  if (!/^09\d{9}$/.test(phone)) {
    SecurityLogger.logSecurityEvent("INVALID_PHONE_FORMAT", {
      ip: req.ip,
      phone,
      endpoint: req.originalUrl,
    });

    return res.status(400).json({
      success: false,
      message: "فرمت شماره موبایل معتبر نیست. مثال: 09123456789",
    });
  }

  next();
};

/**
 * ✅ اعتبارسنجی کد OTP
 */
export const validateOtpCode = (req, res, next) => {
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({
      success: false,
      message: "کد تأیید الزامی است.",
    });
  }

  if (!/^\d{6}$/.test(code)) {
    SecurityLogger.logSecurityEvent("INVALID_OTP_FORMAT", {
      ip: req.ip,
      codeLength: code?.length,
      endpoint: req.originalUrl,
    });

    return res.status(400).json({
      success: false,
      message: "کد تأیید باید ۶ رقم باشد.",
    });
  }

  next();
};

/**
 * ✅ ترکیب اعتبارسنجی برای endpoint ارسال OTP
 */
export const validateSendOtp = (req, res, next) => {
  const { phone } = req.body;

  if (!phone) {
    return res.status(400).json({
      success: false,
      message: "شماره موبایل الزامی است.",
    });
  }

  return validatePhoneNumber(req, res, next);
};

/**
 * ✅ ترکیب اعتبارسنجی برای endpoint تأیید OTP
 */
export const validateVerifyOtp = (req, res, next) => {
  const { phone, code } = req.body;

  if (!phone || !code) {
    return res.status(400).json({
      success: false,
      message: "شماره موبایل و کد تأیید الزامی هستند.",
    });
  }

  validatePhoneNumber(req, res, (err) => {
    if (err) return next(err);
    return validateOtpCode(req, res, next);
  });
};
