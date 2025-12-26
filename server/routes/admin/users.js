// server/routes/admin/users.js

import express from 'express';
import User from '../../models/User.js';
import { requireAuth, requireRole } from '../../lib/middleware/auth.js';
import { SecurityLogger } from '../../lib/utils/securityLogger.js';

const router = express.Router();
const TAG = '[ADMIN-USERS-API]';

router.use(requireAuth, requireRole(['admin', 'superadmin']));

// 1. لیست کاربران
router.get('/', async (req, res) => {
  try {
    const users = await User.find({})
        .select('name username phone role isActive createdAt studentProfile teacherProfile')
        .sort({ createdAt: -1 })
        .limit(100);
    res.json({ success: true, users });
  } catch (error) {
    res.status(500).json({ message: "Error" });
  }
});

// 2. تغییر نقش
router.put('/', async (req, res) => {
  try {
    const { userId, newRole } = req.body;
    const user = await User.findById(userId);
    if (!user) return res.status(404).json({ message: "User not found" });
    
    if (user.role === 'superadmin') return res.status(403).json({ message: "Cannot change SuperAdmin" });

    user.role = newRole;
    
    // ساخت پروفایل اولیه
    if (newRole === 'teacher' && !user.teacherProfile) {
        user.teacherProfile = { isApproved: false, specialties: [] };
    }
    if (newRole === 'student' && !user.studentProfile) {
        user.studentProfile = { grade: null, field: 'general' };
    }

    await user.save();
    await SecurityLogger.logSecurityEvent('ROLE_CHANGED', { admin: req.user.userId, target: userId, role: newRole });
    
    res.json({ success: true, message: "نقش تغییر کرد." });
  } catch (error) {
    res.status(500).json({ message: "Error" });
  }
});

// 3. ✅ روت جدید: تایید/رد صلاحیت معلم
router.put('/toggle-approve', async (req, res) => {
    try {
        const { userId, isApproved } = req.body;
        console.log(`${TAG} 🛡️ Toggle Approval: User ${userId} -> ${isApproved}`);

        const user = await User.findById(userId);
        if (!user || user.role !== 'teacher') {
            return res.status(400).json({ message: "کاربر یافت نشد یا معلم نیست." });
        }

        // اطمینان از وجود آبجکت پروفایل
        if (!user.teacherProfile) user.teacherProfile = { specialties: [] };
        
        user.teacherProfile.isApproved = isApproved;
        
        // تنظیم دسترسی‌های سیستمی بر اساس تاییدیه
        user.access = {
            ...user.access,
            canCreateExam: isApproved,
            canEditExam: isApproved,
            canUploadKnowledge: isApproved
        };

        await user.save();
        
        await SecurityLogger.logSecurityEvent('TEACHER_APPROVAL_CHANGE', { 
            admin: req.user.userId, 
            teacher: userId, 
            status: isApproved 
        });

        res.json({ success: true, message: `وضعیت معلم ${isApproved ? 'تایید' : 'تعلیق'} شد.` });

    } catch (error) {
        console.error(`${TAG} 🔥 Approval Error:`, error);
        res.status(500).json({ message: "خطا در تغییر وضعیت." });
    }
});

export default router;