// server/models/Interaction.js
import mongoose from 'mongoose';

const interactionSchema = new mongoose.Schema({
  // کاربری که تعامل را انجام داده (دانش‌آموز یا معلم)
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  
  // اگر تعامل مربوط به یک آزمون خاص باشد
  examId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'Exam',
    default: null
  },

  // اگر تعامل مربوط به یک سوال خاص باشد (داخل آرایه سوالات آزمون)
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    // ref: 'Question', // حذف شد: چون مدل جداگانه برای سوال نداریم
    default: null
  },
  
  // نوع عملیات
  action: { 
    type: String, 
    enum: [
        // --- تعاملات آزمون ---
        'view_exam',       // بازدید از صفحه آزمون
        'start_exam',      // شروع کردن آزمون (حیاتی برای تایمر)
        'finish_exam',     // پایان دادن و ثبت نمره
        'search_exam',     // جستجوی آزمون
        
        // --- تعاملات محتوای آموزشی ---
        'view_lesson',      // مطالعه یک درس خاص
        'view_lesson_list', // مشاهده لیست دروس (اضافه شد برای جلوگیری از خطا)
        
        // --- تعاملات چت هوش مصنوعی ---
        'like_message',    
        'dislike_message', 
        'copy_message'     
    ], 
    required: true 
  },
  
  // اطلاعات تکمیلی (نمره، کوئری سرچ، زمان صرف شده، آرایه جواب‌ها و...)
  metadata: { 
    type: mongoose.Schema.Types.Mixed, // اجازه می‌دهد هر ساختار JSON را ذخیره کنید
    default: {} 
  },
  
  // زمان وقوع
  createdAt: { 
    type: Date, 
    default: Date.now 
  }
});

// ایندکس‌ها برای گزارش‌گیری سریع
interactionSchema.index({ userId: 1, action: 1 });
interactionSchema.index({ examId: 1 }); 
interactionSchema.index({ createdAt: -1 });

export default mongoose.models.Interaction || mongoose.model('Interaction', interactionSchema);