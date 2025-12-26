// // server/routes/auth/verify.js

// import express from 'express';
// import Otp from '../../models/Otp.js';
// import User from '../../models/User.js';
// import { generateAuthToken } from '../../lib/middleware/auth.js';
// import SecurityLogger from '../../lib/utils/securityLogger.js';
// import { databaseConfig } from '../../config/database.js';

// const router = express.Router();
// const TAG = '[AUTH-VERIFY]';

// router.post('/verify', async (req, res) => {
//   const clientIP = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
//   const startTime = Date.now();
  
//   console.log(`\n${TAG} 🔐 Verify Request | IP: ${clientIP}`);

//   try {
//     const { phone, code, username, password } = req.body; 

//     if (!phone || !code) {
//       console.warn(`${TAG} ⚠️ Missing input.`);
//       return res.status(400).json({ success: false, message: 'شماره موبایل و کد تایید الزامی هستند.' });
//     }

//     await databaseConfig.connect();

//     const otpRecord = await Otp.findOne({ phone }).sort({ createdAt: -1 });
    
//     if (!otpRecord) {
//       console.warn(`${TAG} ❌ No OTP found/expired for: ${phone}`);
//       await SecurityLogger.logLoginFailure(phone, clientIP, 'otp_not_found');
//       return res.status(400).json({ success: false, message: 'کد منقضی شده یا وجود ندارد.' });
//     }

//     if (otpRecord.code !== code) {
//       console.warn(`${TAG} ❌ Invalid Code.`);
//       try {
//           otpRecord.attempts = (otpRecord.attempts || 0) + 1;
//           await otpRecord.save();
//       } catch(e) {}
//       await SecurityLogger.logLoginFailure(phone, clientIP, 'invalid_code');
//       return res.status(400).json({ success: false, message: 'کد وارد شده اشتباه است.' });
//     }

//     if (new Date() > otpRecord.expTime) {
//         console.warn(`${TAG} ⌛ OTP Expired.`);
//         return res.status(400).json({ success: false, message: 'کد تایید منقضی شده است.' });
//     }

//     // مدیریت کاربر
//     let user = await User.findOne({ phone });
//     const isEnvSuperAdmin = process.env.SUPER_ADMIN_PHONE && phone === process.env.SUPER_ADMIN_PHONE;

//     if (!user) {
//       console.log(`${TAG} ✨ Registering NEW user: ${phone}`);
      
//       if (username) {
//           const duplicateUser = await User.findOne({ username });
//           if (duplicateUser) {
//               console.warn(`${TAG} ⛔ Username '${username}' taken.`);
//               return res.status(400).json({ success: false, message: 'نام کاربری قبلاً انتخاب شده است.' });
//           }
//       }

//       user = await User.create({
//         phone,
//         username: username || null,
//         password: password || null, 
//         phoneVerified: true,
//         isActive: true,
//         role: isEnvSuperAdmin ? 'superadmin' : 'user',
//         access: isEnvSuperAdmin ? { canManageKnowledgeBase: true } : {},
//         lastLogin: new Date(),
//         lastLoginIp: clientIP
//       });

//       await SecurityLogger.logSecurityEvent('USER_REGISTERED', { phone, ip: clientIP, userId: user._id });

//     } else {
//       console.log(`${TAG} 👤 Existing User Login: ${user._id}`);
      
//       if (!user.isActive) {
//         console.warn(`${TAG} ⛔ Banned user login attempt.`);
//         return res.status(403).json({ success: false, message: 'حساب کاربری شما مسدود شده است.' });
//       }

//       if (!user.username && username && password) {
//           const duplicateUser = await User.findOne({ username });
//           if (!duplicateUser) {
//               user.username = username;
//               user.password = password;
//               console.log(`${TAG} 🛠️ User profile updated.`);
//           }
//       }

//       if (isEnvSuperAdmin && user.role !== 'superadmin') {
//           user.role = 'superadmin';
//           console.log(`${TAG} 👑 User promoted to SuperAdmin.`);
//       }

//       user.phoneVerified = true;
//       user.lastLogin = new Date();
//       user.lastLoginIp = clientIP;
//       await user.save();
//     }

//     const token = generateAuthToken(user);
//     const isProduction = process.env.NODE_ENV === 'production';

//     res.cookie('session_token', token, {
//       httpOnly: true,       
//       secure: isProduction, 
//       sameSite: isProduction ? 'none' : 'lax', 
//       path: '/',            
//       maxAge: 7 * 24 * 60 * 60 * 1000, 
//     });

//     console.log(`${TAG} 🍪 Cookie Set.`);

//     await Otp.deleteOne({ _id: otpRecord._id });
//     await SecurityLogger.logOtpVerified(phone, clientIP, user._id);

//     const duration = Date.now() - startTime;
//     console.log(`${TAG} 🎉 Verify complete in ${duration}ms`);

//     // ✅ پاسخ تمیز شده (بدون agencyId)
//     return res.json({
//       success: true,
//       message: 'ورود موفق',
//       user: {
//         id: user._id,
//         phone: user.phone,
//         username: user.username,
//         role: user.role,
//         name: user.name,
//         // agencyId removed 🗑️
//         access: user.access,
//         studentProfile: user.studentProfile
//       },
//     });

//   } catch (err) {
//     console.error(`${TAG} 🔥 System Error:`, err);
//     await SecurityLogger.logSecurityEvent('SERVER_ERROR_OTP_VERIFY', { ip: clientIP, error: err.message });
//     return res.status(500).json({ success: false, message: 'خطای سیستمی در ورود.' });
//   }
// });

