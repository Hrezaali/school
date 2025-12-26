// server\lib\utils\fuzzyMatch.js
import { extract } from 'fuzzball';

/**
 * پیدا کردن بهترین تطابق برای ورودی
 * @param {string} input ورودی که باید جستجو شود
 * @param {Array} options لیستی از گزینه‌ها برای جستجو
 * @param {number} threshold حد آستانه برای تطابق
 * @returns {string|null} بهترین تطابق اگر امتیاز از آستانه بالاتر باشد
 */
export async function findBestMatch(input, options, threshold = 70) {
  if (!input || typeof input !== 'string') {
    console.warn('Invalid input provided to findBestMatch');
    return null;
  }

  // استفاده از fuzzball برای جستجوی فازی پیشرفته
  const bestResults = extract(input, options, { 
    limit: 1,
    scorer: extract.default_scorer // استفاده از الگوریتم پیشرفته
  });

  if (!bestResults || bestResults.length === 0) {
    return null;
  }

  const [bestMatch, score] = bestResults[0];

  // برگرداندن بهترین تطابق فقط اگر امتیاز آن از آستانه بالاتر باشد
  return score >= threshold ? bestMatch : null;
}

/**
 * پیدا کردن چندین تطابق برای ورودی
 * @param {string} input ورودی که باید جستجو شود
 * @param {Array} options لیستی از گزینه‌ها برای جستجو
 * @param {number} limit حداکثر تعداد نتایج
 * @param {number} threshold حد آستانه برای تطابق
 * @returns {Array} لیستی از تطابق‌ها و امتیازات آنها
 */
export async function findTopMatches(input, options, limit = 3, threshold = 50) {
  if (!input || typeof input !== 'string') {
    console.warn('Invalid input provided to findTopMatches');
    return [];
  }

  // استفاده از fuzzball برای جستجوی فازی پیشرفته
  const results = extract(input, options, { 
    limit,
    scorer: extract.default_scorer
  });

  return results
    .filter(([_, score]) => score >= threshold)
    .map(([match, score]) => ({ match, score }));
}
