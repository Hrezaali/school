// server/lib/utils/securityLogger.js

import { databaseConfig } from '../../config/database.js';

const TAG = '[SEC-LOGGER]';

export class SecurityLogger {
  static async logSecurityEvent(eventType, details = {}) {
    // اجرا به صورت Fire-and-Forget (منتظر نمی‌مانیم تا درخواست اصلی کند نشود)
    setImmediate(async () => {
        try {
            // اطمینان از اتصال دیتابیس (ممکن است هنوز وصل نشده باشد)
            if (databaseConfig.getConnectionStatus && !databaseConfig.getConnectionStatus().isConnected) {
                 await databaseConfig.connect();
            }

            const AuditLog = (await import('../../models/AuditLog.js')).default;

            const logEntry = {
                timestamp: new Date(),
                eventType,
                severity: this.getSeverity(eventType),
                details: this.sanitizeDetails(details),
                ip: this.normalizeIp(details.ip),
                userAgent: this.truncateUserAgent(details.userAgent),
                userId: details.userId || null,
                sessionId: details.sessionId || null,
                endpoint: details.endpoint || '',
                method: details.method || 'POST',
            };

            await AuditLog.create(logEntry);
            
            // چاپ در کنسول برای دیباگ زنده در لیارا
            console.log(`${TAG} 🛡️ ${eventType} logged. Severity: ${logEntry.severity}`);

        } catch (error) {
            // اگر لاگ کردن خطا داد، نباید کل سیستم بخوابد
            console.error(`${TAG} ❌ Logging Failed:`, error.message);
        }
    });
  }

  static getSeverity(eventType) {
    const critical = ['NOSQL_INJECTION_ATTEMPT', 'UNAUTHORIZED_ACCESS_ATTEMPT', 'JWT_SECRET_MISSING'];
    const high = ['LOGIN_FAILURE', 'OTP_BRUTE_FORCE', 'INVALID_API_KEY', 'EXAM_TIME_VIOLATION'];
    const medium = ['RATE_LIMIT_EXCEEDED', 'AI_CHAT_ERROR', 'INVALID_AUTH_TOKEN'];
    
    if (critical.includes(eventType)) return 'CRITICAL';
    if (high.includes(eventType)) return 'HIGH';
    if (medium.includes(eventType)) return 'MEDIUM';
    return 'LOW';
  }

  static sanitizeDetails(details) {
    if (!details) return {};
    const sanitized = { ...details };
    const sensitiveFields = ['password', 'token', 'code', 'otp', 'apiKey', 'authorization', 'jwtSecret', 'cookie'];
    
    for (const key in sanitized) {
        if (sensitiveFields.some(s => key.toLowerCase().includes(s))) {
            sanitized[key] = '***REDACTED***';
        }
        // کوتاه کردن متن‌های خیلی طولانی
        if (typeof sanitized[key] === 'string' && sanitized[key].length > 1000) {
            sanitized[key] = sanitized[key].substring(0, 1000) + '... (Truncated)';
        }
    }
    return sanitized;
  }

  static normalizeIp(ip) {
    if (!ip) return 'unknown';
    if (ip === '::1') return '127.0.0.1';
    if (ip.startsWith('::ffff:')) return ip.substring(7);
    return String(ip);
  }

  static truncateUserAgent(ua) {
    return ua ? ua.substring(0, 250) : 'unknown';
  }

  // شورتکات‌ها
  static async logLoginFailure(identifier, ip, reason) { 
      await this.logSecurityEvent('LOGIN_FAILURE', { identifier, ip, reason }); 
  }
  static async logOtpVerified(phone, ip, userId) { 
      await this.logSecurityEvent('OTP_VERIFIED', { phone, ip, userId }); 
  }
}

export default SecurityLogger;