// export default router;








// server/routes/auth/verify.js

import express from 'express';
import Otp from '../../models/Otp.js';
import User from '../../models/User.js';
import { generateAuthToken } from '../../lib/middleware/auth.js';
import SecurityLogger from '../../lib/utils/securityLogger.js';
import { databaseConfig } from '../../config/database.js';

const router = express.Router();
const TAG = '[AUTH-VERIFY]';

router.post('/verify', async (req, res) => {
  const clientIP = req.headers['x-forwarded-for']?.split(',')[0] || req.ip;
  const startTime = Date.now();
  
  console.log(`\n${TAG} 🔐 Verify Request | IP: ${clientIP}`);

  try {
    const { phone, code, username, password } = req.body; 

    if (!phone || !code) {
      console.warn(`${TAG} ⚠️ Missing input.`);
      return res.status(400).json({ success: false, message: 'شماره موبایل و کد تایید الزامی هستند.' });
    }

    await databaseConfig.connect();

    const otpRecord = await Otp.findOne({ phone }).sort({ createdAt: -1 });
    
    if (!otpRecord) {
      console.warn(`${TAG} ❌ No OTP found/expired for: ${phone}`);
      await SecurityLogger.logLoginFailure(phone, clientIP, 'otp_not_found');
      return res.status(400).json({ success: false, message: 'کد منقضی شده یا وجود ندارد.' });
    }

    if (otpRecord.code !== code) {
      console.warn(`${TAG} ❌ Invalid Code.`);
      try {
          otpRecord.attempts = (otpRecord.attempts || 0) + 1;
          await otpRecord.save();
      } catch(e) {}
      await SecurityLogger.logLoginFailure(phone, clientIP, 'invalid_code');
      return res.status(400).json({ success: false, message: 'کد وارد شده اشتباه است.' });
    }

    if (new Date() > otpRecord.expTime) {
        console.warn(`${TAG} ⌛ OTP Expired.`);
        return res.status(400).json({ success: false, message: 'کد تایید منقضی شده است.' });
    }

    // مدیریت کاربر
    let user = await User.findOne({ phone });
    const isEnvSuperAdmin = process.env.SUPER_ADMIN_PHONE && phone === process.env.SUPER_ADMIN_PHONE;

    if (!user) {
      console.log(`${TAG} ✨ Registering NEW user: ${phone}`);
      
      if (username) {
          const duplicateUser = await User.findOne({ username });
          if (duplicateUser) {
              console.warn(`${TAG} ⛔ Username '${username}' taken.`);
              return res.status(400).json({ success: false, message: 'نام کاربری قبلاً انتخاب شده است.' });
          }
      }

      user = await User.create({
        phone,
        username: username || null,
        password: password || null, 
        phoneVerified: true,
        isActive: true,
        // ✅✅✅ اصلاح حیاتی: نقش پیش‌فرض باید student باشد
        role: isEnvSuperAdmin ? 'superadmin' : 'student',
        access: isEnvSuperAdmin ? { canManageKnowledgeBase: true } : {},
        // مقداردهی اولیه پروفایل دانش‌آموز برای جلوگیری از خطای بعدی
        studentProfile: { grade: null, field: 'general' },
        lastLogin: new Date(),
        lastLoginIp: clientIP
      });

      await SecurityLogger.logSecurityEvent('USER_REGISTERED', { phone, ip: clientIP, userId: user._id });

    } else {
      console.log(`${TAG} 👤 Existing User Login: ${user._id}`);
      
      if (!user.isActive) {
        console.warn(`${TAG} ⛔ Banned user login attempt.`);
        return res.status(403).json({ success: false, message: 'حساب کاربری شما مسدود شده است.' });
      }

      if (!user.username && username && password) {
          const duplicateUser = await User.findOne({ username });
          if (!duplicateUser) {
              user.username = username;
              user.password = password;
              console.log(`${TAG} 🛠️ User profile updated.`);
          }
      }

      if (isEnvSuperAdmin && user.role !== 'superadmin') {
          user.role = 'superadmin';
          console.log(`${TAG} 👑 User promoted to SuperAdmin.`);
      }

      user.phoneVerified = true;
      user.lastLogin = new Date();
      user.lastLoginIp = clientIP;
      await user.save();
    }

    const token = generateAuthToken(user);
    const isProduction = process.env.NODE_ENV === 'production';

    res.cookie('session_token', token, {
      httpOnly: true,       
      secure: isProduction, 
      sameSite: isProduction ? 'none' : 'lax', 
      path: '/',            
      maxAge: 7 * 24 * 60 * 60 * 1000, 
    });

    console.log(`${TAG} 🍪 Cookie Set.`);

    await Otp.deleteOne({ _id: otpRecord._id });
    await SecurityLogger.logOtpVerified(phone, clientIP, user._id);

    const duration = Date.now() - startTime;
    console.log(`${TAG} 🎉 Verify complete in ${duration}ms`);

    return res.json({
      success: true,
      message: 'ورود موفق',
      user: {
        id: user._id,
        phone: user.phone,
        username: user.username,
        role: user.role,
        name: user.name,
        access: user.access,
        studentProfile: user.studentProfile
      },
    });

  } catch (err) {
    console.error(`${TAG} 🔥 System Error:`, err);
    // برای لاگر هم باید eventType معتبر بفرستیم
    await SecurityLogger.logSecurityEvent('SERVER_ERROR', { ip: clientIP, error: err.message, context: 'OTP_VERIFY' });
    return res.status(500).json({ success: false, message: 'خطای سیستمی در ورود.' });
  }
});

export default router;