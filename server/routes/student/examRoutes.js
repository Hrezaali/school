// // server/routes/student/examRoutes.js

// import express from 'express';
// import Exam from '../../models/Exam.js';
// import Interaction from '../../models/Interaction.js';
// import { requireAuth } from '../../lib/middleware/auth.js';
// import { databaseConfig } from '../../config/database.js';
// import { SecurityLogger } from '../../lib/utils/securityLogger.js';

// const router = express.Router();
// const TAG = '[STUDENT-EXAM]';

// router.use(requireAuth);

// // =================================================================
// // 1. جستجو (Search)
// // =================================================================
// router.get('/search', async (req, res) => {
//     try {
//         await databaseConfig.connect();
//         const { grade, subject, difficulty, page = 1 } = req.query;
//         console.log(`${TAG} 🔍 Search Request: G=${grade}, S=${subject}`);

//         const limit = 10;
//         const skip = (page - 1) * limit;
//         const query = { isActive: true };

//         if (grade) query.grade = grade;
//         if (subject) query.subject = subject;
//         if (difficulty) query.difficulty = difficulty;

//         const exams = await Exam.find(query)
//             .select('title grade subject difficulty durationMinutes questionCount type creator')
//             .populate('creator', 'name')
//             .sort({ createdAt: -1 })
//             .skip(skip)
//             .limit(limit)
//             .lean();

//         const total = await Exam.countDocuments(query);

//         await Interaction.create({
//             userId: req.user.userId,
//             action: 'search_exam',
//             metadata: { query: req.query }
//         });

//         res.json({ success: true, exams, total, pages: Math.ceil(total / limit) });
//     } catch (error) {
//         console.error(`${TAG} ❌ Search Error:`, error);
//         res.status(500).json({ success: false, message: "خطا در جستجوی آزمون." });
//     }
// });

// // =================================================================
// // 2. شروع آزمون (Start Exam)
// // =================================================================
// router.get('/:examId/start', async (req, res) => {
//     try {
//         const { examId } = req.params;
//         console.log(`${TAG} ▶️ Start Exam Request: ${examId} by User ${req.user.userId}`);

//         const exam = await Exam.findById(examId)
//             .select('-questions.correctOption -questions.explanation'); // 🔒 پاسخ‌ها حذف شدند

//         if (!exam || !exam.isActive) {
//             console.warn(`${TAG} ⚠️ Exam not found or inactive.`);
//             return res.status(404).json({ success: false, message: "آزمون یافت نشد یا فعال نیست." });
//         }

//         // ثبت زمان شروع دقیق در دیتابیس (Interaction)
//         // این رکورد برای محاسبه زمان مجاز هنگام سابمیت استفاده می‌شود
//         await Interaction.create({
//             userId: req.user.userId,
//             examId: exam._id,
//             action: 'start_exam',
//             createdAt: new Date() // زمان سرور
//         });

//         console.log(`${TAG} ✅ Exam started. Timer set for ${exam.durationMinutes} mins.`);
//         res.json({ success: true, exam });

//     } catch (error) {
//         console.error(`${TAG} ❌ Start Error:`, error);
//         res.status(500).json({ success: false, message: "خطا در بارگذاری آزمون." });
//     }
// });

// // =================================================================
// // 3. ثبت آزمون (Submit) - با بررسی زمان
// // =================================================================
// router.post('/:examId/submit', async (req, res) => {
//     const submitTime = new Date(); // زمان دریافت درخواست
//     try {
//         const { examId } = req.params;
//         const { answers } = req.body; 
//         console.log(`${TAG} 📝 Submit Request: ${examId} | Answers Count: ${Object.keys(answers || {}).length}`);

//         const exam = await Exam.findById(examId).select('+questions.correctOption +questions.explanation');
//         if (!exam) return res.status(404).json({ message: "آزمون یافت نشد." });

//         // 🛡️ بررسی تقلب زمانی (Time Validation)
//         // ۱. پیدا کردن آخرین زمان شروع این آزمون برای این کاربر
//         const startInteraction = await Interaction.findOne({
//             userId: req.user.userId,
//             examId: examId,
//             action: 'start_exam'
//         }).sort({ createdAt: -1 });

