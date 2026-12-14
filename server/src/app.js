import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import driveRoutes from './routes/driveRoutes.js';
import dbRoutes from './routes/dbRoutes.js';
import { isDbConfigured } from './config/db.js';
import { apiLimiter, isTrustedOrigin } from './middleware/security.js';

export function createApp({ production = false } = {}) {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.RENDER === 'true') app.set('trust proxy', 1);

  app.use(helmet({
    contentSecurityPolicy: production ? {
      directives: {
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", 'https://fonts.googleapis.com'],
        styleSrcAttr: ["'unsafe-inline'"],
        fontSrc: ["'self'", 'https://fonts.gstatic.com'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        mediaSrc: ["'self'", 'blob:', 'https:'],
        frameSrc: ["'self'", 'https://drive.google.com', 'https://www.google.com', 'https://maps.google.com'],
        connectSrc: ["'self'"],
        upgradeInsecureRequests: null,
      },
    } : false,
    strictTransportSecurity: process.env.RENDER === 'true' ? undefined : false,
  }));
  app.use('/api', cors({
    origin(origin, callback) {
      callback(null, Boolean(origin && isTrustedOrigin(origin)));
    },
    credentials: true,
  }));
  app.use('/api', apiLimiter());
  app.use('/api', express.json({ limit: '5mb' }));
  app.use('/api', cookieParser());

  app.get('/api/health', (_req, res) =>
    res.json({ ok: true, dbConfigured: isDbConfigured() })
  );
  app.use('/api/db', dbRoutes);
  app.use('/api/drive', driveRoutes);

  app.use((err, _req, res, next) => {
    if (res.headersSent) return next(err);
    const isUploadError = err?.name === 'MulterError';
    const status = err?.type === 'entity.too.large' || err?.code === 'LIMIT_FILE_SIZE'
      ? 413
      : isUploadError ? 400
        : Number.isInteger(err?.status) && err.status >= 400 && err.status <= 599
          ? err.status : err?.code === 'DB_NOT_CONFIGURED' ? 503 : 500;
    if (status >= 500) console.error('[server error]', err?.code || err?.name || 'unknown');
    res.status(status).json({
      ok: false,
      message: status >= 500 ? 'Internal server error' : 'Invalid request',
      messageBn: status === 413 ? 'ফাইল বা অনুরোধের আকার বেশি।' : 'অনুরোধটি সম্পন্ন করা যায়নি।',
    });
  });

  return app;
}

export default createApp;
