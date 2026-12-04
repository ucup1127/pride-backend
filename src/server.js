import app from './app.js';
import { env } from './config/env.js';
import { info } from './utils/logger.js';

// Vercel serverless: export app sebagai handler
export default app;

// Jalankan HTTP server saat lokal atau non-Vercel (VPS/Docker/Railway)
if (!process.env.VERCEL && (env.NODE_ENV !== 'production' || process.env.START_SERVER === 'true')) {
  app.listen(env.PORT, () => {
    info('Server jalan di http://localhost:' + env.PORT);
    info('   Mode: ' + env.NODE_ENV);
  });
}