//         if (!startInteraction) {
//             console.warn(`${TAG} ⛔ No start record found for this exam submission.`);
//             return res.status(400).json({ message: "خطا: رکورد شروع آزمون یافت نشد." });
//         }

//         const startTime = new Date(startInteraction.createdAt);
//         const durationAllowed = (exam.durationMinutes || 30) * 60 * 1000; // میلی ثانیه
//         const bufferTime = 2 * 60 * 1000; // ۲ دقیقه ارفاق برای تاخیر شبکه
//         const timeTaken = submitTime - startTime;

//         console.log(`${TAG} ⏱️ Timing Check: Taken=${(timeTaken/1000).toFixed(1)}s, Allowed=${(durationAllowed/1000)}s`);

//         if (timeTaken > (durationAllowed + bufferTime)) {
//             console.warn(`${TAG} ⛔ Exam submitted too late! Rejecting.`);
//             await SecurityLogger.logSecurityEvent('EXAM_TIME_VIOLATION', {
//                 userId: req.user.userId,
//                 examId: examId,
//                 timeTaken,
//                 allowed: durationAllowed
//             });
//             return res.status(400).json({ 
//                 success: false, 
//                 message: "زمان آزمون به پایان رسیده است و نمره ثبت نمی‌شود." 
//             });
//         }

//         // محاسبه نمره
//         let correctCount = 0;
//         let totalQuestions = exam.questions.length;
//         const resultsDetails = [];

//         exam.questions.forEach(q => {
//             const userAns = answers[q._id.toString()];
//             const isCorrect = userAns === q.correctOption;
            
//             if (isCorrect) correctCount++;

//             resultsDetails.push({
//                 questionId: q._id,
//                 userOption: userAns,
//                 correctOption: q.correctOption,
//                 isCorrect,
//                 explanation: q.explanation 
//             });
//         });

//         const score = Math.round((correctCount / totalQuestions) * 100);
//         console.log(`${TAG} 🏆 Score Calculated: ${score}% (${correctCount}/${totalQuestions})`);

//         // ثبت نتیجه
//         await Interaction.create({
//             userId: req.user.userId,
//             examId: exam._id,
//             action: 'finish_exam',
//             metadata: { score, correctCount, totalQuestions, timeTakenSeconds: Math.floor(timeTaken/1000) }
//         });

//         res.json({ 
//             success: true, 
//             score, 
//             correctCount, 
//             totalQuestions, 
//             details: resultsDetails,
//             message: `آزمون پایان یافت. نمره شما: ${score} از ۱۰۰`
//         });

//     } catch (error) {
//         console.error(`${TAG} ❌ Submit Error:`, error);
//         res.status(500).json({ success: false, message: "خطا در ثبت آزمون." });
//     }
// });

// export default router;






// // server/routes/student/examRoutes.js

// import express from 'express';
// import mongoose from 'mongoose';
// import { requireAuth } from '../../lib/middleware/auth.js';
// import { databaseConfig } from '../../config/database.js';
// import { SecurityLogger } from '../../lib/utils/securityLogger.js';

// const router = express.Router();
// const TAG = '[STUDENT-EXAM]';

// router.use(requireAuth);

// // =================================================================
// // 1. جستجو (Search)
// // =================================================================
// router.get('/search', async (req, res) => {
//     try {
//         await databaseConfig.connect();
        
//         // ✅ ایمپورت داینامیک برای جلوگیری از خطای وابستگی حلقه‌ای (Circular Dependency)
//         const Exam = (await import('../../models/Exam.js')).default;
//         const Interaction = (await import('../../models/Interaction.js')).default;

//         const { grade, subject, difficulty, page = 1 } = req.query;
//         // console.log(`${TAG} 🔍 Search Request: G=${grade}, S=${subject}`);

//         const limit = 10;
//         const skip = (page - 1) * limit;
//         const query = { isActive: true };

//         if (grade) query.grade = grade;
//         if (subject) query.subject = subject;
//         if (difficulty) query.difficulty = difficulty;

