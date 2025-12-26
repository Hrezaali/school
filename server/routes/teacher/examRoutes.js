// // server/routes/teacher/examRoutes.js

// import express from 'express';
// import Exam from '../../models/Exam.js';
// import { requireAuth } from '../../lib/middleware/auth.js';
// import { requireApprovedTeacher, ensureExamOwnership } from '../../lib/middleware/teacherGuard.js';
// import { SecurityLogger } from '../../lib/utils/securityLogger.js';

// const router = express.Router();
// const TAG = '[TEACHER-EXAM-FULL]'; // تگ جدید برای اطمینان

// router.use(requireAuth, requireApprovedTeacher);

// // 1. Create Exam
// router.post('/create', async (req, res) => {
//     try {
//         const { title, grade, subject, type, description, durationMinutes } = req.body;
        
//         if (!title || !grade || !subject) {
//             return res.status(400).json({ success: false, message: "اطلاعات ناقص است." });
//         }

//         const newExam = await Exam.create({
//             title, grade, subject, type, description, durationMinutes,
//             creator: req.user.userId,
//             isActive: false,
//             questions: []
//         });

//         SecurityLogger.logSecurityEvent('EXAM_CREATED', { userId: req.user.userId, examId: newExam._id }).catch(() => {});
//         console.log(`${TAG} ✅ Exam Created: ${newExam._id}`);
//         res.json({ success: true, message: "آزمون ایجاد شد.", exam: newExam });
//     } catch (error) {
//         res.status(500).json({ success: false, message: "خطا در ایجاد." });
//     }
// });

// // 2. My Exams (اصلاح شده: حذف select برای ارسال کامل آبجکت)
// router.get('/my-exams', async (req, res) => {
//     try {
//         const { page = 1, limit = 20 } = req.query;
//         console.log(`${TAG} 📋 Get List for: ${req.user.userId}`);

//         const exams = await Exam.find({ creator: req.user.userId })
//             .sort({ createdAt: -1 })
//             .skip((page - 1) * limit)
//             .limit(parseInt(limit))
//             .lean(); // 👈 تمام فیلدها از جمله _id ارسال می‌شوند

//         // لاگ برای اطمینان
//         if (exams.length > 0) {
//             console.log(`${TAG} 🔍 First ID: ${exams[0]._id}`);
//         }

//         const total = await Exam.countDocuments({ creator: req.user.userId });

//         res.json({ 
//             success: true, 
//             exams, 
//             pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } 
//         });

//     } catch (error) {
//         console.error(error);
//         res.status(500).json({ success: false, message: "خطا." });
//     }
// });

// // ... (بقیه روت‌ها add question, toggle, delete بدون تغییر) ...
// router.post('/:examId/questions', ensureExamOwnership, async (req, res) => {
//     try {
//         const { questionText, options, correctOption, score } = req.body;
//         const updated = await Exam.findByIdAndUpdate(req.params.examId, 
//             { $push: { questions: { questionText, options, correctOption, score } }, $inc: { questionCount: 1 } }, 
//             { new: true }
//         );
//         res.json({ success: true, message: "سوال اضافه شد." });
//     } catch(e) { res.status(500).json({ message: "Error" }); }
// });

// router.put('/:examId/toggle-status', ensureExamOwnership, async (req, res) => {
//     try {
//         await Exam.findByIdAndUpdate(req.params.examId, { isActive: req.body.isActive });
//         res.json({ success: true, message: "وضعیت تغییر کرد" });
//     } catch(e) { res.status(500).json({ message: "Error" }); }
// });

// router.delete('/:examId', ensureExamOwnership, async (req, res) => {
//     try {
//         await Exam.findByIdAndDelete(req.params.examId);
//         console.log(`${TAG} 🗑️ Deleted: ${req.params.examId}`);
//         res.json({ success: true, message: "حذف شد" });
//     } catch(e) { res.status(500).json({ message: "Error" }); }
// });

// export default router;












// server/routes/teacher/examRoutes.js

