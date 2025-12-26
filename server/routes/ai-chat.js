// server/routes/ai-chat.js

import express from 'express';
import OpenAI from 'openai';
import Redis from 'ioredis';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { SecurityLogger } from '../lib/utils/securityLogger.js';
import { apiKeyAuth } from '../lib/middleware/auth.js';
import Orchestrator from '../lib/ai/Orchestrator.js';
import { databaseConfig } from '../config/database.js';
import ChatSession from '../models/ChatSession.js';
// ✅ ایمپورت مدل‌های صحیح آموزشی
import Exam from '../models/Exam.js';
import User from '../models/User.js';

const router = express.Router();

const generateSessionId = () => `session_${Date.now()}_${Math.random().toString(36).substr(2,9)}`;

const CACHE_TTL_FIRST_PAGE = 60 * 10;
const CACHE_TTL_NEXT_PAGES = 60 * 3;
const EXAMS_PER_PAGE = 5; // ✅ تغییر نام ثابت به EXAMS
const MAX_MESSAGE_LENGTH = 2000;
const MAX_SESSION_ID_LENGTH = 128;

// ===================================================================================
// 🔧 Redis Setup (Fail-Safe)
// ===================================================================================
let redisClient = null;
async function getRedisClient() {
    if (!redisClient && process.env.REDIS_URL) {
        try {
            const redisUrl = process.env.REDIS_URL.replace(/^"+|"+$/g, '');
            redisClient = new Redis(redisUrl, { maxRetriesPerRequest: 2, enableOfflineQueue: true, connectTimeout: 10000, lazyConnect: true });
            redisClient.on('connect', () => console.log('✅ Redis Connected'));
            redisClient.on('error', (err) => { console.warn('⚠️ Redis Error:', err.message); redisClient = null; });
            if (!redisClient.status.includes('connect')) {
                await redisClient.connect().catch(err => { throw err; });
            }
        } catch (err) {
            console.warn('❌ Redis failed, continuing without cache:', err.message);
            redisClient = null;
        }
    }
    return redisClient;
}

const makeRedisKey = (sessionId, page) => `ai-chat:${sessionId}:page:${page}`;
async function cachePage(sessionId, page, payload) {
    const redis = await getRedisClient();
    if (!redis) return;
    const ttl = page === 1 ? CACHE_TTL_FIRST_PAGE : CACHE_TTL_NEXT_PAGES;
    try { 
        await redis.set(makeRedisKey(sessionId, page), JSON.stringify(payload), 'EX', ttl);
    } catch (err) { console.warn('⚠️ Redis cache error:', err.message); }
}

async function getCachedPage(sessionId, page) {
    const redis = await getRedisClient();
    if (!redis) return null;
    try {
        const cachedData = await redis.get(makeRedisKey(sessionId, page));
        if (cachedData) {
            return JSON.parse(cachedData);
        }
    } catch (err) { console.warn('⚠️ Redis get error:', err.message); }
    return null;
}

// ===================================================================================
// 🛡️ Middleware & Helpers
// ===================================================================================
const validateChatInput = (req, res, next) => {
    const { messages, page = 1, sessionId } = req.body;
    if (sessionId && (typeof sessionId !== 'string' || sessionId.length > MAX_SESSION_ID_LENGTH)) {
        return res.status(400).json({ success: false, message: 'شناسه نشست نامعتبر است' });
    }
    if (messages && Array.isArray(messages)) {
        for (const msg of messages) {
            if (typeof msg.text !== 'string' || msg.text.length > MAX_MESSAGE_LENGTH) {
                return res.status(400).json({ success: false, message: 'پیام نامعتبر است' });
            }
        }
    }
    if (page < 1 || page > 100) return res.status(400).json({ success: false, message: 'شماره صفحه نامعتبر است' });
    next();
};