//         const exams = await Exam.find(query)
//             .select('title grade subject difficulty durationMinutes questionCount type creator')
//             .populate('creator', 'name')
//             .sort({ createdAt: -1 })
//             .skip(skip)
//             .limit(limit)
//             .lean();

//         const total = await Exam.countDocuments(query);

//         // ثبت تعامل (بدون await برای سرعت)
//         Interaction.create({
//             userId: req.user.userId,
//             action: 'search_exam',
//             metadata: { query: req.query }
//         }).catch(err => console.error("Interaction Log Error:", err));

//         res.json({ success: true, exams, total, pages: Math.ceil(total / limit) });
//     } catch (error) {
//         console.error(`${TAG} ❌ Search Error:`, error);
//         res.status(500).json({ success: false, message: "خطا در جستجوی آزمون." });
//     }
// });

// // =================================================================
// // 2. شروع آزمون (Start Exam) - ✅ بخش حیاتی اصلاح شده
// // =================================================================
// router.get('/:examId/start', async (req, res) => {
//     const { examId } = req.params;
//     console.log(`${TAG} ▶️ Start Exam Request: ID=${examId} | User=${req.user.userId}`);

//     try {
//         // ۱. اعتبارسنجی فرمت ID قبل از هر کاری (جلوگیری از CastError)
//         if (!examId || !mongoose.Types.ObjectId.isValid(examId)) {
//             console.warn(`${TAG} ❌ Invalid Exam ID format: ${examId}`);
//             return res.status(400).json({ success: false, message: "شناسه آزمون نامعتبر است." });
//         }

//         // ۲. اطمینان از اتصال دیتابیس
//         await databaseConfig.connect();

//         // ۳. ایمپورت داینامیک مدل‌ها (Fix Critical Bug)
//         const Exam = (await import('../../models/Exam.js')).default;
//         const Interaction = (await import('../../models/Interaction.js')).default;

//         // ۴. دریافت آزمون (بدون جواب‌ها)
//         const exam = await Exam.findById(examId)
//             .select('-questions.correctOption -questions.explanation') // مخفی کردن جواب‌ها
//             .lean();

//         if (!exam) {
//             console.warn(`${TAG} ⚠️ Exam not found in DB.`);
//             return res.status(404).json({ success: false, message: "آزمون یافت نشد." });
//         }

//         if (!exam.isActive) {
//             console.warn(`${TAG} ⛔ Exam is inactive.`);
//             return res.status(403).json({ success: false, message: "این آزمون غیرفعال شده است." });
//         }

//         // ۵. ثبت تعامل شروع آزمون (برای تایمر و امنیت)
//         await Interaction.create({
//             userId: req.user.userId,
//             examId: exam._id,
//             action: 'start_exam',
//             createdAt: new Date()
//         });

//         console.log(`${TAG} ✅ Exam started successfully.`);
        
//         res.json({ success: true, exam });

//     } catch (error) {
//         console.error(`${TAG} 🔥 CRITICAL START ERROR:`, error);
        
//         // لاگ امنیتی (بدون شکستن برنامه)
//         try {
//             await SecurityLogger.logSecurityEvent('SERVER_ERROR_EXAM_START', { 
//                 userId: req.user.userId, 
//                 examId, 
//                 error: error.message 
//             });
//         } catch (e) {}

//         res.status(500).json({ success: false, message: "خطای داخلی سرور در بارگذاری آزمون." });
//     }
// });

// // =================================================================
// // 3. ثبت آزمون (Submit)
// // =================================================================
// router.post('/:examId/submit', async (req, res) => {
//     const submitTime = new Date();
//     const { examId } = req.params;
    
//     try {
//         if (!examId || !mongoose.Types.ObjectId.isValid(examId)) {
//             return res.status(400).json({ success: false, message: "شناسه نامعتبر." });
//         }

//         await databaseConfig.connect();

//         // ایمپورت داینامیک
//         const Exam = (await import('../../models/Exam.js')).default;
//         const Interaction = (await import('../../models/Interaction.js')).default;

