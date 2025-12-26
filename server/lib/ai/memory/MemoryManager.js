// server/lib/ai/memory/MemoryManager.js

import OpenAI from 'openai';
import { MemoryStore } from './MemoryStore.js';

const TAG = '[MEMORY-MANAGER]';

export class MemoryManager {
    constructor() {
        this.openai = new OpenAI({
            baseURL: process.env.LIARA_AI_BASE_URL,
            apiKey: process.env.LIARA_AI_API_KEY,
        });
    }

    /**
     * استخراج حقایق آموزشی از پیام دانش‌آموز
     */
    async extractAndSave(userId, userMessage) {
        // نادیده گرفتن پیام‌های کوتاه
        if (!userMessage || userMessage.length < 5) return;

        try {
            const extractionPrompt = `
            Analyze the student's message and extract key Educational Facts.
            Focus on: Grade level, Weak subjects, Specific topics they struggle with, or Exam preferences.
            Return "NO_FACTS" if nothing useful is found.
            
            User Message: "${userMessage}"
            Fact:`;

            const response = await this.openai.chat.completions.create({
                model: process.env.LIARA_AI_MODEL_ID || 'gpt-3.5-turbo',
                messages: [{ role: 'system', content: extractionPrompt }],
                temperature: 0,
                max_tokens: 50 // پاسخ کوتاه باشد
            });

            const fact = response.choices[0].message.content.trim();

            if (fact !== 'NO_FACTS' && fact.length > 3) {
                console.log(`${TAG} 💡 Extracted Fact: ${fact}`);
                await MemoryStore.addMemory(userId, fact, { type: 'educational_profile' });
            }
        } catch (error) {
            // خطاهای حافظه نباید کل سیستم را مختل کنند، فقط لاگ می‌کنیم
            console.error(`${TAG} ⚠️ Extraction Failed:`, error.message);
        }
    }

    /**
     * بازیابی پروفایل دانش‌آموز برای پرامپت
     */
    async getRelevantContext(userId, currentMessage) {
        if (!userId) return '';
        
        const query = currentMessage || "grade subject weakness";
        const memories = await MemoryStore.searchMemories(userId, query, 5);
        
        if (memories.length === 0) return '';

        const context = `
        *** 🧠 STUDENT PROFILE (MEMORY) ***
        (Adapt your teaching style based on this):
        - ${memories.join('\n        - ')}
        `;
        
        return context;
    }
}