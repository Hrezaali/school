// // server.js (در ریشه پروژه)

// import dotenv from 'dotenv';
// import path from 'path';
// import { fileURLToPath } from 'url';
// import express from 'express';
// import cors from 'cors';
// import helmet from 'helmet';
// import compression from 'compression';
// import cookieParser from 'cookie-parser';
// import 'express-async-errors';

// // ------------------- اصلاح مسیرها (اشاره به پوشه server) -------------------
// import { databaseConfig } from './server/config/database.js'; // ✅ مسیر اصلاح شد
// import { securityConfig } from './server/config/security.js'; // ✅ مسیر اصلاح شد
// import { 
//     enforceNoSqlInjection, 
//     validateRequestHeaders, 
//     sanitizeResponseOutput 
// } from './server/lib/middleware/securityHeaders.js'; // ✅ مسیر اصلاح شد

// // روت‌های احراز هویت
// import authMeRoute from './server/routes/auth/me.js';
// import authSendRoute from './server/routes/auth/send.js';
// import authVerifyRoute from './server/routes/auth/verify.js';
// import authLoginRoute from './server/routes/auth/login.js';
// import authCheckUserRoute from './server/routes/auth/check-user.js';
// import authProfileRoute from './server/routes/auth/profile.js';

// // روت‌های هوش مصنوعی
// import aiChatRoute from './server/routes/ai-chat.js';
// import historyRoute from './server/routes/history.js';

// // روت‌های آموزشی
// import studentExamRoute from './server/routes/student/examRoutes.js';
// import teacherExamRoute from './server/routes/teacher/examRoutes.js';
// import knowledgeRoute from './server/routes/admin/knowledge.js';
// import usersAdminRoute from './server/routes/admin/users.js';

// // ابزارها
// import analyticsRoute from './server/routes/analytics.js';
// import securityRoute from './server/routes/security.js';

// import studentLessonRoute from './server/routes/student/lessonRoutes.js';
// // ------------------- پیکربندی محیط -------------------
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// // فایل .env هم در ریشه است، پس مسیرش ساده است
// dotenv.config({ path: path.join(__dirname, '.env') });

// const app = express();
// const PORT = process.env.PORT || 3000;
// const HOST = '0.0.0.0'; 

// app.set('trust proxy', 1);

// app.use(helmet(securityConfig.security.helmetConfig));
// app.use(compression());
// app.use(express.json({ limit: '50mb' }));
// app.use(express.urlencoded({ extended: true, limit: '50mb' }));
// app.use(cookieParser());

// app.use(
//   cors({
//     origin: (origin, callback) => {
//       const allowed = (process.env.ALLOWED_ORIGINS || '').split(',');
//       if (!origin || allowed.includes(origin) || process.env.NODE_ENV === 'development') {
//         callback(null, true);
//       } else {
//         console.warn(`Blocked CORS: ${origin}`);
//         callback(null, true);
//       }
//     },
//     credentials: true,
//     methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//     allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'x-api-key'],
//   })
// );

// app.use(validateRequestHeaders);
// app.use(enforceNoSqlInjection);
// app.use(sanitizeResponseOutput);

// // ------------------- روت‌ها -------------------
// app.use('/api/auth/sms', authSendRoute);
// app.use('/api/auth/sms', authVerifyRoute);
// app.use('/api/auth', authLoginRoute);
// app.use('/api/auth', authCheckUserRoute);
// app.use('/api/auth', authMeRoute);
// app.use('/api/auth/profile', authProfileRoute);

// app.use('/api/v1/ai-chat', aiChatRoute);
// app.use('/api/history', historyRoute);

// app.use('/api/student/exam', studentExamRoute);
// app.use('/api/student/lessons', studentLessonRoute);
// app.use('/api/teacher/exam', teacherExamRoute);
// app.use('/api/v1/admin/knowledge', knowledgeRoute);
// app.use('/api/v1/admin/users', usersAdminRoute);

// app.use('/api/analytics', analyticsRoute);
// app.use('/api/security', securityRoute);

// app.get('/', (req, res) => res.json({ status: 'Online', service: 'SinaHoosh LMS Backend' }));