//         const { answers } = req.body; 
//         console.log(`${TAG} 📝 Submit Request: ${examId} | Answers: ${Object.keys(answers || {}).length}`);

//         // دریافت آزمون با جواب‌ها برای تصحیح
//         const exam = await Exam.findById(examId).select('+questions.correctOption +questions.explanation');
//         if (!exam) return res.status(404).json({ message: "آزمون یافت نشد." });

//         // --- بررسی زمان (Time Validation) ---
//         const startInteraction = await Interaction.findOne({
//             userId: req.user.userId,
//             examId: examId,
//             action: 'start_exam'
//         }).sort({ createdAt: -1 });

//         if (startInteraction) {
//             const startTime = new Date(startInteraction.createdAt);
//             const durationAllowed = (exam.durationMinutes || 30) * 60 * 1000; 
//             const bufferTime = 3 * 60 * 1000; // ۳ دقیقه ارفاق برای تاخیر شبکه
//             const timeTaken = submitTime - startTime;

//             if (timeTaken > (durationAllowed + bufferTime)) {
//                 console.warn(`${TAG} ⛔ Late Submission! Time taken: ${timeTaken/1000}s`);
//                 return res.status(400).json({ 
//                     success: false, 
//                     message: "زمان آزمون به پایان رسیده است و نتیجه ثبت نمی‌شود." 
//                 });
//             }
//         } else {
//             // اگر لاگ استارت پیدا نشد (مثلا کش مرورگر پاک شده)، هشدار بده اما اجازه بده
//             console.warn(`${TAG} ⚠️ No start record found for submission.`);
//         }

//         // --- محاسبه نمره ---
//         let correctCount = 0;
//         let totalQuestions = exam.questions.length;
//         const resultsDetails = [];

//         exam.questions.forEach(q => {
//             const userAns = answers[q._id.toString()];
//             // در دیتابیس correctOption عدد است (1,2,3,4)
//             const isCorrect = parseInt(userAns) === q.correctOption;
//             if (isCorrect) correctCount++;

//             resultsDetails.push({
//                 questionId: q._id,
//                 userOption: userAns,
//                 correctOption: q.correctOption,
//                 isCorrect,
//                 explanation: q.explanation 
//             });
//         });

//         const score = totalQuestions > 0 ? Math.round((correctCount / totalQuestions) * 100) : 0;

//         // ثبت نتیجه در دیتابیس
//         await Interaction.create({
//             userId: req.user.userId,
//             examId: exam._id,
//             action: 'finish_exam',
//             metadata: { score, correctCount, totalQuestions }
//         });

//         res.json({ 
//             success: true, 
//             score, 
//             correctCount, 
//             totalQuestions, 
//             details: resultsDetails,
//             message: `آزمون پایان یافت. نمره شما: ${score}`
//         });

//     } catch (error) {
//         console.error(`${TAG} ❌ Submit Error:`, error);
//         res.status(500).json({ success: false, message: "خطا در ثبت آزمون." });
//     }
// });

// export default router;


















// server/routes/student/examRoutes.js

import express from 'express';
import mongoose from 'mongoose';
import { requireAuth } from '../../lib/middleware/auth.js';
import { databaseConfig } from '../../config/database.js';
import { SecurityLogger } from '../../lib/utils/securityLogger.js';

const router = express.Router();
const TAG = '[STUDENT-EXAM]';

router.use(requireAuth);

// 1. Search
router.get('/search', async (req, res) => {
    try {
        await databaseConfig.connect();
        const Exam = (await import('../../models/Exam.js')).default;
        const Interaction = (await import('../../models/Interaction.js')).default;

        const { grade, subject, difficulty, page = 1 } = req.query;
        const limit = 10;
        const skip = (page - 1) * limit;
        const query = { isActive: true };

        if (grade) query.grade = grade;
        if (subject) query.subject = subject;
        if (difficulty) query.difficulty = difficulty;

        const exams = await Exam.find(query)
            .select('title grade subject difficulty durationMinutes questionCount type creator')
            .populate('creator', 'name')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const total = await Exam.countDocuments(query);

        Interaction.create({
            userId: req.user.userId,
            action: 'search_exam',
            metadata: { query: req.query }
        }).catch(() => {});

        res.json({ success: true, exams, total, pages: Math.ceil(total / limit) });
    } catch (error) {
        res.status(500).json({ success: false, message: "خطا در جستجوی آزمون." });
    }
});

