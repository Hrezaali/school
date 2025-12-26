//server\config\smsConfig.js

export const SMS_CONFIG = {
    WSDL_URL: process.env.SMS_WSDL_URL || "http://185.141.171.123/wbs/send.php?wsdl",
    TOKEN: process.env.SMS_TOKEN || "bd9089b7c3f481f4d87b345a880a3997237044cc",
    FROM_NUM: process.env.SMS_FROM_NUMBER || "9810001",
};
