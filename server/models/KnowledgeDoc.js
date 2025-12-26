// server/models/KnowledgeDoc.js

import mongoose from 'mongoose';

const knowledgeDocSchema = new mongoose.Schema({
  // محتوای متنی استخراج شده از فایل (برای نمایش یا بازبینی)
  content: { 
    type: String, 
    required: true 
  },
  
  // متادیتا برای فیلتر کردن دقیق هوش مصنوعی
  metadata: {
    source: { type: String, required: true }, // نام فایل اصلی (مثلا Physics_Chapter1.pdf)
    
    // ✅ فیلترهای حیاتی: این منبع برای چه کلاسی و چه درسی است؟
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
    
    // عنوان نمایشی (مثلا: جزوه فصل اول سینماتیک)
    title: { type: String, default: '' },
    
    // تعداد تکه‌ها (Chunks) در دیتابیس وکتوری
    chunkCount: { type: Number, default: 0 },
    
    // ✅ امنیت: چه کسی این را آپلود کرده؟ (فقط خود معلم باید ببیند)
    uploadedBy: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: 'User', 
        required: true,
        index: true 
    },
  },

  // وضعیت فعال بودن منبع (معلم می‌تواند موقتاً غیرفعالش کند)
  isActive: { type: Boolean, default: true }

}, { 
  timestamps: true 
});

// ایندکس ترکیبی مهم: وقتی دانش‌آموز درس فیزیک دهم را انتخاب می‌کند، 
// دیتابیس باید خیلی سریع تمام منابع منطبق را پیدا کند.
knowledgeDocSchema.index({ 'metadata.grade': 1, 'metadata.subject': 1, isActive: 1 });

// ایندکس برای جلوگیری از آپلود فایل تکراری توسط یک معلم خاص
knowledgeDocSchema.index({ 'metadata.uploadedBy': 1, 'metadata.source': 1 }, { unique: true });

export default mongoose.models.KnowledgeDoc || mongoose.model('KnowledgeDoc', knowledgeDocSchema);