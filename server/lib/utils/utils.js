// --- توابع کار با اعداد ---
//server\lib\utils\utils.js
/**
 * تبدیل اعداد به حروف فارسی
 * @param {string | number} num - عدد ورودی
 * @returns {string} - عدد به حروف فارسی
 */
export function numberToWords(num) {
    const parsed = parseNumber(String(num));
    if (parsed === '' || isNaN(Number(parsed))) return '';
    
    const number = Number(parsed);
    if (number === 0) return 'صفر';
    if (number < 0) return 'منفی ' + numberToWords(Math.abs(number));
    
    const units = ['', 'یک', 'دو', 'سه', 'چهار', 'پنج', 'شش', 'هفت', 'هشت', 'نه'];
    const teens = ['ده', 'یازده', 'دوازده', 'سیزده', 'چهارده', 'پانزده', 'شانزده', 'هفده', 'هجده', 'نوزده'];
    const tens = ['', '', 'بیست', 'سی', 'چهل', 'پنجاه', 'شصت', 'هفتاد', 'هشتاد', 'نود'];
    const hundreds = ['', 'صد', 'دویست', 'سیصد', 'چهارصد', 'پانصد', 'ششصد', 'هفتصد', 'هشتصد', 'نهصد'];
    const scales = ['', 'هزار', 'میلیون', 'میلیارد'];
    
    function convertThreeDigits(n) {
        let result = '';
        const hundred = Math.floor(n / 100);
        const remainder = n % 100;
        
        if (hundred > 0) {
            result += hundreds[hundred] + ' و ';
        }
        
        if (remainder > 0) {
            if (remainder < 10) {
                result += units[remainder];
            } else if (remainder < 20) {
                result += teens[remainder - 10];
            } else {
                const ten = Math.floor(remainder / 10);
                const unit = remainder % 10;
                result += tens[ten];
                if (unit > 0) {
                    result += ' و ' + units[unit];
                }
            }
        }
        
        return result.replace(/ و $/, '');
    }
    
    let result = '';
    let scaleIndex = 0;
    let tempNumber = number;
    
    while (tempNumber > 0) {
        const threeDigits = tempNumber % 1000;
        if (threeDigits > 0) {
            let part = convertThreeDigits(threeDigits);
            if (scaleIndex > 0) {
                part += ' ' + scales[scaleIndex];
            }
            result = part + (result ? ' و ' + result : '');
        }
        tempNumber = Math.floor(tempNumber / 1000);
        scaleIndex++;
    }
    
    return result;
}

/**
 * تبدیل ارقام فارسی و عربی به انگلیسی
 */
export function toEnglishDigits(str) {
    if (str === null || str === undefined) return '';
    const persian = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    const arabic = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
    return String(str)
        .replace(/[۰-۹]/g, d => persian.indexOf(d))
        .replace(/[٠-٩]/g, d => arabic.indexOf(d));
}

/**
 * تبدیل ارقام انگلیسی به فارسی
 */
export function toPersianDigits(str) {
    if (str === null || str === undefined) return '';
    const persianDigitsMap = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
    return String(str).replace(/\d/g, (d) => persianDigitsMap[parseInt(d)]);
}

/**
 * تبدیل رشته به عدد خالص
 */
export function parseNumber(value) {
    if (value === null || value === undefined) return '';
    const englishValue = toEnglishDigits(String(value));
    return englishValue.replace(/[^0-9.-]+/g, '');
}

/**
 * فرمت عدد با جداکننده هزارگان
 */
export function formatNumberWithCommas(value) {
    const rawNumericString = parseNumber(String(value));
    if (rawNumericString === '' || isNaN(Number(rawNumericString))) {
        return toPersianDigits(String(value));
    }
    const num = Number(rawNumericString);
    return toPersianDigits(num.toLocaleString('en-US'));
}

/**
 * فرمت عدد (مترادف formatNumberWithCommas)
 */
export function formatNumber(value) {
    return formatNumberWithCommas(value);
}

/**
 * فرمت قیمت
 */
export function formatPrice(value) {
    const formattedNum = formatNumber(value);
    if (value === 0) return `${toPersianDigits('0')} ریال`;
    return formattedNum ? `${formattedNum} ریال` : '---';
}

