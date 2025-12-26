// server/models/AuditLog.js

import mongoose from 'mongoose';

const auditLogSchema = new mongoose.Schema({
  timestamp: {
    type: Date,
    default: Date.now,
    required: true,
  },
  // ✅ تغییر ۱: حذف enum برای جلوگیری از خطای Validation روی رویدادهای جدید
  eventType: {
    type: String,
    required: true,
  },
  severity: {
    type: String,
    required: true,
    // اینجا enum خوب است چون سطح خطاها معمولا ثابت است
    enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], 
    default: 'LOW'
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  // ✅ تغییر ۲: حذف agencyId (مخصوص املاک بود)
  ip: {
    type: String,
    required: true,
  },
  userAgent: {
    type: String,
    default: '',
  },
  sessionId: {
    type: String,
    default: '',
  },
  endpoint: {
    type: String,
    default: '',
  },
  // ✅ تغییر ۳: حذف enum برای متد، تا اگر دیتای غیرمنتظره آمد سیستم کرش نکند
  method: {
    type: String,
    default: 'POST',
  },
  details: {
    type: mongoose.Schema.Types.Mixed,
    default: {},
  },
}, {
  // timestamps خودکار را خاموش کردیم چون فیلد timestamp دستی داریم
});

// ایندکس‌ها برای جستجوی سریع
auditLogSchema.index({ timestamp: -1 });
auditLogSchema.index({ userId: 1 });
auditLogSchema.index({ eventType: 1 });

const AuditLog = mongoose.models.AuditLog || mongoose.model('AuditLog', auditLogSchema);

export default AuditLog;