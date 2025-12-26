//server\lib\utils\phoneUtils.js

export function convertToInternational(phone) {
    const phoneStr = String(phone).trim();
    if (!/^\d{10,11}$/.test(phoneStr.replace(/^0/, ''))) {
        throw new Error("شماره موبایل نامعتبر است");
    }
    return phoneStr.startsWith('0') ? '+98' + phoneStr.slice(1) : phoneStr;
}
