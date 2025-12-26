// server/lib/utils/vectorStore.js

import lancedb from 'vectordb';
import path from 'path';
import fs from 'fs';

const TAG = '[VECTOR-STORE]';

const DB_DIR = process.env.LANCEDB_URI || path.join(process.cwd(), 'dataLesson', 'vectors');

console.log(`${TAG} 📂 Storage Path: ${DB_DIR}`);

// اطمینان از وجود دایرکتوری
try {
    if (!fs.existsSync(DB_DIR)) {
        fs.mkdirSync(DB_DIR, { recursive: true });
        console.log(`${TAG} 📁 Directory created.`);
    }
    fs.accessSync(DB_DIR, fs.constants.W_OK);
} catch (err) {
    console.error(`${TAG} ❌ CRITICAL: Write permission denied!`, err.message);
}

// ✅ Singleton Instance
let dbInstance = null;
let connectionPromise = null;

export async function getVectorStore() {
    if (dbInstance) return dbInstance;

    if (connectionPromise) return connectionPromise;

    connectionPromise = (async () => {
        try {
            console.log(`${TAG} 🔄 Connecting to LanceDB...`);
            const db = await lancedb.connect(DB_DIR);
            console.log(`${TAG} ✅ Connected.`);
            dbInstance = db;
            return db;
        } catch (error) {
            console.error(`${TAG} ❌ Connection Failed:`, error);
            connectionPromise = null; // اجازه تلاش مجدد
            throw error;
        }
    })();

    return connectionPromise;
}

export async function getKnowledgeTable() {
    const tableName = 'knowledge_base';
    try {
        const db = await getVectorStore();
        const tables = await db.tableNames();

        if (!tables.includes(tableName)) {
            console.log(`${TAG} 🆕 Creating table: ${tableName}`);
            // ساخت جدول خالی
            // نکته: LanceDB برای ساخت جدول نیاز به نمونه دیتا دارد، اما اینجا هندل می‌کنیم
            // اگر خطایی داد، در اولین Ingest جدول ساخته می‌شود.
            return null; 
        }
        return await db.openTable(tableName);
    } catch (error) {
        console.error(`${TAG} ❌ Error accessing table '${tableName}':`, error.message);
        return null;
    }
}