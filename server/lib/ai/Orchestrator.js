// server/lib/ai/Orchestrator.js

import OpenAI from 'openai';
import { databaseConfig } from '../../config/database.js';
import Exam from '../../models/Exam.js';
import User from '../../models/User.js'; 
import { buildAiSystemPrompt } from './systemPrompt.js';
import { SecurityLogger } from '../utils/securityLogger.js';
import { searchKnowledgeBase } from './tools/knowledgeTool.js';
import { MemoryManager } from './memory/MemoryManager.js';

const TAG = '[ORCHESTRATOR]';

class Orchestrator {
    constructor({ messages, page = 1, lastQuery, sessionId, clientIP, openaiInstance, userId }) {
        this.messages = messages;
        this.page = page;
        this.lastQuery = lastQuery;
        this.sessionId = sessionId;
        this.clientIP = clientIP;
        this.openai = openaiInstance;
        this.userId = userId;

        this.EXAMS_PER_PAGE = 5;
        this.MAX_ORCHESTRATION_STEPS = 5;
        this.MAX_MESSAGE_LENGTH = 2000;
        
        this.mongoQuery = null;
        this.finalResponse = null; 
        
        this.lastCitations = [];
        this.suggestedQuestions = [];

        this.memoryManager = new MemoryManager();
    }

