// server/models/User.js

import mongoose from 'mongoose';
import crypto from 'crypto';

const mockHashPassword = (password) => {
    if (!password) return null;
    return crypto.createHash('sha256').update(password).digest('hex');
};

const accessSchema = new mongoose.Schema({
  canCreateExam: { type: Boolean, default: false },
  canEditExam: { type: Boolean, default: false },
  canDeleteExam: { type: Boolean, default: false },
  canActivateExam: { type: Boolean, default: false }, 
  canUploadKnowledge: { type: Boolean, default: false },
  canManageKnowledge: { type: Boolean, default: false },
  canApproveTeachers: { type: Boolean, default: false }, 
  canViewAllResults: { type: Boolean, default: false }
}, { _id: false });

const userSchema = new mongoose.Schema({
  name: { type: String, default: null, trim: true },
  username: {
    type: String,
    required: false, 
    trim: true,
    unique: true, 
    sparse: true, 
    lowercase: true,
    match: [/^[a-zA-Z0-9_]+$/, 'نام کاربری نامعتبر است']
  },
  password: { type: String, default: null },
  phone: {
    type: String,
    required: [true, 'شماره موبایل الزامی است.'],
    trim: true,
    unique: true,
    match: [/^09\d{9}$/, 'فرمت شماره موبایل معتبر نیست.']
  },
  phoneVerified: { type: Boolean, default: false },
  
  // ✅ نقش‌های آموزشی
  role: { 
    type: String, 
    enum: ['student', 'teacher', 'admin', 'superadmin'], 
    default: 'student',
    required: true
  },
  
  // ✅ پروفایل دانش‌آموز (حیاتی برای دسترسی به دروس)
  studentProfile: {
    grade: { 
      type: String, 
      enum: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'], 
      default: null 
    }, 
    field: { 
      type: String, 
      enum: ['math', 'science', 'humanities', 'general'], 
      default: 'general' 
    } 
  },

  // ✅ پروفایل معلم
  teacherProfile: {
    isApproved: { type: Boolean, default: false },
    bio: { type: String, default: '' },
    specialties: [{
      grade: { type: String },
      subject: { type: String },
      _id: false
    }]
  },

  access: { type: accessSchema, default: () => ({}) },
  isActive: { type: Boolean, default: true },
  
  lastLogin: { type: Date, default: null },
  failedLoginAttempts: { type: Number, default: 0 },
  lastLoginIp: { type: String, default: null }

}, { 
  timestamps: true,
});

userSchema.methods.comparePassword = function (candidatePassword) {
    if (!candidatePassword || !this.password) return false;
    return mockHashPassword(candidatePassword) === this.password;
};

userSchema.pre('save', function (next) {
    if (this.isModified('password') && this.password) {
        this.password = mockHashPassword(this.password);
    }
    if (this.role === 'teacher' && !this.teacherProfile) {
        this.teacherProfile = {};
    }
    next();
});

export default mongoose.models.User || mongoose.model('User', userSchema);