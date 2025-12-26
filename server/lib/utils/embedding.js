// server/lib/utils/embedding.js

import { pipeline, env } from '@xenova/transformers';
import path from 'path';
import fs from 'fs';

const TAG = '[AI-EMBEDDING]';

// ✅ تنظیم مسیر مدل‌ها برای محیط‌های کانتینری (Liara/Docker)
// اگر متغیر محیطی ست شده باشد از آن استفاده می‌کند، وگرنه در پوشه پروژه می‌سازد
const MODELS_DIR = process.env.AI_MODELS_DIR || path.join(process.cwd(), 'dataLesson', 'models');

console.log(`${TAG} 🧠 AI Models Configuration Path: ${MODELS_DIR}`);

// اطمینان از وجود دایرکتوری و دسترسی نوشتن
try {
    if (!fs.existsSync(MODELS_DIR)) {
        console.log(`${TAG} 📁 Creating models directory...`);
        fs.mkdirSync(MODELS_DIR, { recursive: true });
    }
    // تست دسترسی نوشتن
    fs.accessSync(MODELS_DIR, fs.constants.W_OK);
} catch (err) {
    console.error(`${TAG} ❌ CRITICAL FILE SYSTEM ERROR: Cannot write to models dir!`, err.message);
    // در لیارا باید از دیسک‌های مانت شده استفاده کنید اگر فضای روت فقط خواندنی است
}

// تنظیمات کتابخانه Transformers
env.cacheDir = MODELS_DIR; 
env.allowLocalModels = true;
env.useBrowserCache = false; 

let extractor = null;

export async function generateEmbedding(text) {
    if (!text || typeof text !== 'string' || text.trim().length === 0) {
        console.warn(`${TAG} ⚠️ Empty text provided for embedding.`);
        return [];
    }

    try {
        if (!extractor) {
            console.log(`${TAG} ⏳ Loading Feature Extraction Model (Xenova/all-MiniLM-L6-v2)...`);
            extractor = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2');
            console.log(`${TAG} ✅ Model Loaded Successfully.`);
        }

        const output = await extractor(text, { pooling: 'mean', normalize: true });
        
        // تبدیل Tensor به آرایه معمولی
        const embedding = Array.from(output.data);
        
         console.log(`${TAG} 🔢 Generated embedding vector (Dim: ${embedding.length})`);
        return embedding;

    } catch (error) {
        console.error(`${TAG} 🔥 Generation Error:`, error);
        throw new Error('AI Model Failed');
    }
}

export function clearEmbeddingCache() {
    if (extractor) {
        console.log(`${TAG} 🧹 Clearing model from memory (GC attempt).`);
        extractor = null; 
        if (typeof global.gc === 'function') {
             global.gc(); 
        }
    }
}