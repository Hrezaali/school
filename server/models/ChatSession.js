// server/models/ChatSession.js
import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema({
  role: { type: String, enum: ['user', 'bot'], required: true },
  
  // 🔴 نکته مهم: نام این فیلد باید دقیقا content باشد تا با دیتابیس شما بخواند
  content: { type: String, required: true }, 
  
  // فیلدهای اختیاری برای آینده (اگر اضافه کردید)
  citations: { type: [String], default: [] },
  suggestedQuestions: { type: [String], default: [] },

  timestamp: { type: Date, default: Date.now }
}, { _id: false }); 

const chatSessionSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'گفتگوی جدید' },
  messages: [messageSchema],
  lastActive: { type: Date, default: Date.now }
}, { timestamps: true });

chatSessionSchema.index({ userId: 1, lastActive: -1 });

export default mongoose.models.ChatSession || mongoose.model('ChatSession', chatSessionSchema);