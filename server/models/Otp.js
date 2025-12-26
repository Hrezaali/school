//server\models\Otp.js

import mongoose from 'mongoose';
import moment from 'moment';

const otpSchema = new mongoose.Schema({
    phone: {
        type: String,
        required: true,
        index: true,
        validate: {
            validator: function(v) {
                return /^09\d{9}$/.test(v);
            },
            message: 'شماره تلفن معتبر نیست'
        }
    },
    code: {
        type: String,
        required: true,
    },
    expTime: {
        type: Date,
        required: true,
    },
    attempts: {
        type: Number,
        default: 0,
        max: 5
    },
    ipAddress: {
        type: String,
        required: true
    },
    userAgent: {
        type: String,
        default: ''
    },
    purpose: {
        type: String,
        enum: ['login', 'registration', 'password_reset'],
        default: 'login'
    },
    userId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        default: null
    }
}, { 
    timestamps: true 
});

// ایندکس برای حذف خودکار OTP‌های منقضی شده
otpSchema.index({ expTime: 1 }, { expireAfterSeconds: 300 });

// ایندکس برای جلوگیری از ارسال کدهای متعدد
otpSchema.index({ phone: 1, purpose: 1, createdAt: -1 });

// متد برای افزایش تعداد تلاش‌ها
otpSchema.methods.incrementAttempts = async function() {
    this.attempts += 1;
    await this.save();
    
    if (this.attempts >= 5) {
        // ارسال پیغام محدودیت
        throw new Error('تعداد تلاش‌ها به حد مجاز رسیده است. لطفاً دوباره تلاش کنید.');
    }
};

// متد استاتیک برای پاکسازی OTP‌های قدیمی
otpSchema.statics.cleanupExpired = async function() {
    const result = await this.deleteMany({
        expTime: { $lt: new Date() }
    });
    console.log(`Cleaned up ${result.deletedCount} expired OTPs`);
    return result;
};

// پیش‌پردازش قبل از ذخیره‌سازی برای تنظیم expTime به صورت خودکار
otpSchema.pre('save', function(next) {
    if (!this.expTime) {
        this.expTime = moment().add(5, 'minutes').toDate(); // تنظیم ۵ دقیقه به‌عنوان زمان انقضا
    }
    next();
});

const Otp = mongoose.models.Otp || mongoose.model('Otp', otpSchema);

export default Otp;