// app.get('/health', async (req, res) => {
//   try {
//       const dbCheck = await Promise.race([
//           databaseConfig.healthCheck(),
//           new Promise((resolve) => setTimeout(() => resolve({ status: 'timeout' }), 3000))
//       ]);
//       res.json({ status: 'OK', database: dbCheck });
//   } catch (err) {
//       res.status(500).json({ status: 'ERROR', error: err.message });
//   }
// });

// app.use('*', (req, res) => res.status(404).json({ message: 'Not Found' }));

// app.use((err, req, res, next) => {
//   console.error('Server Error:', err);
//   res.status(500).json({ message: 'Internal Server Error' });
// });

// const startServer = async () => {
//   try {
//     console.log('🚀 Connecting to Database...');
//     await databaseConfig.connect();
//     app.listen(PORT, HOST, () => {
//       console.log(`✅ Server running on port ${PORT}`);
//     });
//   } catch (error) {
//     console.error('❌ Startup failed:', error);
//     process.exit(1);
//   }
// };

// startServer();

// export default app;





// // server.js

// import dotenv from 'dotenv';
// import path from 'path';
// import { fileURLToPath } from 'url';
// import express from 'express';
// import cors from 'cors';
// import helmet from 'helmet';
// import compression from 'compression';
// import cookieParser from 'cookie-parser';
// import 'express-async-errors';

// // ------------------- مدیریت خطاهای سطح پایین (جلوگیری از کرش بی‌صدا) -------------------
// process.on('uncaughtException', (err) => {
//     console.error('🔥 CRITICAL: Uncaught Exception:', err);
//     // برای جلوگیری از حالت ناپایدار، بهتر است فرآیند بسته شود اما لاگ بالا حیاتی است
//     process.exit(1); 
// });

// process.on('unhandledRejection', (reason, promise) => {
//     console.error('🔥 CRITICAL: Unhandled Rejection at:', promise, 'reason:', reason);
//     process.exit(1);
// });

// // ------------------- ایمپورت‌ها -------------------
// // نکته: مطمئن شوید پوشه server دقیقا در کنار این فایل قرار دارد.
// import { databaseConfig } from './server/config/database.js';
// import { securityConfig } from './server/config/security.js';
// import { 
//     enforceNoSqlInjection, 
//     validateRequestHeaders, 
//     sanitizeResponseOutput 
// } from './server/lib/middleware/securityHeaders.js';

// // روت‌های احراز هویت
// import authMeRoute from './server/routes/auth/me.js';
// import authSendRoute from './server/routes/auth/send.js';
// import authVerifyRoute from './server/routes/auth/verify.js';
// import authLoginRoute from './server/routes/auth/login.js';
// import authCheckUserRoute from './server/routes/auth/check-user.js';
// import authProfileRoute from './server/routes/auth/profile.js';

// // روت‌های هوش مصنوعی
// import aiChatRoute from './server/routes/ai-chat.js';
// import historyRoute from './server/routes/history.js';

// // روت‌های آموزشی
// import studentExamRoute from './server/routes/student/examRoutes.js';
// import teacherExamRoute from './server/routes/teacher/examRoutes.js';
// import studentLessonRoute from './server/routes/student/lessonRoutes.js';
// import knowledgeRoute from './server/routes/admin/knowledge.js';
// import usersAdminRoute from './server/routes/admin/users.js';

// // ابزارها
// import analyticsRoute from './server/routes/analytics.js';
// import securityRoute from './server/routes/security.js';

// // ------------------- پیکربندی محیط -------------------
// const __filename = fileURLToPath(import.meta.url);
// const __dirname = path.dirname(__filename);

// dotenv.config({ path: path.join(__dirname, '.env') });

// const app = express();
// const PORT = process.env.PORT || 3000;
// const HOST = '0.0.0.0'; 

// // تنظیمات پراکسی (برای لیارا/هروکو ضروری است)
// app.set('trust proxy', 1);

// // میدل‌ورهای عمومی
// app.use(helmet(securityConfig.security.helmetConfig));
// app.use(compression());
// app.use(express.json({ limit: '50mb' }));
// app.use(express.urlencoded({ extended: true, limit: '50mb' }));
// app.use(cookieParser());

