// server\lib\utils\auditLogger.js
import { databaseConfig } from '../../config/database.js';

export class AuditLogger {
  /**
   * ثبت لاگ حسابرسی با جزئیات کامل
   */
  static async logAuditEvent(eventType, user, action, resource, details = {}) {
    try {
      await databaseConfig.connect();
      
      const auditLog = {
        timestamp: new Date(),
        eventType,
        userId: user?._id || user?.userId || null,
        userRole: user?.role || null,
        userPhone: user?.phone ? this.maskPhone(user.phone) : null,
        action,
        resource: resource || '',
        ip: details.ip || 'unknown',
        userAgent: details.userAgent || 'unknown',
        sessionId: details.sessionId || null,
        endpoint: details.endpoint || '',
        method: details.method || 'GET',
        status: details.status || 'success',
        metadata: this.sanitizeMetadata(details.metadata || {}),
        changes: details.changes ? this.sanitizeChanges(details.changes) : null
      };

      const AuditLog = (await import('../../models/AuditLog.js')).default;
      await AuditLog.create(auditLog);

      console.log(`[AUDIT] ${eventType}: ${action} by ${user?.phone || 'unknown'}`);
      
      // استفاده از SecurityLogger به صورت داینامیک
      const { SecurityLogger } = await import('./securityLogger.js');
      await SecurityLogger.logSecurityEvent('AUDIT_LOG_CREATED', {
        eventType,
        userId: user?._id
      });
      
    } catch (error) {
      console.error('Audit logging failed:', error);
      // در صورت خطا، حداقل در کنسول لاگ کنیم
      console.log(`[AUDIT-FALLBACK] ${eventType}: ${action} by ${user?.phone || 'unknown'}`);
    }
  }

  /**
   * لاگ ورود و خروج کاربران
   */
  static async logUserLogin(user, ip, userAgent, sessionId) {
    await this.logAuditEvent(
      'USER_LOGIN',
      user,
      'user_login',
      'auth',
      { ip, userAgent, sessionId, status: 'success' }
    );
  }

  static async logUserLogout(user, ip, sessionId) {
    await this.logAuditEvent(
      'USER_LOGOUT', 
      user,
      'user_logout',
      'auth',
      { ip, sessionId }
    );
  }

  static async logLoginFailure(phone, ip, reason, userAgent) {
    try {
      await databaseConfig.connect();
      
      const auditLog = {
        timestamp: new Date(),
        eventType: 'LOGIN_FAILURE',
        userId: null,
        userRole: null,
        userPhone: this.maskPhone(phone),
        action: 'login_attempt',
        resource: 'auth',
        ip,
        userAgent: userAgent || 'unknown',
        status: 'failure',
        metadata: { reason }
      };

      const AuditLog = (await import('../../models/AuditLog.js')).default;
      await AuditLog.create(auditLog);
      
    } catch (error) {
      console.error('Login failure logging failed:', error);
    }
  }

  /**
   * لاگ فعالیت‌های مالی
   */
  static async logFinancialActivity(user, action, amount, transactionType, details = {}) {
    await this.logAuditEvent(
      'FINANCIAL_ACTIVITY',
      user,
      action,
      'financial',
      {
        ...details,
        metadata: {
          amount,
          currency: 'IRR',
          transactionType,
          ...details.metadata
        }
      }
    );
  }

  /**
   * لاگ تغییرات داده‌ها
   */
  static async logDataChange(user, action, resourceType, resourceId, changes, details = {}) {
    await this.logAuditEvent(
      'DATA_MODIFICATION',
      user,
      action,
      resourceType,
      {
        ...details,
        resource: `${resourceType}/${resourceId}`,
        changes: changes
      }
    );
  }

  /**
   * پاکسازی متادیتا برای جلوگیری از ذخیره داده‌های حساس
   */
  static sanitizeMetadata(metadata) {
    const sanitized = { ...metadata };
    
    const sensitiveFields = [
      'password', 'token', 'code', 'apiKey', 'authorization',
      'cardNumber', 'cvv', 'expiryDate', 'secret', 'jwtSecret'
    ];
    
    sensitiveFields.forEach(field => {
      if (sanitized[field]) {
        sanitized[field] = '***REDACTED***';
      }
    });
    
    return sanitized;
  }

  /**
   * پاکسازی تغییرات برای لاگ
   */
  static sanitizeChanges(changes) {
    if (typeof changes !== 'object') return changes;
    
    const sanitized = Array.isArray(changes) ? [...changes] : { ...changes };
    
    const sensitivePaths = [
      'password', 'token', 'code', 'apiKey',
      'phone', 'email', 'nationalId'
    ];
    
    const sanitizeObject = (obj) => {
      for (let key in obj) {
        if (sensitivePaths.some(path => key.toLowerCase().includes(path))) {
          obj[key] = '***REDACTED***';
        } else if (typeof obj[key] === 'object' && obj[key] !== null) {
          sanitizeObject(obj[key]);
        }
      }
    };
    
    if (Array.isArray(sanitized)) {
      sanitized.forEach(item => {
        if (typeof item === 'object') sanitizeObject(item);
      });
    } else {
      sanitizeObject(sanitized);
    }
    
    return sanitized;
  }

  /**
   * ماسک کردن شماره تلفن
   */
  static maskPhone(phone) {
    if (!phone || phone.length < 7) return phone;
    return phone.slice(0, 4) + '***' + phone.slice(-3);
  }

  /**
   * گرفتن گزارشات حسابرسی
   */
  static async getAuditReport(startDate, endDate, eventTypes = []) {
    try {
      await databaseConfig.connect();
      
      const AuditLog = (await import('../../models/AuditLog.js')).default;
      
      const matchStage = {
        timestamp: {
          $gte: new Date(startDate),
          $lte: new Date(endDate)
        }
      };
      
      if (eventTypes.length > 0) {
        matchStage.eventType = { $in: eventTypes };
      }
      
      const report = await AuditLog.aggregate([
        { $match: matchStage },
        {
          $group: {
            _id: {
              eventType: '$eventType',
              date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }
            },
            count: { $sum: 1 },
            uniqueUsers: { $addToSet: '$userId' }
          }
        },
        {
          $project: {
            eventType: '$_id.eventType',
            date: '$_id.date',
            count: 1,
            uniqueUserCount: { $size: '$uniqueUsers' }
          }
        },
        { $sort: { date: -1, eventType: 1 } }
      ]);
      
      return report;
    } catch (error) {
      console.error('Audit report generation failed:', error);
      throw error;
    }
  }

  /**
   * پاکسازی لاگ‌های قدیمی
   */
  static async cleanupOldAuditLogs(daysToKeep = 90) {
    try {
      await databaseConfig.connect();
      
      const AuditLog = (await import('../../models/AuditLog.js')).default;
      
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);
      
      const result = await AuditLog.deleteMany({
        timestamp: { $lt: cutoffDate }
      });
      
      console.log(`🧹 Cleaned up ${result.deletedCount} old audit logs`);
      
      return result.deletedCount;
    } catch (error) {
      console.error('Error cleaning up old audit logs:', error);
      return 0;
    }
  }
}

export default AuditLogger;