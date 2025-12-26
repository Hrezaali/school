// server/models/Exam.js

import mongoose from 'mongoose';

// اسکیمای سوال (به صورت تو در تو در آزمون ذخیره می‌شود)
const questionSchema = new mongoose.Schema({
    questionText: { type: String, required: true }, // متن سوال
    
    // گزینه‌ها (برای سوالات تستی)
    options: [{
        text: { type: String, required: true },
        index: { type: Number, required: true } // 1, 2, 3, 4
    }],
    
    // گزینه صحیح (عدد ایندکس) - برای دانش‌آموز مخفی می‌ماند تا زمان تصحیح
    correctOption: { 
        type: Number, 
        required: true,
        select: false // به صورت پیش‌فرض به کلاینت فرستاده نمی‌شود (امنیت)
    },
    
    // نمره این سوال
    score: { type: Number, default: 1 },
    
    // توضیحات تشریحی پاسخ (برای نمایش بعد از آزمون)
    explanation: { type: String, default: '' },
    
    // نوع سوال (فعلا چند گزینه‌ای، بعدا تشریحی اضافه می‌شود)
    type: { 
        type: String, 
        enum: ['multiple_choice', 'descriptive', 'true_false'], 
        default: 'multiple_choice' 
    }
});

// اسکیمای اصلی آزمون
const examSchema = new mongoose.Schema({
  // عنوان آزمون (مثلا: آزمون میان‌ترم فیزیک)
  title: { 
    type: String, 
    required: true,
    trim: true 
  },
  
  description: { type: String, default: '' },
  
  // ✅ مشخصات تحصیلی آزمون (ایزولاسیون)
  grade: { 
    type: String, 
    required: true,
    index: true 
  },
  subject: { 
    type: String, 
    required: true,
    index: true 
  },
  
  // ✅ مالک آزمون (فقط این معلم دسترسی ویرایش دارد)
  creator: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true,
    index: true 
  },
  
  // ✅ نوع آزمون
  type: { 
    type: String, 
    enum: ['practice', 'official'], // آزمایشی (همیشه باز) - اصلی (زمان‌دار)
    required: true,
    default: 'practice'
  },
  
  // ✅ وضعیت فعال‌سازی (مخصوص آزمون‌های اصلی که توسط معلم فعال/غیرفعال می‌شوند)
  isActive: { 
    type: Boolean, 
    default: false 
  },
  
  // تنظیمات زمانی (برای آزمون اصلی)
  startTime: { type: Date, default: null }, // زمان شروع شناور یا فیکس
  endTime: { type: Date, default: null },   // زمان پایان اعتبار آزمون
  durationMinutes: { type: Number, default: 30 }, // مدت زمان پاسخگویی به دقیقه
  
  // لیست سوالات
  questions: [questionSchema],
  
  // تعداد سوالات (جهت نمایش سریع بدون لود کردن آرایه سوالات)
  questionCount: { type: Number, default: 0 },
  
  // سطح دشواری
  difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium'
  }

}, { 
  timestamps: true 
});

// هوک برای آپدیت خودکار تعداد سوالات قبل از ذخیره
examSchema.pre('save', function(next) {
    if (this.questions) {
        this.questionCount = this.questions.length;
    }
    next();
});

// ایندکس ترکیبی برای جستجوی دانش‌آموز (مثلا: آزمون‌های فعال ریاضی پایه دهم)
examSchema.index({ grade: 1, subject: 1, isActive: 1, type: 1 });

export default mongoose.models.Exam || mongoose.model('Exam', examSchema);