// --- توابع کار با تاریخ ---

/**
 * تبدیل تاریخ میلادی به شمسی
 */
export function formatDate(dateString) {
    if (!dateString) return '---';
    try {
        const date = new Date(dateString);
        if (isNaN(date.getTime())) return 'تاریخ نامعتبر';
        
        // پیاده‌سازی ساده تبدیل تاریخ (بدون jalaali-js)
        const gregorianToJalali = (gy, gm, gd) => {
            const g_d_m = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
            let jy = (gy <= 1600) ? 0 : 979;
            gy -= (gy <= 1600) ? 621 : 1600;
            let gy2 = (gm > 2) ? (gy + 1) : gy;
            let days = (365 * gy) + (parseInt((gy2 + 3) / 4)) - (parseInt((gy2 + 99) / 100)) 
                + (parseInt((gy2 + 399) / 400)) - 80 + gd + g_d_m[gm - 1];
            jy += 33 * (parseInt(days / 12053)); 
            days %= 12053;
            jy += 4 * (parseInt(days / 1461));
            days %= 1461;
            jy += parseInt((days - 1) / 365);
            if (days > 365) days = (days - 1) % 365;
            let jm = (days < 186) ? 1 + parseInt(days / 31) : 7 + parseInt((days - 186) / 30);
            let jd = 1 + ((days < 186) ? (days % 31) : ((days - 186) % 30));
            return [jy, jm, jd];
        };
        
        const [jy, jm, jd] = gregorianToJalali(
            date.getFullYear(), 
            date.getMonth() + 1, 
            date.getDate()
        );
        
        return `${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`;
    } catch (error) {
        console.error("Error in formatDate:", error);
        return 'خطا در تاریخ';
    }
}

// --- توابع کمکی متفرقه ---

/**
 * Escape کردن کاراکترهای خاص در regex
 */
export function escapeRegExp(string) {
    if (typeof string !== 'string') return '';
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * نرمال‌سازی URL تصویر
 */
export function normalizeImageUrl(url) {
    if (!url || typeof url !== 'string') return null;
    if (url.startsWith('http')) return url;
    let normalized = url.replace(/\\/g, '/');
    if (!normalized.startsWith('/')) {
        normalized = '/' + normalized;
    }
    return normalized;
}

/**
 * تولید اسلاگ از رشته
 */
export const generateSlug = (str) => {
    if (!str) return '';
    return str
        .toString()
        .toLowerCase()
        .trim()
        .replace(/\s+/g, '-')
        .replace(/[^\w\-]+/g, '')
        .replace(/\-\-+/g, '-');
};


/**
 * یک رشته را با تبدیل کاراکترهای عربی به فارسی و حذف فواصل اضافی، نرمال‌سازی می‌کند.
 * @param {string} str - رشته ورودی
 * @returns {string} - رشته نرمال‌شده
 */
export function normalizeString(str) {
  if (!str || typeof str !== 'string') return '';
  return str
    .replace(/ي/g, 'ی') // تبدیل ی عربی به فارسی
    .replace(/ك/g, 'ک') // تبدیل ک عربی به فارسی
    .trim();
}

/**
 * تابع cn ساده شده (بدون clsx و tailwind-merge)
 */
export function cn(...classes) {
    return classes.filter(Boolean).join(' ');
}

/**
 * جستجوی فازی ساده شده (بدون fuzzball)
 */
export function findBestMatch(input, options, threshold = 70) {
    if (!input || !options || options.length === 0) return null;
    
    const cleanInput = input.toLowerCase().trim();
    let bestMatch = null;
    let bestScore = 0;
    
    for (const option of options) {
        const cleanOption = option.toLowerCase().trim();
        
        // محاسبه امتیاز ساده
        let score = 0;
        if (cleanOption.includes(cleanInput)) score = 80;
        if (cleanInput.includes(cleanOption)) score = 70;
        if (cleanOption === cleanInput) score = 100;
        
        if (score > bestScore && score >= threshold) {
            bestScore = score;
            bestMatch = option;
        }
    }
    
    return bestMatch;
}