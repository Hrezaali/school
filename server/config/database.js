// // server/config/database.js

// import mongoose from 'mongoose';

// const TAG = '[MONGODB]';

// // متغیرهای وضعیت برای کش کردن اتصال
// let isConnected = false;
// let connectionPromise = null;

// export const databaseConfig = {
//   options: {
//     maxPoolSize: 10, // مدیریت تعداد کانکشن‌ها
//     serverSelectionTimeoutMS: 5000, // تایم‌اوت سریع اگر دیتابیس در دسترس نیست
//     socketTimeoutMS: 45000,
//     bufferCommands: false, // جلوگیری از بافر شدن دستورات در زمان قطعی
//   },

//   connect: async () => {
//     // ۱. اگر متصل هستیم، همان اتصال را برگردان
//     if (isConnected && mongoose.connection.readyState === 1) {
//       return mongoose.connection;
//     }

//     // ۲. اگر پروسه اتصال در جریان است، صبر کن تا تمام شود (جلوگیری از درخواست‌های موازی)
//     if (connectionPromise) {
//       return connectionPromise;
//     }

//     // ۳. شروع پروسه اتصال
//     connectionPromise = (async () => {
//       try {
//         if (!process.env.MONGODB_URI) {
//           throw new Error('MONGODB_URI missing in .env');
//         }

//         console.log(`${TAG} 🔄 Connecting...`);
        
//         // اگر اتصال نصفه و نیمه است، قطع کن
//         if (mongoose.connection.readyState !== 0) {
//           await mongoose.disconnect();
//         }
        
//         await mongoose.connect(process.env.MONGODB_URI, databaseConfig.options);
        
//         isConnected = true;
//         console.log(`${TAG} ✅ Connected successfully.`);

//         return mongoose.connection;
//       } catch (error) {
//         isConnected = false;
//         connectionPromise = null; // ریست کردن برای تلاش مجدد
//         console.error(`${TAG} ❌ Connection Failed:`, error.message);
//         throw error;
//       }
//     })();

//     return connectionPromise;
//   },

//   // متد بستن دستی اتصال
//   disconnect: async () => {
//     if (isConnected) {
//       await mongoose.disconnect();
//       isConnected = false;
//       connectionPromise = null;
//       console.log(`${TAG} 🔌 Disconnected manually.`);
//     }
//   },

//   // چک کردن سلامت دیتابیس (برای روت /health)
//   healthCheck: async () => {
//     try {
//       if (mongoose.connection.readyState !== 1) {
//         return { status: 'disconnected', readyState: mongoose.connection.readyState };
//       }
//       // ارسال پینگ واقعی به دیتابیس
//       await mongoose.connection.db.admin().ping();
//       return { 
//         status: 'healthy', 
//         host: mongoose.connection.host,
//         db: mongoose.connection.name 
//       };
//     } catch (error) {
//       return { status: 'unhealthy', error: error.message };
//     }
//   }
// };

// // --- مدیریت رویدادها ---

// mongoose.connection.on('error', (err) => {
//   console.error(`${TAG} ⚠️ Runtime Error:`, err.message);
//   isConnected = false;
// });

// mongoose.connection.on('disconnected', () => {
//   console.warn(`${TAG} ⚠️ Disconnected unexpectedly.`);
//   isConnected = false;
//   connectionPromise = null;
// });

// // بستن تمیز هنگام خاموش شدن برنامه (Ctrl+C)
// process.on('SIGINT', async () => {
//   await mongoose.disconnect();
//   console.log(`${TAG} 🛑 App terminated. Database connection closed.`);
//   process.exit(0);
// });

// export default databaseConfig;









import mongoose from 'mongoose';

const TAG = '[MONGODB]';

let isConnected = false;
let connectionPromise = null;

export const databaseConfig = {
  options: {
    maxPoolSize: 10,
    serverSelectionTimeoutMS: 15000, // مناسب cloud
    socketTimeoutMS: 45000,
    bufferCommands: false
  },

  connect: async () => {
    if (isConnected && mongoose.connection.readyState === 1) {
      return mongoose.connection;
    }

    if (connectionPromise) {
      return connectionPromise;
    }

    connectionPromise = (async () => {
      if (!process.env.MONGODB_URI) {
        throw new Error('MONGODB_URI is not defined');
      }

      try {
        console.log(`${TAG} 🔄 Connecting...`);

        if (mongoose.connection.readyState !== 0) {
          await mongoose.disconnect();
        }

        await mongoose.connect(process.env.MONGODB_URI, databaseConfig.options);

        isConnected = true;
        console.log(`${TAG} ✅ Connected`);
        return mongoose.connection;
      } catch (err) {
        isConnected = false;
        connectionPromise = null;
        console.error(`${TAG} ❌ Connection failed:`, err.message);
        throw err;
      }
    })();

    return connectionPromise;
  },

  disconnect: async () => {
    if (isConnected) {
      await mongoose.disconnect();
      isConnected = false;
      connectionPromise = null;
      console.log(`${TAG} 🔌 Disconnected`);
    }
  },

  healthCheck: async () => {
    try {
      if (mongoose.connection.readyState !== 1) {
        return { status: 'disconnected' };
      }

      await mongoose.connection.db.admin().ping();
      return {
        status: 'healthy',
        db: mongoose.connection.name,
        host: mongoose.connection.host
      };
    } catch (err) {
      return { status: 'unhealthy', error: err.message };
    }
  }
};

// ---------- Events ----------
mongoose.connection.on('error', err => {
  console.error(`${TAG} ⚠️ Runtime error:`, err.message);
  isConnected = false;
});

mongoose.connection.on('disconnected', () => {
  console.warn(`${TAG} ⚠️ Disconnected`);
  isConnected = false;
  connectionPromise = null;
});

// ---------- Graceful shutdown ----------
process.on('SIGINT', async () => {
  await mongoose.disconnect();
  console.log(`${TAG} 🛑 App terminated, DB closed`);
  process.exit(0);
});
