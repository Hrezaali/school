// server/lib/middleware/securityHeaders.js

// تنظیمات امنیتی برای جلوگیری از ReDoS و Stack Overflow
const MAX_DEPTH = 10; // حداکثر عمق نستیگ آبجکت‌ها
const MAX_STRING_LENGTH = 2000; // حداکثر طول رشته برای بررسی Regex

// الگوها را بیرون تعریف می‌کنیم تا یکبار کامپایل شوند (Performance)
const DANGEROUS_NOSQL_PATTERNS = [
  /\$where/i, /\$eq/i, /\$ne/i, /\$gt/i, /\$gte/i,
  /\$lt/i, /\$lte/i, /\$in/i, /\$nin/i, /\$exists/i, /\$regex/i
];

/**
 * ✅ جلوگیری از NoSQL Injection (نسخه بهینه و امن در برابر ReDoS)
 */
export const enforceNoSqlInjection = (req, res, next) => {
  
  // تابع بازگشتی داخلی
  const checkPayload = (obj, depth = 0) => {
    // ۱. شرط خروج برای جلوگیری از Stack Overflow
    if (depth > MAX_DEPTH) return; 
    if (!obj || typeof obj !== 'object') return;

    for (let key in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;

      const value = obj[key];

      if (value && typeof value === 'object') {
        // فراخوانی بازگشتی با افزایش عمق
        checkPayload(value, depth + 1);
      } else if (typeof value === 'string') {
        
        // ۲. جلوگیری از ReDoS: رشته‌های خیلی طولانی را چک نکن (یا ترانکیت کن)
        // دستورات تزریق معمولا کوتاه هستند، متن کتاب نیستند!
        if (value.length > MAX_STRING_LENGTH) continue;

        for (let pattern of DANGEROUS_NOSQL_PATTERNS) {
          if (pattern.test(value)) {
            // ۳. پرتاب خطا برای توقف فوری تمام حلقه‌های بازگشتی
            throw new Error(`Malicious NoSQL Input Detected: ${value.substring(0, 20)}...`);
          }
        }
      }
    }
  };

  try {
    if (req.body) checkPayload(req.body);
    if (req.query) checkPayload(req.query);
    next();
  } catch (err) {
    // اگر خطای امنیتی پیدا شد، اینجا گرفته می‌شود
    import('../utils/securityLogger.js').then(({ SecurityLogger }) => {
      SecurityLogger.logSecurityEvent('NOSQL_INJECTION_ATTEMPT', {
        ip: req.ip,
        endpoint: req.originalUrl,
        error: err.message
      });
    });

    return res.status(400).json({
      success: false,
      message: 'ورودی نامعتبر یا مشکوک شناسایی شد.'
    });
  }
};

/**
 * ✅ بررسی هدرهای درخواست
 */
export const validateRequestHeaders = (req, res, next) => {
  const requiredHeaders = ['user-agent'];

  for (let header of requiredHeaders) {
    if (!req.headers[header]) {
      import('../utils/securityLogger.js').then(({ SecurityLogger }) => {
        SecurityLogger.logSecurityEvent('MISSING_REQUIRED_HEADER', {
          ip: req.ip,
          missingHeader: header,
          endpoint: req.originalUrl
        });
      });

      return res.status(400).json({
        success: false,
        message: 'درخواست نامعتبر: هدر ضروری یافت نشد.'
      });
    }
  }
  next();
};

/**
 * ✅ پاکسازی داده‌های حساس در response
 */
export const sanitizeResponseOutput = (req, res, next) => {
  const originalJson = res.json;

  res.json = function (data) {
    try {
      if (data && typeof data === 'object') {
        const sanitizeObject = (obj, depth = 0) => {
          if (!obj || typeof obj !== 'object') return obj;
          
          // محدودیت عمق برای خروجی هم اعمال می‌شود
          if (depth > MAX_DEPTH) return obj; 

          if (
            obj.constructor?.name === 'model' ||
            obj.constructor?.name === 'ObjectId' ||
            obj.constructor?.name === 'ServerResponse'
          ) {
            return obj;
          }

          const result = Array.isArray(obj) ? [] : {};
          const sensitiveFields = ['password', 'token', '__v', 'internalNotes', 'code', 'jwtSecret'];

          for (const key of Object.keys(obj)) {
            if (sensitiveFields.includes(key)) continue;

            try {
              const value = obj[key];
              if (typeof value === 'object') {
                result[key] = sanitizeObject(value, depth + 1);
              } else {
                result[key] = value;
              }
            } catch (err) {
              continue;
            }
          }
          return result;
        };

        data = sanitizeObject(data);
      }
      return originalJson.call(this, data);
    } catch (err) {
      console.error('❌ sanitizeResponseOutput error:', err);
      return originalJson.call(this, data);
    }
  };

  next();
};

/**
 * ✅ محافظت در برابر XSS (با محدودیت عمق)
 */
export const xssProtection = (req, res, next) => {
  const sanitizeInput = (input) => {
    if (typeof input === 'string') {
      // محدودیت طول برای XSS هم مفید است
      if (input.length > MAX_STRING_LENGTH) return input; 
      return input
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
    }
    return input;
  };

  const sanitizeObject = (obj, depth = 0) => {
    if (depth > MAX_DEPTH) return; // توقف در عمق زیاد
    
    for (let key in obj) {
      if (!Object.prototype.hasOwnProperty.call(obj, key)) continue;
      
      if (typeof obj[key] === 'string') {
        obj[key] = sanitizeInput(obj[key]);
      } else if (typeof obj[key] === 'object' && obj[key] !== null) {
        sanitizeObject(obj[key], depth + 1);
      }
    }
  };

  if (req.body) sanitizeObject(req.body);
  if (req.query) sanitizeObject(req.query);
  next();
};

export default {
  enforceNoSqlInjection,
  validateRequestHeaders,
  sanitizeResponseOutput,
  xssProtection
};