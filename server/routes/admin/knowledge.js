// server/routes/admin/knowledge.js

import express from 'express';
import multer from 'multer';
import KnowledgeDoc from '../../models/KnowledgeDoc.js';
import User from '../../models/User.js'; // اضافه شد
import { requireAuth } from '../../lib/middleware/auth.js';
import { SecurityLogger } from '../../lib/utils/securityLogger.js';
import { getVectorStore } from '../../lib/utils/vectorStore.js';
import { generateEmbedding, clearEmbeddingCache } from '../../lib/utils/embedding.js';
import { deleteKnowledgeItem } from '../../lib/ai/tools/knowledgeTool.js';
import { createRequire } from 'module';
import mammoth from 'mammoth';

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

const TAG = '[ADMIN-KNOWLEDGE]';

// ✅ میدل‌ور دسترسی اصلاح شده (Real-time Role Check)
const canUpload = async (req, res, next) => {
    try {
        // دریافت نقش واقعی از دیتابیس (چون توکن ممکن است قدیمی باشد)
        const user = await User.findById(req.user.userId).select('role access');
        
        if (!user) {
            return res.status(401).json({ success: false, message: 'کاربر یافت نشد.' });
        }

        // اگر ادمین یا سوپرادمین است
        if (user.role === 'admin' || user.role === 'superadmin') {
            req.user.role = user.role; // آپدیت کردن نقش در req
            return next();
        }

        // اگر معلم است و دسترسی آپلود دارد
        if (user.role === 'teacher' && user.access?.canUploadKnowledge) {
            req.user.role = user.role; // آپدیت کردن نقش در req
            return next();
        }

        console.warn(`${TAG} ⛔ Unauthorized upload attempt. User: ${user._id}, Role: ${user.role}`);
        return res.status(403).json({ success: false, message: 'دسترسی غیرمجاز. حساب شما تایید نشده یا نقش معلم ندارید.' });

    } catch (error) {
        console.error(`${TAG} 🔥 Auth Check Error:`, error);
        return res.status(500).json({ success: false, message: 'خطای سرور در بررسی دسترسی.' });
    }
};

function fixUtf8Filename(filename) {
    try { return Buffer.from(filename, 'latin1').toString('utf8'); } catch (e) { return filename; }
}

async function extractPdfText(buffer) {
    const require = createRequire(import.meta.url);
    const pdf = require('pdf-parse');
    const data = await pdf(buffer);
    return data.text;
}

async function extractDocxText(buffer) {
    console.log(`${TAG} 📄 DOCX extraction started...`);
    const result = await mammoth.extractRawText({ buffer: buffer });
    return result.value;
}

async function safeAddToLanceDB(tableData) {
    const db = await getVectorStore();
    const tableName = 'knowledge_base';
    
    try {
        const tables = await db.tableNames();
        if (tables.includes(tableName)) {
            const table = await db.openTable(tableName);
            await table.add(tableData);
        } else {
            await db.createTable(tableName, tableData);
        }
        console.log(`${TAG} ✅ Vectors added to LanceDB.`);
    } catch (error) {
        if (error.message.includes("schemas must be equivalent") || error.message.includes("Schema mismatch")) {
            console.warn(`${TAG} ♻️ Schema mismatch! Recreating table...`);
            try { await db.dropTable(tableName); } catch(e) {}
            await db.createTable(tableName, tableData);
            console.log(`${TAG} ✅ Table recreated.`);
        } else {
            throw error;
        }
    }
}

