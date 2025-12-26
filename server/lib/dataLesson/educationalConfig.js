// server/lib/data/educationalConfig.js

export const gradesList = [
    // --- مقطع ابتدایی (Elementary) ---
    { value: '1', label: 'اول ابتدایی' },
    { value: '2', label: 'دوم ابتدایی' },
    { value: '3', label: 'سوم ابتدایی' },
    { value: '4', label: 'چهارم ابتدایی' },
    { value: '5', label: 'پنجم ابتدایی' },
    { value: '6', label: 'ششم ابتدایی' },
    
    // --- مقطع متوسطه اول (Lower Secondary) ---
    { value: '7', label: 'هفتم متوسطه' },
    { value: '8', label: 'هشتم متوسطه' },
    { value: '9', label: 'نهم متوسطه' },
    
    // --- مقطع متوسطه دوم (Upper Secondary) ---
    { value: '10', label: 'دهم متوسطه' },
    { value: '11', label: 'یازدهم متوسطه' },
    { value: '12', label: 'دوازدهم متوسطه' }
];

export const subjectsList = [
    // --- دروس مشترک و عمومی ---
    { value: 'math', label: 'ریاضیات', aliases: ['ریاضی', 'حساب', 'هندسه', 'آمار', 'گسسته', 'حسابان'] },
    { value: 'farsi', label: 'ادبیات فارسی', aliases: ['فارسی', 'ادبیات', 'نگارش', 'بخوانیم', 'بنویسیم', 'املا'] },
    { value: 'quran', label: 'آموزش قرآن', aliases: ['قرآن', 'قران'] },
    { value: 'sport', label: 'تربیت بدنی', aliases: ['ورزش'] },

    // --- دروس ابتدایی و متوسطه اول ---
    { value: 'science', label: 'علوم تجربی', aliases: ['علوم', 'آزمایشگاه'] },
    { value: 'social', label: 'مطالعات اجتماعی', aliases: ['اجتماعی', 'مدنی', 'تاریخ', 'جغرافیا'] },
    { value: 'gifts', label: 'هدیه‌های آسمانی', aliases: ['هدیه', 'هدیه ها', 'دینی', 'پیام های آسمان'] },
    { value: 'technology', label: 'کار و فناوری', aliases: ['کاروفناوری', 'کامپیوتر'] },
    { value: 'thinking', label: 'تفکر و پژوهش', aliases: ['تفکر', 'پژوهش'] },

    // --- دروس تخصصی متوسطه دوم ---
    { value: 'physics', label: 'فیزیک', aliases: ['فیزیک'] },
    { value: 'chemistry', label: 'شیمی', aliases: ['شیمی'] },
    { value: 'biology', label: 'زیست‌شناسی', aliases: ['زیست'] },
    { value: 'geology', label: 'زمین‌شناسی', aliases: ['زمین'] },
    { value: 'arabic', label: 'عربی', aliases: ['عربی', 'زبان قرآن'] },
    { value: 'english', label: 'زبان انگلیسی', aliases: ['زبان', 'انگلیسی'] },
    { value: 'logic', label: 'منطق و فلسفه', aliases: ['منطق', 'فلسفه'] },
    { value: 'sociology', label: 'جامعه‌شناسی', aliases: ['جامعه'] },
    { value: 'economy', label: 'اقتصاد', aliases: ['اقتصاد'] },
    { value: 'art', label: 'فرهنگ و هنر', aliases: ['هنر'] }
];

// نگاشت کلمات فارسی به انگلیسی برای هوش مصنوعی (برای تبدیل ورودی کاربر)
export const subjectAliases = subjectsList.reduce((acc, item) => {
    item.aliases.forEach(alias => {
        acc[alias] = item.value;
    });
    return acc;
}, {});

export const difficulties = [
    { value: 'easy', label: 'آسان (مروری)' },
    { value: 'medium', label: 'متوسط (استاندارد)' },
    { value: 'hard', label: 'سخت (تیزهوشان/کنکوری)' }
];