// ✅ تابع جدید: دریافت آزمون‌ها برای کش کردن صفحه بعد
async function fetchExamsForPrefetch(mongoQuery, page) {
    const skip = (page - 1) * EXAMS_PER_PAGE;
    try {
        await databaseConfig.connect();
        
        // اطمینان از فعال بودن آزمون‌ها در Prefetch
        const safeQuery = { ...mongoQuery, isActive: true };

        const exams = await Exam.find(safeQuery)
            .select('title subject grade difficulty durationMinutes questionCount creator type')
            .populate({ path: 'creator', model: User, select: 'name' }) // نمایش نام معلم
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(EXAMS_PER_PAGE)
            .lean();
            
        return { exams };
    } catch (error) {
        console.error('Error fetching exams for prefetch:', error);
        return { exams: [] };
    }
}

// ===================================================================================
// 🧠 ROUTE اصلی (POST /api/v1/ai-chat)
// ===================================================================================
router.post('/', apiKeyAuth, validateChatInput, async (req, res) => {
    const startTime = Date.now();
    let { messages, page = 1, lastQuery, sessionId } = req.body; 
    const clientIP = req.ip;

    if (!sessionId) {
        sessionId = generateSessionId();
        console.log(`🆕 Generated temporary session ID: ${sessionId}`);
    }

    // تنظیم OpenAI
    let openai;
    try {
        const baseURL = process.env.LIARA_AI_BASE_URL;
        const apiKey = process.env.LIARA_AI_API_KEY;
        if (!baseURL || !apiKey) throw new Error('تنظیمات هوش مصنوعی (API Key) یافت نشد.');

        openai = new OpenAI({ 
            baseURL: baseURL.replace(/\/$/, '') + '/', 
            apiKey: apiKey, 
            timeout: 45000, 
            maxRetries: 2 
        });
    } catch (error) {
        console.error('❌ OpenAI Config Error:', error.message);
        return res.status(500).json({ success: false, message: 'خطا در پیکربندی سرویس هوش مصنوعی.' });
    }

    // استخراج شناسه کاربر
    let userId = null;
    try {
        let token = null;
        if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
            token = req.headers.authorization.split(' ')[1];
        } 
        else if (req.cookies && req.cookies.session_token) {
            token = req.cookies.session_token;
        }

        if (token) {
            const decoded = jwt.verify(token, process.env.JWT_SECRET); 
            userId = decoded.userId;
            console.log(`👤 AI Chat User Identified: ${userId}`);
        } else {
            console.log('👤 AI Chat: Guest User (No Token Found)');
        }
    } catch (e) {
        console.warn('⚠️ AI Chat Auth Check Failed:', e.message);
    }

    try {
        // بررسی کش
        if (page > 1) {
            const cachedData = await getCachedPage(sessionId, page);
            if (cachedData) {
                await SecurityLogger.logSecurityEvent('AI_CHAT_CACHE_HIT', { ip: clientIP, sessionId, page });
                return res.json(cachedData);
            }
        }
        
        // اجرای Orchestrator
        const orchestrator = new Orchestrator({ 
            messages, 
            page, 
            lastQuery, 
            sessionId, 
            clientIP, 
            openaiInstance: openai, 
            userId: userId 
        });

        const resultPayload = await orchestrator.run();
        resultPayload.sessionId = sessionId;

        // ذخیره تاریخچه گفتگو (فقط برای کاربران لاگین شده)
        if (userId) {
            try {
                await databaseConfig.connect();
                
                const userMsgText = messages[messages.length - 1].text;
                let botResponseText = "";
                let botCitations = [];
                
                // ✅ منطق جدید: تشخیص نوع پاسخ (متن درسی یا لیست آزمون)
                if (resultPayload.type === 'chat') {
                    botResponseText = resultPayload.chatResponse;
                    botCitations = resultPayload.citations || []; 
                } else if (resultPayload.type === 'exams') { // ✅ تغییر properties به exams
                    botResponseText = `✅ تعداد ${resultPayload.pagination?.totalExams || 0} آزمون مطابق سطح و درس شما پیدا کردم.`;
                    if (resultPayload.insightMessage) {
                        botResponseText += `\n${resultPayload.insightMessage}`;
                    }
                    botCitations = resultPayload.citations || []; 
                }

                const newMessagesToSave = [
                    { role: 'user', content: userMsgText, timestamp: new Date() },
                    { 
                        role: 'bot', 
                        content: botResponseText, 
                        timestamp: new Date(),
                        citations: botCitations 
                    } 
                ];

                const isValidObjectId = mongoose.Types.ObjectId.isValid(sessionId);

                if (isValidObjectId) {
                    const updatedSession = await ChatSession.findOneAndUpdate(
                        { _id: sessionId, userId: userId },
                        { 
                            $push: { messages: { $each: newMessagesToSave } },
                            $set: { lastActive: new Date() }
                        },
                        { new: true }
                    );
                    
                    if (!updatedSession) {
                         const chatTitle = userMsgText.substring(0, 30) + '...';
                         const newSession = await ChatSession.create({
                            userId, 
                            title: chatTitle,
                            messages: newMessagesToSave
                        });
                        resultPayload.sessionId = newSession._id.toString(); 
                    }

                } else {
                    const chatTitle = userMsgText.substring(0, 30) + '...';
                    const newSession = await ChatSession.create({
                        userId, 
                        title: chatTitle,
                        messages: newMessagesToSave
                    });
                    resultPayload.sessionId = newSession._id.toString();
                }
            } catch (dbErr) {
                console.error("⚠️ Failed to save chat history:", dbErr.message);
            }
        }

        // کش کردن نتیجه (آزمون‌ها یا صفحه اول چت)
        // ✅ تغییر شرط: type === 'exams'
        if (resultPayload.type === 'exams' || (resultPayload.type === 'chat' && page === 1)) {
            await cachePage(resultPayload.sessionId, page, resultPayload);
        }

        const duration = Date.now() - startTime;
        await SecurityLogger.logSecurityEvent('AI_RESPONSE_SUCCESS', { ip: clientIP, sessionId: resultPayload.sessionId, duration, responseType: resultPayload.type });
        console.log(`--- [AI-CHAT END] Request completed in ${duration}ms ---`);

        // ✅ Prefetch برای آزمون‌های صفحه بعد
        if (resultPayload.type === 'exams' && resultPayload.exams.length === EXAMS_PER_PAGE) {
            const { pagination, query } = resultPayload;
            const totalPages = pagination.totalPages;
            const nextPage = page + 1;

            if (totalPages && nextPage <= totalPages) {
                fetchExamsForPrefetch(query, nextPage)
                    .then(({ exams: nextExams }) => {
                        if (nextExams && nextExams.length > 0) {
                            const nextPagePayload = {
                                success: true,
                                type: 'exams', // ✅ تایپ صحیح
                                exams: nextExams,
                                query: query,
                                pagination: { 
                                    totalExams: pagination.totalExams,
                                    currentPage: nextPage, 
                                    totalPages: totalPages 
                                },
                                sessionId: resultPayload.sessionId
                            };
                            cachePage(resultPayload.sessionId, nextPage, nextPagePayload);
                        }
                    })
                    .catch(err => console.error(`[PREFETCH_ERROR] Failed to pre-cache page ${nextPage}:`, err));
            }
        }

        return res.json(resultPayload);

    } catch (error) {
        console.error('❌ Top-level AI Chat Error:', error);
        await SecurityLogger.logSecurityEvent('AI_CHAT_ERROR', { ip: clientIP, sessionId, error: error.message, stack: error.stack?.substring(0, 1000) });
        return res.status(500).json({ success: false, message: error.message || 'خطا در پردازش درخواست توسط هوش مصنوعی.' });
    }
});

export default router;