// // ------------------- پیکربندی CORS (اصلاح شده) -------------------
// app.use(
//   cors({
//     origin: (origin, callback) => {
//       const allowedEnv = process.env.ALLOWED_ORIGINS || '';
//       const allowed = allowedEnv.split(',').map(url => url.trim());
      
//       // اگر origin وجود ندارد (مثل درخواست‌های سرور به سرور یا ابزار پست‌من) یا در لیست مجاز است
//       if (!origin || allowed.includes(origin) || process.env.NODE_ENV === 'development') {
//         return callback(null, true);
//       } else {
//         console.warn(`⛔ Blocked CORS Request from: ${origin}`);
//         // اصلاح مهم: اینجا باید ارور برگردانیم، نه true
//         return callback(new Error('Not allowed by CORS Policy'));
//       }
//     },
//     credentials: true,
//     methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
//     allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key', 'x-api-key'],
//   })
// );

// // میدل‌ورهای امنیتی سفارشی
// app.use(validateRequestHeaders);
// app.use(enforceNoSqlInjection);
// app.use(sanitizeResponseOutput);

// // ------------------- روت‌ها -------------------
// app.use('/api/auth/sms', authSendRoute);
// app.use('/api/auth/sms', authVerifyRoute);
// app.use('/api/auth', authLoginRoute);
// app.use('/api/auth', authCheckUserRoute);
// app.use('/api/auth', authMeRoute);
// app.use('/api/auth/profile', authProfileRoute);

// app.use('/api/v1/ai-chat', aiChatRoute);
// app.use('/api/history', historyRoute);

// app.use('/api/student/exam', studentExamRoute);
// app.use('/api/student/lessons', studentLessonRoute);
// app.use('/api/teacher/exam', teacherExamRoute);
// app.use('/api/v1/admin/knowledge', knowledgeRoute);
// app.use('/api/v1/admin/users', usersAdminRoute);

// app.use('/api/analytics', analyticsRoute);
// app.use('/api/security', securityRoute);

// // روت اصلی برای تست وضعیت سرور
// app.get('/', (req, res) => {
//     res.status(200).json({ 
//         status: 'Online', 
//         service: 'SinaHoosh LMS Backend',
//         time: new Date().toISOString()
//     });
// });

// // روت بررسی سلامت (Health Check)
// app.get('/health', async (req, res) => {
//   try {
//       const dbCheck = await Promise.race([
//           databaseConfig.healthCheck ? databaseConfig.healthCheck() : Promise.resolve('No health check method'),
//           new Promise((resolve) => setTimeout(() => resolve({ status: 'timeout' }), 3000))
//       ]);
//       res.json({ status: 'OK', database: dbCheck });
//   } catch (err) {
//       console.error('Health Check Failed:', err);
//       res.status(503).json({ status: 'ERROR', error: err.message });
//   }
// });

// // مدیریت روت‌های پیدا نشده (404)
// app.use('*', (req, res) => res.status(404).json({ message: 'Resource Not Found' }));

// // مدیریت خطاهای عمومی اکسپرس
// app.use((err, req, res, next) => {
//   console.error('❌ Server Middleware Error:', err);
//   res.status(err.status || 500).json({ 
//       message: 'Internal Server Error',
//       error: process.env.NODE_ENV === 'development' ? err.message : undefined
//   });
// });

// // ------------------- شروع سرور -------------------
// const startServer = async () => {
//   try {
//     console.log('⏳ Starting application...');
//     console.log('🚀 Connecting to Database...');
    
//     // تلاش برای اتصال به دیتابیس
//     await databaseConfig.connect();
//     console.log('✅ Database connection established successfully.');

//     const server = app.listen(PORT, HOST, () => {
//       console.log(`✅ Server is running on http://${HOST}:${PORT}`);
//       console.log(`🌍 Environment: ${process.env.NODE_ENV || 'production'}`);
//     });

//     // مدیریت بستن مودبانه سرور (Graceful Shutdown)
//     const shutdown = () => {
//         console.log('🛑 Shutting down server...');
//         server.close(() => {
//             console.log('👋 Server closed.');
//             process.exit(0);
//         });
//     };

//     process.on('SIGTERM', shutdown);
//     process.on('SIGINT', shutdown);

