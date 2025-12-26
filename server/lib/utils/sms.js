//server\lib\utils\sms.js

import soap from 'soap';
import { SMS_CONFIG } from '../../config/smsConfig.js';
import { convertToInternational } from './phoneUtils.js';  // فرض می‌کنیم تابع تبدیل در این فایل است

const OTP_PATTERN = { id: 1584, variables: ['code'] };

export async function sendOtp(phone, code) {
    try {
        const contentJson = JSON.stringify({ code: String(code) });
        const toNum = [convertToInternational(phone)];

        if (process.env.NODE_ENV !== 'production') {
            console.log("📱 ارسال OTP (dev only):", { toNum });
        }

        const client = await soap.createClientAsync(SMS_CONFIG.WSDL_URL);
        const params = {
            fromNum: SMS_CONFIG.FROM_NUM,
            toNum,
            Content: contentJson,
            patternID: OTP_PATTERN.id,
            Type: 0,
            token: SMS_CONFIG.TOKEN
        };

        const [result] = await client.SendSMSByPatternAsync(params);
        const messageId = result?.return?.item?.$value;

        if (!messageId || Number(messageId) <= 0) {
            throw new Error("خطا در سرویس پیامک");
        }

        if (process.env.NODE_ENV !== 'production') {
            console.log(`✅ OTP ارسال شد (dev only) - کد مرجع: ${messageId}`);
        }

        return { success: true, messageId };

    } catch (error) {
        console.error("❌ خطا در ارسال OTP:", error.message);
        throw new Error("خطا در ارسال پیامک. لطفاً دوباره تلاش کنید");
    }
}

export default sendOtp;
