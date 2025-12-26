// server/routes/auth/profile.js

import express from 'express';
import User from '../../models/User.js';
import { requireAuth } from '../../lib/middleware/auth.js';
import { SecurityLogger } from '../../lib/utils/securityLogger.js';

const router = express.Router();
const TAG = '[AUTH-PROFILE]';

router.use(requireAuth);

/**
 * @route GET /api/auth/profile
 * @desc دریافت پروفایل کامل
 */
router.get('/', async (req, res) => {
    try {
        console.log(`${TAG} 📥 Fetching profile for User: ${req.user.userId}`);
        const user = await User.findById(req.user.userId).select('-password -__v');
        if (!user) return res.status(404).json({ success: false, message: "User not found" });
        res.json({ success: true, user });
    } catch (e) {
        console.error(`${TAG} 🔥 Error:`, e);
        res.status(500).json({ success: false, message: "Server Error" });
    }
});

/**
 * @route PUT /api/auth/profile/update
 * @desc ویرایش پروفایل (دانش‌آموز و معلم)
 */
router.put('/update', async (req, res) => {
    const { name, grade, field, specialties, bio } = req.body;
    const userId = req.user.userId;
    
    console.log(`\n${TAG} ✏️ Update Request for User: ${userId}`);
    console.log(`${TAG} 📦 Payload: Name=${name}, Grade=${grade}, Field=${field}, SpecialtiesCount=${specialties?.length || 0}`);

    try {
        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ success: false, message: "کاربر یافت نشد" });

        // ۱. ویرایش نام (مشترک)
        if (name) user.name = name;

        // ۲. منطق دانش‌آموز
        if (user.role === 'student') {
            if (!user.studentProfile) user.studentProfile = {};
            
            // اجازه ویرایش پایه و رشته (برای رفع اشتباه)
            if (grade) {
                user.studentProfile.grade = grade;
                console.log(`${TAG} 🎓 Student grade updated to: ${grade}`);
            }
            if (field) {
                user.studentProfile.field = field;
                console.log(`${TAG} 🎓 Student field updated to: ${field}`);
            }
        }

        // ۳. منطق معلم (مدیریت تخصص‌ها)
        if (user.role === 'teacher') {
            if (!user.teacherProfile) user.teacherProfile = { isApproved: false, specialties: [] };

            if (bio) user.teacherProfile.bio = bio;

            // اگر لیست تخصص‌ها ارسال شده، جایگزین کن
            // معلم می‌تواند چند درس/پایه داشته باشد (مثلاً معلم ابتدایی)
            if (specialties && Array.isArray(specialties)) {
                // اعتبارسنجی ساده
                const validSpecialties = specialties.filter(s => s.grade && s.subject);
                user.teacherProfile.specialties = validSpecialties;
                console.log(`${TAG} 👨‍🏫 Teacher specialties updated. Count: ${validSpecialties.length}`);
            }
        }

        await user.save();

        await SecurityLogger.logSecurityEvent('PROFILE_UPDATED', {
            userId: user._id,
            role: user.role,
            updatedFields: { grade, field, specialtiesCount: specialties?.length }
        });

        res.json({ 
            success: true, 
            message: "پروفایل با موفقیت بروزرسانی شد.",
            user: {
                id: user._id,
                name: user.name,
                role: user.role,
                studentProfile: user.studentProfile,
                teacherProfile: user.teacherProfile
            }
        });

    } catch (error) {
        console.error(`${TAG} 🔥 Update Error:`, error);
        res.status(500).json({ success: false, message: "خطا در بروزرسانی پروفایل" });
    }
});

export default router;