// 2. Start
router.get('/:examId/start', async (req, res) => {
    const { examId } = req.params;
    try {
        if (!examId || !mongoose.Types.ObjectId.isValid(examId)) {
            return res.status(400).json({ success: false, message: "شناسه آزمون نامعتبر است." });
        }

        await databaseConfig.connect();
        const Exam = (await import('../../models/Exam.js')).default;
        const Interaction = (await import('../../models/Interaction.js')).default;

        const exam = await Exam.findById(examId)
            .select('-questions.correctOption -questions.explanation')
            .lean();

        if (!exam) return res.status(404).json({ success: false, message: "آزمون یافت نشد." });
        if (!exam.isActive) return res.status(403).json({ success: false, message: "آزمون غیرفعال است." });

        await Interaction.create({
            userId: req.user.userId,
            examId: exam._id,
            action: 'start_exam',
            createdAt: new Date()
        });

        res.json({ success: true, exam });
    } catch (error) {
        res.status(500).json({ success: false, message: "خطا در بارگذاری آزمون." });
    }
});

// 3. Submit (با محاسبه نمره دقیق)
router.post('/:examId/submit', async (req, res) => {
    const submitTime = new Date();
    const { examId } = req.params;
    
    try {
        if (!examId || !mongoose.Types.ObjectId.isValid(examId)) {
            return res.status(400).json({ success: false, message: "شناسه نامعتبر." });
        }

        await databaseConfig.connect();
        const Exam = (await import('../../models/Exam.js')).default;
        const Interaction = (await import('../../models/Interaction.js')).default;

        const { answers } = req.body; 
        const exam = await Exam.findById(examId).select('+questions.correctOption +questions.explanation +questions.score');
        
        if (!exam) return res.status(404).json({ message: "آزمون یافت نشد." });

        // --- بررسی زمان ---
        const startInteraction = await Interaction.findOne({
            userId: req.user.userId,
            examId: examId,
            action: 'start_exam'
        }).sort({ createdAt: -1 });

        if (startInteraction) {
            const startTime = new Date(startInteraction.createdAt);
            const durationAllowed = (exam.durationMinutes || 30) * 60 * 1000; 
            const bufferTime = 3 * 60 * 1000; 
            const timeTaken = submitTime - startTime;

            if (timeTaken > (durationAllowed + bufferTime)) {
                return res.status(400).json({ 
                    success: false, 
                    message: "زمان آزمون به پایان رسیده است." 
                });
            }
        }

        // --- محاسبه نمره دقیق ---
        let totalPossibleScore = 0;
        let userScore = 0;
        let correctCount = 0;
        const resultsDetails = [];

        exam.questions.forEach(q => {
            const qScore = q.score || 1; 
            totalPossibleScore += qScore;

            const userAns = answers[q._id.toString()];
            const isCorrect = parseInt(userAns) === q.correctOption;
            
            if (isCorrect) {
                correctCount++;
                userScore += qScore;
            }

            resultsDetails.push({
                questionId: q._id,
                userOption: userAns,
                correctOption: q.correctOption,
                isCorrect,
                explanation: q.explanation 
            });
        });

        await Interaction.create({
            userId: req.user.userId,
            examId: exam._id,
            action: 'finish_exam',
            metadata: { 
                rawScore: userScore, 
                totalScore: totalPossibleScore,
                correctCount,
                totalQuestions: exam.questions.length
            }
        });

        res.json({ 
            success: true, 
            score: userScore, 
            totalScore: totalPossibleScore,
            correctCount, 
            totalQuestions: exam.questions.length,
            details: resultsDetails,
            message: `نمره شما: ${userScore} از ${totalPossibleScore}`
        });

    } catch (error) {
        res.status(500).json({ success: false, message: "خطا در ثبت آزمون." });
    }
});

export default router;