    extractJson(text) {
        if (!text) return null;
        try {
            return JSON.parse(text);
        } catch (e) {
            try {
                const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/) || text.match(/```([\s\S]*?)```/);
                if (jsonMatch && jsonMatch[1]) return JSON.parse(jsonMatch[1]);
                const firstBrace = text.indexOf('{');
                const lastBrace = text.lastIndexOf('}');
                if (firstBrace !== -1 && lastBrace !== -1) return JSON.parse(text.substring(firstBrace, lastBrace + 1));
            } catch (e2) {}
        }
        return null;
    }

    async run() {
        console.log(`${TAG} 🏁 Starting Orchestration | Session: ${this.sessionId}`);

        if (this.page > 1 && this.lastQuery && Object.keys(this.lastQuery).length > 0) {
            this.mongoQuery = this.sanitizeMongoQuery(this.lastQuery);
        }

        if (!this.mongoQuery) {
            await this.determineNextAction();
        }

        if (this.userId) {
            const lastUserMessage = this.messages.filter(m => m.sender === 'user').pop()?.text;
            if (lastUserMessage) {
                this.memoryManager.extractAndSave(this.userId, lastUserMessage).catch(() => {});
            }
        }

        if (this.finalResponse) {
            if (this.lastCitations.length > 0) this.finalResponse.citations = this.lastCitations;
            if (this.suggestedQuestions.length > 0) this.finalResponse.suggestedQuestions = this.suggestedQuestions;
            return this.finalResponse;
        }

        if (this.mongoQuery && Object.keys(this.mongoQuery).length > 0) {
            return await this.executeExamQuery();
        }

        return { 
            success: true, 
            type: 'chat', 
            chatResponse: 'متوجه منظور شما نشدم. آیا می‌خواهید آزمونی بدهید یا سوال درسی دارید؟', 
            query: this.lastQuery || {} 
        };
    }

    async getUserProfileContext() {
        if (!this.userId) return "";
        try {
            await databaseConfig.connect();
            const user = await User.findById(this.userId).select('name role studentProfile teacherProfile');
            if (!user) return "";

            let context = `USER ROLE: ${user.role}. Name: ${user.name || 'User'}.\n`;

            if (user.role === 'student') {
                const { grade, field } = user.studentProfile || {};
                context += `PROFILE: Grade ${grade || 'Unknown'}, Field ${field || 'General'}. (Prioritize this Grade).`;
            } 
            else if (user.role === 'teacher' || user.role === 'admin' || user.role === 'superadmin') {
                const specialties = user.teacherProfile?.specialties || [];
                if (specialties.length > 0) {
                    const specs = specialties.map(s => `${s.subject} (Grade ${s.grade})`).join(', ');
                    context += `TEACHER SPECIALTIES: ${specs}. (If user doesn't specify a grade, assume one of these).`;
                } else {
                    context += `TEACHER PROFILE: General Access. (User MUST specify grade in prompt).`;
                }
            }
            return context;
        } catch (e) {
            return "";
        }
    }

    sanitizeMessageForAPI(msg) {
        let role = msg.role || (msg.sender === 'user' ? 'user' : 'assistant');
        const cleanMsg = { role: role, content: msg.content || msg.text || "" };

        if (role === 'tool') {
            cleanMsg.tool_call_id = msg.tool_call_id;
            delete cleanMsg.tool_calls;
        } else if (msg.tool_calls && Array.isArray(msg.tool_calls) && msg.tool_calls.length > 0) {
            cleanMsg.tool_calls = msg.tool_calls.map(tc => ({
                id: tc.id,
                type: tc.type,
                function: { name: tc.function.name, arguments: tc.function.arguments }
            }));
            if (!cleanMsg.content) cleanMsg.content = null;
        }
        delete cleanMsg.refusal; 
        return cleanMsg;
    }

    async determineNextAction() {
        if (!this.openai) throw new Error('AI Service Unavailable');
        
        const profileContext = await this.getUserProfileContext();
        let memoryContext = "";
        try {
            if (this.userId) {
                const lastUserMsg = this.messages[this.messages.length - 1].text;
                memoryContext = await this.memoryManager.getRelevantContext(this.userId, lastUserMsg);
            }
        } catch (err) {}

        const fullContext = `${profileContext}\n${memoryContext}`;
        const systemPrompt = buildAiSystemPrompt(fullContext);

        let currentMessages = this.messages.map(msg => ({
            role: msg.sender === 'user' ? 'user' : 'assistant',
            content: msg.text ? msg.text.substring(0, this.MAX_MESSAGE_LENGTH) : ""
        }));

        let aiResponse;
        
        for (let step = 0; step < this.MAX_ORCHESTRATION_STEPS; step++) {
            const safeMessages = currentMessages.map(m => this.sanitizeMessageForAPI(m));

            const completion = await this.openai.chat.completions.create({
                model: process.env.LIARA_AI_MODEL_ID || 'gpt-3.5-turbo',
                messages: [{ role: 'system', content: systemPrompt }, ...safeMessages],
                temperature: 0.1, 
                response_format: { type: 'json_object' },
            });

            const responseMessage = completion.choices[0].message;
            currentMessages.push(responseMessage);
            const toolCalls = responseMessage.tool_calls;
            
            let parsedContent = this.extractJson(responseMessage.content);
            
            if (toolCalls && toolCalls.length > 0) {
                for (const toolCall of toolCalls) {
                    const toolResult = await this.executeTool(toolCall);
                    currentMessages.push(toolResult); 
                }
                continue; 
            } 
            else if (parsedContent && parsedContent.type === 'tool_call') {
                // ... (کد قبلی tool call json)
                const fakeToolCallId = `call_${Date.now()}`;
                const toolResult = await this.executeTool({
                    id: fakeToolCallId,
                    function: { 
                        name: parsedContent.tool_name, 
                        arguments: JSON.stringify(parsedContent.arguments) 
                    }
                });
                currentMessages.push({ role: 'system', content: `Tool Output: ${toolResult.content}` });
                continue;
            }
            else {
                aiResponse = parsedContent;
                
                // ✅✅✅ اصلاح حیاتی: اگر تایپ مشخص نبود ولی تایتل داشت، یعنی چت است
                if (aiResponse && !aiResponse.type && aiResponse.title) {
                    aiResponse.type = 'chat';
                    // تبدیل ساختار آموزشی به ساختار چت ساده برای فرانت‌‌اند
                    aiResponse.chatResponse = JSON.stringify(aiResponse); // کل آبجکت را بفرست تا فرانت پارس کند
                }
                
                break; 
            }
        }

        this.processFinalAIResponse(aiResponse);
    }
    
    async executeTool(toolCall) {
        // ... (کد tool execution بدون تغییر)
        const functionName = toolCall.function.name;
        let functionArgs = {};
        try { functionArgs = JSON.parse(toolCall.function.arguments); } catch(e){}
        
        console.log(`${TAG} 🏃 Executing Tool: '${functionName}'`, functionArgs);

        let functionResponse;
        try {
            if (functionName === 'searchKnowledgeBase') {
                const knowledgeResult = await searchKnowledgeBase(functionArgs); 
                if (knowledgeResult.citations) this.lastCitations = knowledgeResult.citations;
                functionResponse = { 
                    result: knowledgeResult.context || "No info found.",
                    instruction: "Explain based on this context." 
                };
            } else {
                functionResponse = { error: `Unknown tool: ${functionName}` };
            }
            await SecurityLogger.logSecurityEvent('AI_TOOL_CALL_SUCCESS', { ip: this.clientIP, tool: functionName });
        } catch(toolError) {
            functionResponse = { error: "Tool Error" };
        }
        
        return {
            tool_call_id: toolCall.id,
            role: 'tool',
            name: functionName,
            content: JSON.stringify(functionResponse),
        };
    }

    processFinalAIResponse(aiResponse) {
        // ✅✅✅ هندلینگ بسیار منعطف برای جلوگیری از خطا
        if (!aiResponse) {
             this.finalResponse = { success: true, type: 'chat', chatResponse: 'خطا در دریافت پاسخ.' };
             return;
        }

        // اگر مستقیماً متن فرستاده (رشته ساده)
        if (typeof aiResponse === 'string') {
             this.finalResponse = { success: true, type: 'chat', chatResponse: aiResponse };
             return;
        }

        // اگر نوع مشخص شده
        if (aiResponse.type === 'exam_query') {
            let aiQueryData = this.sanitizeMongoQuery(aiResponse.data || {});
            let finalQuery = { ...(this.lastQuery ? this.sanitizeMongoQuery(this.lastQuery) : {}), ...aiQueryData };
            this.mongoQuery = finalQuery;
            this.suggestedQuestions = aiResponse.suggestedQuestions || [];
        } 
        else {
            // پیش‌فرض: چت
            // اگر chatResponse ندارد ولی title/summary دارد، یعنی فرمت آموزشی است
            let contentToSend = aiResponse.chatResponse;
            if (!contentToSend && aiResponse.title) {
                contentToSend = JSON.stringify(aiResponse); // کل JSON را بفرست
            }

            this.mongoQuery = null;
            this.finalResponse = { 
                success: true, 
                type: 'chat', 
                chatResponse: contentToSend || "پاسخ نامشخص", 
                query: this.lastQuery || {},
                suggestedQuestions: aiResponse.suggestedQuestions || []
            };
        }
    }

    // ... (بقیه توابع مثل executeExamQuery بدون تغییر)
    async executeExamQuery() {
        await databaseConfig.connect();
        this.mongoQuery.isActive = true;
        const { totalExams, exams } = await this.fetchExams(this.mongoQuery, this.page);
        
        if (this.page === 1 && exams.length === 0) {
            const shadowResult = await this.performShadowExamSearch(this.mongoQuery);
            const msg = shadowResult ? shadowResult.message : "آزمونی با این مشخصات پیدا نکردم.";
            return { success: true, type: 'chat', chatResponse: msg, query: this.mongoQuery };
        }

        return {
            success: true,
            type: 'exams',
            exams: exams,
            query: this.mongoQuery,
            pagination: { 
                totalExams: totalExams, 
                currentPage: this.page, 
                totalPages: Math.ceil((totalExams || 0) / this.EXAMS_PER_PAGE) 
            },
            suggestedQuestions: this.suggestedQuestions,
            citations: this.lastCitations
        };
    }

    async fetchExams(mongoQuery, page) {
        const skip = (page - 1) * this.EXAMS_PER_PAGE;
        try {
            const [totalExams, exams] = await Promise.all([
                page === 1 ? Exam.countDocuments(mongoQuery) : Promise.resolve(null),
                Exam.find(mongoQuery)
                    .select('title subject grade difficulty durationMinutes questionCount createdBy type')
                    .populate({ path: 'creator', model: User, select: 'name' })
                    .sort({ createdAt: -1 })
                    .skip(skip)
                    .limit(this.EXAMS_PER_PAGE)
                    .lean(),
            ]);
            return { totalExams, exams };
        } catch (error) { return { totalExams: 0, exams: [] }; }
    }

    async performShadowExamSearch(originalQuery) {
        if (originalQuery.difficulty === 'hard') {
            const easierQuery = { ...originalQuery };
            easierQuery.difficulty = 'medium';
            const count = await Exam.countDocuments(easierQuery);
            if (count > 0) return { message: `💡 آزمون دشوار موجود نیست، اما ${count} آزمون متوسط پیدا شد.` };
        }
        return null;
    }
    
    sanitizeMongoQuery(query) {
        if (!query || typeof query !== 'object') return {};
        const sanitized = { ...query };
        const dangerousOperators = ['$where', '$function', '$expr'];
        dangerousOperators.forEach(op => { if (sanitized[op]) delete sanitized[op]; });
        return sanitized;
    }
}

export default Orchestrator;