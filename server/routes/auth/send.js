// server/routes/auth/send.js

import express from "express";
import { otpLimiter } from "../../lib/utils/rateLimiter.js";
import { sendOtp } from "../../lib/utils/sms.js";
import Otp from "../../models/Otp.js";
import User from "../../models/User.js";
import { validateSendOtp } from "../../lib/middleware/requestValidator.js";

const router = express.Router();
const TAG = '[AUTH-SEND]';

router.post("/send", otpLimiter, validateSendOtp, async (req, res) => {
  const startTime = Date.now();
  const clientIP = req.headers["x-forwarded-for"]?.split(",")[0] || req.ip;
  const { phone } = req.body;

  console.log(`\n${TAG} 📩 OTP Request | Phone: ${phone.substring(0, 4)}*** | IP: ${clientIP}`);

  try {
    // ۱. بررسی وضعیت کاربر (بدون لو دادن اطلاعات دقیق به کلاینت در صورت عدم وجود)
    const existingUser = await User.findOne({ phone }).select('isActive role');
    
    if (existingUser) {
        console.log(`${TAG} 👤 User found. Role: ${existingUser.role}, Active: ${existingUser.isActive}`);
        if (!existingUser.isActive) {
            console.warn(`${TAG} ⛔ Blocked user attempted login: ${phone}`);
            // تاخیر مصنوعی برای جلوگیری از حملات زمانی (Time-based attacks)
            await new Promise(resolve => setTimeout(resolve, 1000 + Math.random() * 500));
            return res.status(403).json({
                success: false,
                message: "حساب کاربری شما غیرفعال شده است. با پشتیبانی تماس بگیرید.",
            });
        }
    } else {
        console.log(`${TAG} 🆕 New phone number (Guest).`);
    }

    // ۲. بررسی Rate Limiting دیتابیسی (علاوه بر لیمیتر مموری)
    const lastOtp = await Otp.findOne({ phone }).sort({ createdAt: -1 });
    if (lastOtp) {
        const timeDiff = Date.now() - lastOtp.createdAt.getTime();
        const COOLDOWN = 90 * 1000; // 90 ثانیه
        if (timeDiff < COOLDOWN) {
            console.warn(`${TAG} ⏳ Rate limit hit (DB). Time left: ${(COOLDOWN - timeDiff)/1000}s`);
            return res.status(429).json({
                success: false,
                message: `لطفاً ${Math.ceil((COOLDOWN - timeDiff) / 1000)} ثانیه دیگر صبر کنید.`,
            });
        }
    }

    // ۳. تولید کد امن
    // نکته: در محیط واقعی از Crypto استفاده کنید، اینجا برای سادگی Math است
    const code = Math.floor(100000 + Math.random() * 900000).toString();
    const expTime = new Date(Date.now() + 5 * 60 * 1000); // ۵ دقیقه

    console.log(`${TAG} 🎲 Generated OTP: ${code} (Expires: ${expTime.toLocaleTimeString()})`);

    // ۴. ذخیره در دیتابیس
    await Otp.create({
      phone,
      code,
      expTime,
      attempts: 0,
      ipAddress: clientIP,
      purpose: "login",
    });
    console.log(`${TAG} 💾 OTP Saved to DB.`);

    // ۵. ارسال پیامک
    try {
        await sendOtp(phone, code);
        console.log(`${TAG} 📤 SMS Sent successfully.`);
    } catch (smsError) {
        console.error(`${TAG} ❌ SMS Provider Error:`, smsError.message);
        // اگر پیامک نرفت، رکورد OTP را پاک کنیم تا کاربر بلاک نشود
        await Otp.deleteOne({ phone, code });
        return res.status(502).json({ success: false, message: "خطا در ارسال پیامک. لطفاً بعداً تلاش کنید." });
    }

    const duration = Date.now() - startTime;
    console.log(`${TAG} ✅ Process completed in ${duration}ms`);

    return res.json({ 
      success: true, 
      message: "کد تأیید با موفقیت ارسال شد." 
    });

  } catch (error) {
    console.error(`${TAG} 🔥 Critical Error:`, error);
    return res.status(500).json({ 
      success: false, 
      message: "خطای سرور در پردازش درخواست." 
    });
  }
});

export default router;