// -------------------------------------------------------------------
// ROUTE: INGEST
// -------------------------------------------------------------------
// میدل‌ور canUpload الان Async شده، اکسپرس خودش هندل می‌کند
router.post('/ingest', requireAuth, canUpload, upload.single('file'), async (req, res) => {
    const reqStart = Date.now();
    let knowledgeDoc = null;
    console.log(`\n${TAG} 🚀 INGEST REQUEST START | User: ${req.user.userId}`);

    try {
        if (!req.file) return res.status(400).json({ message: 'فایل الزامی است.' });
        
        const { grade, subject } = req.body;
        console.log(`${TAG} 📦 File: ${req.file.originalname} | G:${grade} | S:${subject}`);

        if (!grade || !subject) return res.status(400).json({ message: 'پایه و درس الزامی است.' });

        const originalName = fixUtf8Filename(req.file.originalname);
        const cleanTitle = originalName.replace(/\.[^/.]+$/, "").replace(/[-_]/g, " ");
        
        // استخراج متن
        let textContent = '';
        try {
            if (req.file.mimetype === 'application/pdf') {
                textContent = await extractPdfText(req.file.buffer);
            } else if (req.file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
                textContent = await extractDocxText(req.file.buffer);
            } else {
                textContent = req.file.buffer.toString('utf-8');
            }
        } catch (extractError) {
            console.error(`${TAG} Extract Error:`, extractError);
            return res.status(500).json({ message: 'خطا در خواندن فایل.' });
        }

        textContent = textContent.replace(/\s+/g, ' ').trim();
        if (textContent.length < 50) return res.status(400).json({ message: 'محتوا بسیار کوتاه است.' });

        // Chunking
        const chunks = [];
        let start = 0;
        const CHUNK_SIZE = 800;
        const OVERLAP = 100;
        while (start < textContent.length) {
            chunks.push(textContent.slice(start, start + CHUNK_SIZE));
            start += (CHUNK_SIZE - OVERLAP);
        }
        if (chunks.length > 500) chunks.length = 500;

        // ذخیره در MongoDB
        knowledgeDoc = await KnowledgeDoc.create({
            content: textContent.substring(0, 5000), 
            metadata: {
                source: originalName,
                title: cleanTitle,
                grade: grade,
                subject: subject,
                chunkCount: chunks.length,
                uploadedBy: req.user.userId
            }
        });
        console.log(`${TAG} 💾 MongoDB Doc Saved.`);

        // وکتورایز کردن
        console.log(`${TAG} 🧠 Starting Vectorization...`);
        const BATCH_SIZE = 10; 

        for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
            const batch = chunks.slice(i, i + BATCH_SIZE);
            const batchData = [];

            await Promise.all(batch.map(async (chunk) => {
                try {
                    const vector = await generateEmbedding(chunk);
                    if (vector && vector.length > 0) {
                        batchData.push({
                            vector,
                            text: chunk,
                            source: originalName,
                            title: cleanTitle,
                            grade: grade,
                            subject: subject,
                            docId: knowledgeDoc._id.toString(),
                            created_at: Date.now()
                        });
                    }
                } catch (e) {}
            }));

            if (batchData.length > 0) {
                await safeAddToLanceDB(batchData);
            }
            await new Promise(r => setTimeout(r, 20));
        }

        const totalTime = ((Date.now() - reqStart) / 1000).toFixed(1);
        console.log(`${TAG} 🎉 INGEST COMPLETE in ${totalTime}s.`);
        
        clearEmbeddingCache(); 

        // لاگ امنیتی (با هندل کردن خطای Enum)
        try {
            await SecurityLogger.logSecurityEvent('KNOWLEDGE_UPLOADED', {
                userId: req.user.userId,
                docId: knowledgeDoc._id,
                duration: totalTime
            });
        } catch(e) {
            // اگر eventType در enum نبود، مهم نیست، فقط لاگ کنسول بده
            console.log(`${TAG} Security log skipped (enum error)`);
        }

        res.json({ success: true, message: 'فایل با موفقیت پردازش شد.', docId: knowledgeDoc._id });

    } catch (error) {
        console.error(`${TAG} 🔥 FATAL ERROR:`, error);
        if (knowledgeDoc && !error.message.includes('E11000')) {
            await KnowledgeDoc.findByIdAndDelete(knowledgeDoc._id);
        }
        res.status(500).json({ success: false, message: 'خطا در پردازش فایل: ' + error.message });
    }
});

// ... بقیه روت‌ها بدون تغییر ...
router.get('/list', requireAuth, canUpload, async (req, res) => {
    try {
        const query = (req.user.role === 'admin' || req.user.role === 'superadmin') ? {} : { 'metadata.uploadedBy': req.user.userId };
        const docs = await KnowledgeDoc.find(query).select('metadata createdAt isActive').sort({ createdAt: -1 }).limit(100);
        res.json({ success: true, docs });
    } catch (error) { res.status(500).json({ message: "Error" }); }
});

router.delete('/:id', requireAuth, canUpload, async (req, res) => {
    try {
        const doc = await KnowledgeDoc.findById(req.params.id);
        if (!doc) return res.status(404).json({ message: "Not found" });
        if (req.user.role !== 'admin' && req.user.role !== 'superadmin' && doc.metadata.uploadedBy.toString() !== req.user.userId) return res.status(403).json({ message: "Forbidden" });
        
        await KnowledgeDoc.findByIdAndDelete(req.params.id);
        try { await deleteKnowledgeItem({ id: req.params.id, grade: doc.metadata.grade, subject: doc.metadata.subject }); } catch(e) {}
        res.json({ success: true, message: "Deleted" });
    } catch(e) { res.status(500).json({ message: "Error" }); }
});

export default router;