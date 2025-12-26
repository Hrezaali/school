// server\config\security.js
export const securityConfig = {
  // تنظیمات OTP
  otp: {
    expirationMinutes: 5,
    maxAttempts: 5,
    resendCooldownMinutes: 2,
    maxSendsPerHour: 3
  },
  
  // تنظیمات Rate Limiting
  rateLimit: {
    windowMs: 15 * 60 * 1000,
    maxAttempts: 100,
    otpMaxAttempts: 3
  },
  
  // تنظیمات JWT
  jwt: {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    issuer: 'realestate-backend',
    audience: 'realestate-users'
  },
  
  // تنظیمات امنیتی عمومی
  security: {
    maxRequestBodySize: '10mb',
    allowedOrigins: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
    helmetConfig: {
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'"],
          scriptSrc: ["'self'"],
          imgSrc: ["'self'", "data:", "https:"],
          connectSrc: ["'self'"]
        }
      },
      crossOriginEmbedderPolicy: false
    }
  },
  
  // تنظیمات دیتابیس
  database: {
    maxPoolSize: 50,
    serverSelectionTimeoutMS: 5000,
    socketTimeoutMS: 45000
  }
};