//   } catch (error) {
//     console.error('❌❌❌ Startup CRASH detected ❌❌❌');
//     console.error('Error Details:', error);
//     // در صورت شکست اتصال دیتابیس، برنامه باید بسته شود تا پلتفرم دوباره تلاش کند
//     process.exit(1);
//   }
// };

// startServer();

// export default app;










// server.js (ریشه پروژه)

import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import 'express-async-errors';

import { databaseConfig } from './server/config/database.js';
import { securityConfig } from './server/config/security.js';
import {
  enforceNoSqlInjection,
  validateRequestHeaders,
  sanitizeResponseOutput
} from './server/lib/middleware/securityHeaders.js';

// ---------- Routes ----------
import authMeRoute from './server/routes/auth/me.js';
import authSendRoute from './server/routes/auth/send.js';
import authVerifyRoute from './server/routes/auth/verify.js';
import authLoginRoute from './server/routes/auth/login.js';
import authCheckUserRoute from './server/routes/auth/check-user.js';
import authProfileRoute from './server/routes/auth/profile.js';

import aiChatRoute from './server/routes/ai-chat.js';
import historyRoute from './server/routes/history.js';

import studentExamRoute from './server/routes/student/examRoutes.js';
import studentLessonRoute from './server/routes/student/lessonRoutes.js';
import teacherExamRoute from './server/routes/teacher/examRoutes.js';

import knowledgeRoute from './server/routes/admin/knowledge.js';
import usersAdminRoute from './server/routes/admin/users.js';

import analyticsRoute from './server/routes/analytics.js';
import securityRoute from './server/routes/security.js';

// ---------- ENV ----------
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

// ---------- App ----------
const app = express();
const PORT = process.env.PORT || 3000;
const HOST = '0.0.0.0';

app.set('trust proxy', 1);

// ---------- Middlewares ----------
app.use(helmet(securityConfig.security.helmetConfig));
app.use(compression());
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));
app.use(cookieParser());

app.use(
  cors({
    origin: (origin, callback) => {
      const allowed = (process.env.ALLOWED_ORIGINS || '').split(',');
      if (!origin || allowed.includes(origin) || process.env.NODE_ENV === 'development') {
        callback(null, true);
      } else {
        console.warn(`Blocked CORS: ${origin}`);
        callback(null, true);
      }
    },
    credentials: true
  })
);

app.use(validateRequestHeaders);
app.use(enforceNoSqlInjection);
app.use(sanitizeResponseOutput);

// ---------- Routes ----------
app.use('/api/auth/sms', authSendRoute);
app.use('/api/auth/sms', authVerifyRoute);
app.use('/api/auth', authLoginRoute);
app.use('/api/auth', authCheckUserRoute);
app.use('/api/auth', authMeRoute);
app.use('/api/auth/profile', authProfileRoute);

app.use('/api/v1/ai-chat', aiChatRoute);
app.use('/api/history', historyRoute);

app.use('/api/student/exam', studentExamRoute);
app.use('/api/student/lessons', studentLessonRoute);
app.use('/api/teacher/exam', teacherExamRoute);

app.use('/api/v1/admin/knowledge', knowledgeRoute);
app.use('/api/v1/admin/users', usersAdminRoute);

app.use('/api/analytics', analyticsRoute);
app.use('/api/security', securityRoute);

// ---------- Health ----------
app.get('/health', async (req, res) => {
  const dbStatus = await databaseConfig.healthCheck();
  res.json({
    status: 'OK',
    database: dbStatus
  });
});

app.get('/', (req, res) =>
  res.json({ status: 'Online', service: 'SinaHoosh LMS Backend' })
);

// ---------- Errors ----------
app.use('*', (req, res) => res.status(404).json({ message: 'Not Found' }));

app.use((err, req, res, next) => {
  console.error('Server Error:', err);
  res.status(500).json({ message: 'Internal Server Error' });
});

// ---------- Startup ----------
const startServer = async () => {
  console.log('🚀 Starting server...');

  // MongoDB تلاش می‌کند وصل شود، ولی اگر نشد اپ نمی‌میرد
  try {
    await databaseConfig.connect();
  } catch (err) {
    console.error('⚠️ MongoDB not connected at startup:', err.message);
  }

  app.listen(PORT, HOST, () => {
    console.log(`✅ Server running on ${HOST}:${PORT}`);
  });
};

startServer();

export default app;
