import express from 'express';
import compression from 'compression';
import cors from 'cors';
import fileUpload from 'express-fileupload';
import cookieParser from 'cookie-parser';
import bodyParser from 'body-parser';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';

import userRoutes from '../routes/userRoutes.js'; 
import adminRoutes from '../routes/adminRoutes.js';

import { notFound, errorHandler } from '../middleware/errormiddleware.js';

function createServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginEmbedderPolicy: false,
  }));

  const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
    message: { message: 'Too many requests from this IP, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: { message: 'Too many authentication attempts, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  const otpLimiter = rateLimit({
    windowMs: 5 * 60 * 1000,
    max: 3,
    message: { message: 'Too many OTP requests, please try again after 5 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
  });

  // Saving a course for offline use fetches many files at once, and a whole campus
  // can share one IP. Files get their own budget so they never lock students out of the app.
  const fileLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 600,
    message: { message: 'Too many file downloads from this network, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
  });
  const isFileDownload = (req) => ['GET', 'HEAD'].includes(req.method) && /^\/api\/[^/]+\/users\/resources\/[^/]+/.test(req.path);

  // CORS runs before the limiters so browsers can read a 429 instead of an opaque network error
  const corsOptions = {
    origin: process.env.NODE_ENV === 'production' 
      ? process.env.FRONTEND_URL || true 
      : true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
  };
  app.use(cors(corsOptions));

  // Apply general rate limiting to all requests
  app.use((req, res, next) => (isFileDownload(req) ? fileLimiter : generalLimiter)(req, res, next));

  // Compress JSON and other responses (gzip) to reduce payload over the wire
  app.use(compression());

  // Middleware setup
  app.use(express.json({ limit: '10mb' })); // Parse JSON request bodies
  app.use(express.urlencoded({ extended: true })); // Parse URL-encoded request bodies
  app.use(cookieParser()); // Parse cookies
  
  app.use(bodyParser.json());
  app.use(fileUpload({
    limits: {
      fileSize: 50 * 1024 * 1024, // 50MB max per file to keep uploads realistic on poor networks
    },
    abortOnLimit: true,
  }));
  
  const apiVersion = process.env.API_VERSION || 'v1';

  // Lightweight HTTP caching headers for public, mostly-read endpoints
  app.use((req, res, next) => {
    if (req.method === 'GET') {
      const path = req.path || '';
      const cacheablePrefixes = [
        `/api/${apiVersion}/users/events`,
        `/api/${apiVersion}/users/announcements`,
        `/api/${apiVersion}/users/blogs`,
        `/api/${apiVersion}/users/feed`,
        `/api/${apiVersion}/users/posts`,
      ];

      if (cacheablePrefixes.some((prefix) => path.startsWith(prefix))) {
        res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      } else if (/\/resources\/?$/.test(path)) {
        // Lists revalidate by ETag so uploads and deletes show up at once.
        // Individual files set their own long-lived header in getTelFile.
        res.setHeader('Cache-Control', 'no-cache');
      }
    }
    next();
  });

  app.use(`/api/${apiVersion}/users/auth`, authLimiter);
  app.use(`/api/${apiVersion}/users/generate-otp`, otpLimiter);
  app.use(`/api/${apiVersion}/users/resend-otp`, otpLimiter);
  app.use(`/api/${apiVersion}/users/verify-otp`, authLimiter);

  app.use(`/api/${apiVersion}/users`, userRoutes);
  app.use(`/api/${apiVersion}/admin`, adminRoutes);

  app.use(notFound);
  app.use(errorHandler);

  app.get('/health', (req, res) => res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() }));
  app.get('/', (req, res) => res.send('Server is ready'));

  return app;
}

export default createServer;
