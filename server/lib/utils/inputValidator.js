// server\lib\utils\inputValidator.js

/**
 * کلاس برای اعتبارسنجی ورودی‌های مختلف
 */
export class InputValidator {

  static validatePhone(phone) {
    try {
      if (!phone || typeof phone !== 'string') {
        return { isValid: false, error: 'شماره تلفن الزامی است' };
      }

      const cleaned = phone.trim();
      const phoneRegex = /^09[0-9]{9}$/;
      
      if (!phoneRegex.test(cleaned)) {
        return { isValid: false, error: 'فرمت شماره تلفن معتبر نیست. مثال: 09123456789' };
      }

      return { isValid: true, cleaned };
    } catch (error) {
      return { isValid: false, error: 'خطا در اعتبارسنجی شماره تلفن' };
    }
  }

  static validateOtpCode(code) {
    try {
      if (!code || typeof code !== 'string') {
        return { isValid: false, error: 'کد تایید الزامی است' };
      }

      const cleaned = code.trim();
      const otpRegex = /^\d{6}$/;
      
      if (!otpRegex.test(cleaned)) {
        return { isValid: false, error: 'کد تایید باید ۶ رقم باشد' };
      }

      return { isValid: true, cleaned };
    } catch (error) {
      return { isValid: false, error: 'خطا در اعتبارسنجی کد تایید' };
    }
  }

  static validateEmail(email) {
    try {
      if (!email) return { isValid: true, cleaned: null }; // ایمیل اختیاری

      const cleaned = email.trim().toLowerCase();
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      
      if (!emailRegex.test(cleaned)) {
        return { isValid: false, error: 'فرمت ایمیل معتبر نیست' };
      }

      return { isValid: true, cleaned };
    } catch (error) {
      return { isValid: false, error: 'خطا در اعتبارسنجی ایمیل' };
    }
  }

  static validateName(name, fieldName = 'نام') {
    try {
      if (!name || typeof name !== 'string') {
        return { isValid: false, error: `${fieldName} الزامی است` };
      }

      const cleaned = name.trim();
      
      if (cleaned.length < 2) {
        return { isValid: false, error: `${fieldName} باید حداقل ۲ کاراکتر باشد` };
      }

      if (cleaned.length > 100) {
        return { isValid: false, error: `${fieldName} نمی‌تواند بیش از ۱۰۰ کاراکتر باشد` };
      }

      const dangerousChars = /[<>{}[\]]/;
      if (dangerousChars.test(cleaned)) {
        return { isValid: false, error: `${fieldName} حاوی کاراکترهای غیرمجاز است` };
      }

      return { isValid: true, cleaned };
    } catch (error) {
      return { isValid: false, error: `خطا در اعتبارسنجی ${fieldName}` };
    }
  }

  static validatePrice(price, fieldName = 'قیمت') {
    try {
      if (price === null || price === undefined) {
        return { isValid: true, cleaned: null };
      }

      const num = Number(price);
      
      if (isNaN(num)) {
        return { isValid: false, error: `${fieldName} باید یک عدد معتبر باشد` };
      }

      if (num < 0) {
        return { isValid: false, error: `${fieldName} نمی‌تواند منفی باشد` };
      }

      if (num > 100000000000000) { // 100 تریلیون تومان
        return { isValid: false, error: `${fieldName} بیش از حد مجاز است` };
      }

      return { isValid: true, cleaned: Math.round(num) };
    } catch (error) {
      return { isValid: false, error: `خطا در اعتبارسنجی ${fieldName}` };
    }
  }

  static validateArea(area) {
    try {
      if (area === null || area === undefined) {
        return { isValid: false, error: 'متراژ الزامی است' };
      }

      const num = Number(area);
      
      if (isNaN(num)) {
        return { isValid: false, error: 'متراژ باید عددی معتبر باشد' };
      }

      if (num <= 0) {
        return { isValid: false, error: 'متراژ باید بزرگتر از صفر باشد' };
      }

      if (num > 100000) { // 100,000 متر
        return { isValid: false, error: 'متراژ بیش از حد مجاز است' };
      }

      return { isValid: true, cleaned: Math.round(num) };
    } catch (error) {
      return { isValid: false, error: 'خطا در اعتبارسنجی متراژ' };
    }
  }

