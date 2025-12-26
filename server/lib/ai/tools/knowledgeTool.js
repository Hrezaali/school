// server/lib/ai/tools/knowledgeTool.js

import { getKnowledgeTable } from '../../utils/vectorStore.js';
import { generateEmbedding, clearEmbeddingCache } from '../../utils/embedding.js';
import { SecurityLogger } from '../../utils/securityLogger.js';

const TAG = '[RAG-TOOL]';

// =========================
// تنظیمات جستجو (حساسیت تنظیم شد)
// =========================
// در LanceDB، فاصله کمتر = شباهت بیشتر.
// برای مدل MiniLM، معمولاً فاصله‌های زیر 1.0 معتبر هستند.
// ما عدد را روی 1.2 می‌گذاریم تا "همه چیز" را قبول کند و فیلترینگ را به هوش مصنوعی بسپارد.
const DEFAULT_DISTANCE_THRESHOLD =8; 
const DEFAULT_LIMIT = 30; // تعداد نتایج بیشتر برای شانس بالاتر

function mergeResults(results) {
  const map = new Map();

  for (const r of results) {
    const sourceKey = r.source || 'unknown';
    if (!map.has(sourceKey)) {
      map.set(sourceKey, {
        source: r.source,
        title: r.title || 'بدون عنوان',
        texts: [r.text],
        min_distance: r._distance,
      });
    } else {
      const existing = map.get(sourceKey);
      // جلوگیری از تکرار
      if (!existing.texts.includes(r.text)) {
          existing.texts.push(r.text);
      }
      if (r._distance < existing.min_distance) {
        existing.min_distance = r._distance;
      }
    }
  }

  return Array.from(map.values()).map(item => ({
    source: item.source,
    title: item.title,
    text: item.texts.join('\n...\n'),
    distance: item.min_distance
  }));
}

export async function searchKnowledgeBase({ query, grade, subject, limit = DEFAULT_LIMIT }) {
  console.log(`${TAG} 🔎 Searching: "${query}" | Context: G=${grade}, S=${subject}`);

  try {
    if (!grade || !subject) {
      console.warn(`${TAG} ⚠️ Missing filters. Search aborted.`);
      return { context: null, citations: [] };
    }

    const table = await getKnowledgeTable();
    if (!table) {
        console.warn(`${TAG} ⚠️ Knowledge Table not ready.`);
        return { context: null, citations: [] };
    }

    const queryVector = await generateEmbedding(query);
    const filterSQL = `grade = '${grade}' AND subject = '${subject}'`;

    const rawResults = await table
      .search(queryVector)
      .where(filterSQL)
      .limit(limit)
      .execute();

    console.log(`${TAG} 📊 Found ${rawResults.length} raw vectors.`);

    if (rawResults.length === 0) {
      return { context: null, citations: [] };
    }

    // لاگ فاصله برای دیباگ دقیق
    if (rawResults.length > 0) {
        console.log(`${TAG} 📏 Top result distance: ${rawResults[0]._distance}`);
    }

    // فیلتر با آستانه جدید (1.2)
    const validResults = rawResults.filter(r => r._distance <= DEFAULT_DISTANCE_THRESHOLD);
    
    if (validResults.length === 0) {
        console.log(`${TAG} 📉 All results filtered out (Threshold: ${DEFAULT_DISTANCE_THRESHOLD}).`);
        return { context: null, citations: [] };
    }

    const merged = mergeResults(validResults);
    const citations = [...new Set(merged.map(m => m.title || m.source))];

    const context = merged
      .sort((a, b) => a.distance - b.distance)
      .map((m, i) => `SOURCE #${i + 1}: ${m.title}\nCONTENT:\n${m.text}`)
      .join('\n\n==============================\n\n');

    return { context, citations };

  } catch (err) {
    console.error(`${TAG} ❌ Search Error:`, err.message);
    return { context: null, citations: [] };
  } finally {
    clearEmbeddingCache();
  }
}

export async function deleteKnowledgeItem({ id, grade, subject }) {
  try {
    const table = await getKnowledgeTable();
    if (!table) return;
    await table.delete(`docId = '${id}'`);
    console.log(`${TAG} 🗑️ Vectors deleted for DocID: ${id}`);
  } catch (err) {
    console.error(`${TAG} ❌ Delete Vectors Error:`, err.message);
  }
}