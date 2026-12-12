import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { env, SERVER_ROOT } from './config/env.js';
import { apiLimiter } from './middleware/rateLimiters.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import publicRoutes from './routes/publicRoutes.js';
import adminRoutes from './routes/adminRoutes.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      contentSecurityPolicy: {
        directives: {
          ...helmet.contentSecurityPolicy.getDefaultDirectives(),
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'data:', 'https://fonts.gstatic.com'],
          'frame-src': [
            "'self'",
            'blob:',
            'https://www.youtube-nocookie.com',
            'https://www.youtube.com',
          ],
          'img-src': [
            "'self'",
            'data:',
            'blob:',
            'https://img.youtube.com',
            'https://res.cloudinary.com',
          ],
          'media-src': ["'self'", 'blob:', 'https://res.cloudinary.com'],
          'connect-src': ["'self'", 'blob:', 'https://api.shankhanaadam.com'],
          'worker-src': ["'self'", 'blob:'],
        },
      },
    })
  );

  const defaultProdOrigins = env.isProd
    ? [
        'https://shankhanaadham.com',
        'https://www.shankhanaadham.com',
        'http://shankhanaadham.com',
        'http://www.shankhanaadham.com',
        'https://shankhanaadam.com',
        'https://www.shankhanaadam.com',
        'http://shankhanaadam.com',
        'http://www.shankhanaadam.com',
        'https://api.shankhanaadam.com',
      ]
    : [];

  const allowedOrigins = Array.from(
    new Set([
      ...env.frontendUrl
        .split(',')
        .map((s) => s.trim().replace(/\/+$/, ''))
        .filter(Boolean),
      ...defaultProdOrigins,
    ])
  );

  const corsOptions = {
    origin: (origin, callback) => {
      const normalized = origin ? origin.replace(/\/+$/, '') : '';
      if (!normalized || allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: true,
    optionsSuccessStatus: 204,
  };

  app.use(cors(corsOptions));
  app.options('*', cors(corsOptions));

  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  // Serve ONLY published public gallery uploads (participant photos stay private)
  app.use('/uploads/gallery', express.static(env.galleryUploadsDir));

  app.get('/api/health', (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(dbReady ? 200 : 503).json({
      success: dbReady,
      status: dbReady ? 'ok' : 'degraded',
      dbConnected: dbReady,
      environment: env.nodeEnv,
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', apiLimiter);
  app.use('/api', publicRoutes);
  app.use('/api/admin', adminRoutes);

  // Serve built React frontend when packaged inside server's public/ directory (all-in-one Node deployment)
  const publicDir = path.join(SERVER_ROOT, 'public');
  const indexHtmlPath = path.join(publicDir, 'index.html');
  if (fs.existsSync(indexHtmlPath)) {
    app.use(
      express.static(publicDir, {
        maxAge: '7d',
        index: 'index.html',
        setHeaders: (res, filePath) => {
          if (filePath.endsWith('index.html')) {
            res.setHeader('Cache-Control', 'no-cache');
          }
        },
      })
    );
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/uploads')) {
        return next();
      }
      res.setHeader('Cache-Control', 'no-cache');
      return res.sendFile(indexHtmlPath);
    });
  }

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