  static validateObjectId(id, fieldName = 'شناسه') {
    try {
      if (!id) return { isValid: false, error: `${fieldName} الزامی است` };

      const objectIdRegex = /^[0-9a-fA-F]{24}$/;
      if (!objectIdRegex.test(id)) {
        return { isValid: false, error: `${fieldName} معتبر نیست` };
      }

      return { isValid: true, cleaned: id };
    } catch (error) {
      return { isValid: false, error: `خطا در اعتبارسنجی ${fieldName}` };
    }
  }

  static validateText(text, fieldName = 'متن', maxLength = 1000) {
    try {
      if (!text) return { isValid: true, cleaned: '' };

      if (typeof text !== 'string') {
        return { isValid: false, error: `${fieldName} باید متن باشد` };
      }

      const cleaned = text.trim();
      
      if (cleaned.length > maxLength) {
        return { isValid: false, error: `${fieldName} نمی‌تواند بیش از ${maxLength} کاراکتر باشد` };
      }

      const sanitized = cleaned
        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
        .replace(/<[^>]*>/g, '');

      return { isValid: true, cleaned: sanitized };
    } catch (error) {
      return { isValid: false, error: `خطا در اعتبارسنجی ${fieldName}` };
    }
  }

  static validateArray(arr, fieldName = 'آرایه', maxLength = 100) {
    try {
      if (!arr) return { isValid: true, cleaned: [] };

      if (!Array.isArray(arr)) {
        return { isValid: false, error: `${fieldName} باید یک لیست باشد` };
      }

      if (arr.length > maxLength) {
        return { isValid: false, error: `${fieldName} نمی‌تواند بیش از ${maxLength} آیتم داشته باشد` };
      }

      return { isValid: true, cleaned: arr };
    } catch (error) {
      return { isValid: false, error: `خطا در اعتبارسنجی ${fieldName}` };
    }
  }

  static validateSearchQuery(query, maxLength = 200) {
    try {
      if (!query) return { isValid: true, cleaned: '' };

      const cleaned = query.trim();
      if (cleaned.length > maxLength) {
        return { isValid: false, error: `عبارت جستجو نمی‌تواند بیش از ${maxLength} کاراکتر باشد` };
      }

      const sanitized = cleaned
        .replace(/[${}\\()*+?.[\]^|]/g, '\\$&')
        .substring(0, maxLength);

      return { isValid: true, cleaned: sanitized };
    } catch (error) {
      return { isValid: false, error: 'خطا در اعتبارسنجی عبارت جستجو' };
    }
  }

  static logValidationFailure(ip, endpoint, field, value, error) {
    // ایمپورت داینامیک
    import('./securityLogger.js').then(({ SecurityLogger }) => {
      SecurityLogger.logSecurityEvent('VALIDATION_FAILED', {
        ip,
        endpoint,
        field,
        value: typeof value === 'string' ? value.substring(0, 50) : String(value),
        error
      });
    });
  }
}

/**
 * middleware برای اعتبارسنجی خودکار
 */
export const validateRequestBody = (validationRules) => {
  return async (req, res, next) => {
    const errors = [];
    const sanitizedBody = {};

    for (const [field, rule] of Object.entries(validationRules)) {
      const value = req.body[field];
      let result;

      switch (rule.type) {
        case 'phone': result = InputValidator.validatePhone(value); break;
        case 'otp': result = InputValidator.validateOtpCode(value); break;
        case 'email': result = InputValidator.validateEmail(value); break;
        case 'name': result = InputValidator.validateName(value, rule.fieldName); break;
        case 'price': result = InputValidator.validatePrice(value, rule.fieldName); break;
        case 'area': result = InputValidator.validateArea(value); break;
        case 'text': result = InputValidator.validateText(value, rule.fieldName, rule.maxLength); break;
        case 'array': result = InputValidator.validateArray(value, rule.fieldName, rule.maxLength); break;
        case 'search': result = InputValidator.validateSearchQuery(value, rule.maxLength); break;
        default: result = { isValid: false, error: 'نوع اعتبارسنجی نامشخص' }; break;
      }

      if (!result.isValid) {
        errors.push({ field, error: result.error });
        if (req.ip) {
          InputValidator.logValidationFailure(req.ip, req.originalUrl, field, value, result.error);
        }
      } else {
        sanitizedBody[field] = result.cleaned;
      }
    }

    if (errors.length > 0) {
      return res.status(400).json({ 
        success: false,
        errors 
      });
    }

    req.sanitizedBody = sanitizedBody;
    next();
  };
};

export default InputValidator;