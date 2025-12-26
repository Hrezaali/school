// server/lib/middleware/teacherGuard.js

import User from '../../models/User.js';
import { SecurityLogger } from '../utils/securityLogger.js';
import mongoose from 'mongoose'; // اضافه شده برای چک کردن ObjectId

const TAG = '[TEACHER-GUARD]';

// ... (تابع requireApprovedTeacher بدون تغییر است) ...
export const requireApprovedTeacher = async (req, res, next) => {
    // (همان کد قبلی)
    try {
        const userId = req.user.userId;
        if (req.user.role === 'admin' || req.user.role === 'superadmin') return next();
        const user = await User.findById(userId).select('role teacherProfile').lean();
        if (!user) return res.status(401).json({ success: false, message: "User not found" });
        if (user.role !== 'teacher') return res.status(403).json({ success: false, message: "Access denied" });
        if (user.teacherProfile?.isApproved !== true) return res.status(403).json({ success: false, message: "Not approved" });
        next();
    } catch (error) {
        res.status(500).json({ message: "Error" });
    }
};

/**
 * ✅ نسخه اصلاح شده و امن ensureExamOwnership
 */
export const ensureExamOwnership = async (req, res, next) => {
    try {
        const { examId } = req.params;
        const userId = req.user.userId;

        console.log(`${TAG} 🔒 Checking ownership for ExamID: "${examId}" by User: "${userId}"`);

        // ۱. بررسی اینکه آیا examId معتبر است؟
        if (!examId || examId === 'undefined' || !mongoose.Types.ObjectId.isValid(examId)) {
            console.error(`${TAG} ❌ Invalid Exam ID received: ${examId}`);
            return res.status(400).json({ success: false, message: "شناسه آزمون نامعتبر است." });
        }

        // ۲. ایمپورت مدل (چون در هدر فایل ایمپورت نشده بود و باعث ارور می‌شد)
        const Exam = (await import('../../models/Exam.js')).default;

        if (req.user.role === 'admin' || req.user.role === 'superadmin') {
            return next();
        }

        const exam = await Exam.findById(examId).select('creator');

        if (!exam) {
            console.warn(`${TAG} ⚠️ Exam not found in DB.`);
            return res.status(404).json({ success: false, message: "آزمون یافت نشد." });
        }

        if (exam.creator.toString() !== userId.toString()) {
            console.error(`${TAG} 🚨 Ownership Violation!`);
            return res.status(403).json({ success: false, message: "شما اجازه دسترسی ندارید." });
        }

        next();
    } catch (error) {
        console.error(`${TAG} 🔥 Ownership Check Error:`, error);
        res.status(500).json({ success: false, message: "خطای سرور." });
    }
};