import express from 'express';
import { requireAuth } from '../../lib/middleware/auth.js';
import { requireApprovedTeacher, ensureExamOwnership } from '../../lib/middleware/teacherGuard.js';
import { SecurityLogger } from '../../lib/utils/securityLogger.js';

const router = express.Router();
const TAG = '[TEACHER-EXAM]'; 

router.use(requireAuth, requireApprovedTeacher);

// 1. Create Exam
router.post('/create', async (req, res) => {
    try {
        const { title, grade, subject, type, description, durationMinutes } = req.body;
        
        if (!title || !grade || !subject) {
            return res.status(400).json({ success: false, message: "اطلاعات ناقص است." });
        }

        const Exam = (await import('../../models/Exam.js')).default;

        const newExam = await Exam.create({
            title, grade, subject, type, description, durationMinutes,
            creator: req.user.userId,
            isActive: false,
            questions: []
        });

        SecurityLogger.logSecurityEvent('EXAM_CREATED', { userId: req.user.userId, examId: newExam._id }).catch(() => {});
        console.log(`${TAG} ✅ Exam Created: ${newExam._id}`);
        res.json({ success: true, message: "آزمون ایجاد شد.", exam: newExam });
    } catch (error) {
        res.status(500).json({ success: false, message: "خطا در ایجاد." });
    }
});

// 2. My Exams
router.get('/my-exams', async (req, res) => {
    try {
        const { page = 1, limit = 20 } = req.query;
        const Exam = (await import('../../models/Exam.js')).default;

        const exams = await Exam.find({ creator: req.user.userId })
            .sort({ createdAt: -1 })
            .skip((page - 1) * limit)
            .limit(parseInt(limit))
            .lean();

        const total = await Exam.countDocuments({ creator: req.user.userId });

        res.json({ 
            success: true, 
            exams, 
            pagination: { total, page: parseInt(page), pages: Math.ceil(total / limit) } 
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ success: false, message: "خطا." });
    }
});

// 3. Add Question
router.post('/:examId/questions', ensureExamOwnership, async (req, res) => {
    try {
        const Exam = (await import('../../models/Exam.js')).default;
        const { questionText, options, correctOption, score } = req.body;
        
        await Exam.findByIdAndUpdate(req.params.examId, 
            { 
                $push: { questions: { questionText, options, correctOption, score: score || 1 } }, 
                $inc: { questionCount: 1 } 
            }, 
            { new: true }
        );
        res.json({ success: true, message: "سوال اضافه شد." });
    } catch(e) { res.status(500).json({ message: "Error" }); }
});

// 4. Toggle Status
router.put('/:examId/toggle-status', ensureExamOwnership, async (req, res) => {
    try {
        const Exam = (await import('../../models/Exam.js')).default;
        await Exam.findByIdAndUpdate(req.params.examId, { isActive: req.body.isActive });
        res.json({ success: true, message: "وضعیت تغییر کرد" });
    } catch(e) { res.status(500).json({ message: "Error" }); }
});

// 5. Delete Exam
router.delete('/:examId', ensureExamOwnership, async (req, res) => {
    try {
        const Exam = (await import('../../models/Exam.js')).default;
        await Exam.findByIdAndDelete(req.params.examId);
        console.log(`${TAG} 🗑️ Deleted: ${req.params.examId}`);
        res.json({ success: true, message: "حذف شد" });
    } catch(e) { res.status(500).json({ message: "Error" }); }
});

// 6. ✅ Get Exam Results (New)
router.get('/:examId/results', ensureExamOwnership, async (req, res) => {
    try {
        const Interaction = (await import('../../models/Interaction.js')).default;
        const User = (await import('../../models/User.js')).default;

        // پیدا کردن تمام تعاملات پایان آزمون برای این شناسه آزمون
        const results = await Interaction.find({ 
            examId: req.params.examId, 
            action: 'finish_exam' 
        })
        .populate('userId', 'name phone studentProfile') // دریافت نام و مشخصات دانش‌آموز
        .sort({ createdAt: -1 });

        res.json({ success: true, results });
    } catch (error) {
        console.error("Fetch Results Error:", error);
        res.status(500).json({ success: false, message: "خطا در دریافت نتایج" });
    }
});

export default router;