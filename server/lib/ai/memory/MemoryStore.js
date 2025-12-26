// server/lib/ai/memory/MemoryStore.js

import { getVectorStore } from '../../utils/vectorStore.js';
import { generateEmbedding } from '../../utils/embedding.js';

const TABLE_NAME = 'user_memories';
const TAG = '[MEMORY-STORE]';

export class MemoryStore {
    static async addMemory(userId, text, metadata = {}) {
        try {
            const db = await getVectorStore();
            const vector = await generateEmbedding(text);
            
            const data = [{
                vector: vector,
                text: text,
                userId: userId.toString(),
                created_at: Date.now(),
                ...metadata
            }];

            const tableNames = await db.tableNames();
            if (tableNames.includes(TABLE_NAME)) {
                const table = await db.openTable(TABLE_NAME);
                await table.add(data);
            } else {
                await db.createTable(TABLE_NAME, data);
            }
            console.log(`${TAG} 🧠 Stored for User ${userId}: "${text.substring(0, 30)}..."`);
        } catch (error) {
            console.error(`${TAG} ❌ Error adding memory:`, error.message);
        }
    }

    static async searchMemories(userId, query, limit = 3) {
        try {
            const db = await getVectorStore();
            const tableNames = await db.tableNames();
            
            if (!tableNames.includes(TABLE_NAME)) return [];

            const table = await db.openTable(TABLE_NAME);
            const queryVector = await generateEmbedding(query);

            // جستجو و فیلتر بر اساس userId
            const results = await table
                .search(queryVector)
                .where(`userId = '${userId.toString()}'`) // فیلتر امن
                .limit(limit)
                .execute();

            console.log(`${TAG} 🔍 Found ${results.length} memories for query: "${query}"`);
            return results.map(r => r.text);
        } catch (error) {
            console.warn(`${TAG} ⚠️ Search warning:`, error.message);
            return [];
        }
    }
}