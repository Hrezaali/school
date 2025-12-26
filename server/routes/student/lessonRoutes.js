// server/routes/student/lessonRoutes.js

import express from 'express';
import KnowledgeDoc from '../../models/KnowledgeDoc.js';
import User from '../../models/User.js'; // ✅ مدل یوزر برای خواندن پروفایل الزامی است
import { requireAuth } from '../../lib/middleware/auth.js';
import { databaseConfig } from '../../config/database.js';
import Interaction from '../../models/Interaction.js';

const router = express.Router();
const TAG = '[STUDENT-LESSONS]';

router.use(requireAuth);

/**
 * @route GET /api/student/lessons
 * @desc دریافت لیست منابع درسی (جزوات) متناسب با پایه تحصیلی دانش‌آموز
 */
router.get('/', async (req, res) => {
    const startTime = Date.now();
    const clientIP = req.ip;
    
    // دریافت شناسه کاربر از توکن (که توسط میدل‌ور Auth ست شده)
    const userId = req.user.userId;

    console.log(`\n${TAG} 📥 Request from User: ${userId} | IP: ${clientIP}`);

    try {
        await databaseConfig.connect();
        
        // ۱. دریافت اطلاعات واقعی و به‌روز دانش‌آموز از دیتابیس
        // فقط فیلدهای مورد نیاز را select می‌کنیم تا سرعت بالا باشد
        const student = await User.findById(userId).select('studentProfile role isActive').lean();

        // بررسی‌های امنیتی و منطقی
        if (!student) {
            console.warn(`${TAG} ❌ User not found in DB: ${userId}`);
            return res.status(404).json({ success: false, message: "کاربر یافت نشد." });
        }

        if (!student.isActive) {
            console.warn(`${TAG} ⛔ Banned user tried to access lessons.`);
            return res.status(403).json({ success: false, message: "حساب کاربری شما غیرفعال است." });
        }

        // چک کردن نقش (فقط محکم‌کاری، چون میدل‌ور هم می‌تواند چک کند)
        if (student.role !== 'student') {
            // اگر معلم یا ادمین بود، شاید بخواهد همه را ببیند؟ 
            // فعلا طبق سناریو، این روت برای دانش‌آموز است.
            console.log(`${TAG} ℹ️ Non-student role accessing lessons: ${student.role}`);
        }

        // ۲. استخراج پایه تحصیلی (Grade)
        const studentGrade = student.studentProfile?.grade;

        // اگر پایه مشخص نشده باشد، یعنی پروفایل ناقص است
        if (!studentGrade) {
            console.warn(`${TAG} ⚠️ Profile Incomplete. No Grade set for user.`);
            return res.status(400).json({ 
                success: false, 
                code: 'PROFILE_INCOMPLETE',
                message: "لطفاً ابتدا پایه تحصیلی خود را در بخش پروفایل مشخص کنید." 
            });
        }

        const { subject } = req.query; // فیلتر اختیاری درس
        console.log(`${TAG} 🔍 Fetching for Grade: ${studentGrade} | Subject Filter: ${subject || 'ALL'}`);

        // ۳. ساخت کوئری برای پیدا کردن فایل‌های مرتبط
        const query = {
            isActive: true,
            'metadata.grade': studentGrade // 🔒 فیلتر سخت‌گیرانه بر اساس پایه دانش‌آموز
        };

        if (subject) {
            query['metadata.subject'] = subject;
        }

        // ۴. اجرای کوئری
        const lessons = await KnowledgeDoc.find(query)
            .select('metadata.title metadata.subject metadata.source createdAt') // فقط فیلدهای لیست
            .sort({ createdAt: -1 })
            .limit(100)
            .lean();

        console.log(`${TAG} ✅ Found ${lessons.length} lessons.`);

        // ۵. ثبت آمار بازدید (Fire & Forget)
        Interaction.create({
            userId: userId,
            action: 'view_lesson_list',
            metadata: { grade: studentGrade, resultCount: lessons.length }
        }).catch(err => console.error(`${TAG} ⚠️ Log Error:`, err.message));

        const duration = Date.now() - startTime;
        console.log(`${TAG} ⏱️ Response time: ${duration}ms`);

        res.json({ success: true, lessons });

    } catch (error) {
        console.error(`${TAG} 🔥 Critical Error:`, error);
        res.status(500).json({ success: false, message: "خطای سرور در دریافت لیست دروس." });
    }
});

/**
 * @route GET /api/student/lessons/:id/content
 * @desc دریافت جزئیات یک درس خاص (چک کردن اینکه درس مال پایه همین دانش‌آموز باشد)
 */
router.get('/:id/content', async (req, res) => {
    try {
        const { id } = req.params;
        const userId = req.user.userId;

        // ۱. اول باید گرید دانش‌آموز را دوباره چک کنیم (امنیت مضاعف)
        const student = await User.findById(userId).select('studentProfile.grade').lean();
        const userGrade = student?.studentProfile?.grade;

        if (!userGrade) return res.status(403).json({ message: "پایه تحصیلی مشخص نیست." });

        // ۲. دریافت سند
        const doc = await KnowledgeDoc.findById(id).select('content metadata isActive');

        if (!doc || !doc.isActive) {
            return res.status(404).json({ success: false, message: "درس یافت نشد." });
        }

        // ۳. 🔒 چک کردن دسترسی: آیا این درس مال پایه دانش‌آموز است؟
        if (doc.metadata.grade !== userGrade) {
            console.warn(`${TAG} ⛔ Access Denied. DocGrade: ${doc.metadata.grade}, UserGrade: ${userGrade}`);
            return res.status(403).json({ success: false, message: "شما به دروس پایه‌های دیگر دسترسی ندارید." });
        }

        // ثبت بازدید
        Interaction.create({
            userId: userId,
            action: 'view_lesson',
            metadata: { lessonId: id, title: doc.metadata.title }
        }).catch(() => {});

        res.json({ success: true, doc });

    } catch (error) {
        console.error(`${TAG} 🔥 Error fetching content:`, error);
        res.status(500).json({ success: false, message: "خطای سرور." });
    }
});

export default router;