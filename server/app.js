import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { isClerkConfigured } from './config/clerk.js';
import { env } from './config/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from './config/supabase.js';
import { loadSiteSettingsData } from './controllers/publicController.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiV1Routes from './routes/index.js';
import { getCached } from './utils/cache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const publicDir = fs.existsSync(path.join(distDir, 'index.html')) ? distDir : null;

const app = express();

app.set('trust proxy', 1);
app.use(compression());

if (env.nodeEnv !== 'test' && isSupabaseConfigured()) {
  loadSiteSettingsData().catch(() => {});
}

app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors((req, callback) => {
    const origin = req.header('Origin');
    if (!origin || env.corsOrigins.includes(origin)) {
      return callback(null, { origin: true, credentials: true });
    }
    try {
      const parsedOrigin = new URL(origin);
      const originHost = parsedOrigin.host;
      if (originHost && originHost === req.get('host')) {
        return callback(null, { origin: true, credentials: true });
      }
      if (
        env.nodeEnv !== 'production' &&
        (parsedOrigin.hostname === 'localhost' || parsedOrigin.hostname === '127.0.0.1')
      ) {
        return callback(null, { origin: true, credentials: true });
      }
    } catch {
      // Invalid Origin URL
    }
    return callback(new Error('Origin not allowed by CORS'));
  })
);

app.use(
  express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      if (req.originalUrl?.includes('/payments/razorpay/webhook')) {
        req.rawBody = buf;
      }
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

if (env.nodeEnv !== 'test') {
  app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));
}

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many requests. Please slow down.' },
  },
});

app.use('/api/v1', apiLimiter);

app.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'nandini-opticals-backend',
    supabaseConfigured: isSupabaseConfigured(),
    clerkConfigured: isClerkConfigured(),
    frontendBundled: Boolean(publicDir),
    timestamp: new Date().toISOString(),
  });
});

app.get('/runtime-config.js', (req, res) => {
  const cachedSite = getCached('site-settings:all');
  const publicConfig = {
    apiBaseUrl: '/api/v1',
    supabaseUrl:
      env.supabaseUrl && !env.supabaseUrl.includes('your-project-ref') ? env.supabaseUrl : '',
    supabaseAnonKey:
      env.supabaseAnonKey && !env.supabaseAnonKey.includes('your-supabase-anon-key')
        ? env.supabaseAnonKey
        : '',
    clerkPublishableKey:
      env.clerkPublishableKey && !env.clerkPublishableKey.includes('your-clerk-publishable-key')
        ? env.clerkPublishableKey
        : '',
    whatsappDigits: env.whatsappDigits || '918142772048',
    razorpayKeyId:
      env.razorpayKeyId && !env.razorpayKeyId.includes('your-key-id') ? env.razorpayKeyId : '',
    heroImageUrl: cachedSite?.sections?.hero?.content?.heroImageUrl || '',
  };

  res.type('application/javascript');
  res.setHeader('Cache-Control', 'no-store');
  res.send(`window.__NANDINI_CONFIG__ = ${JSON.stringify(publicConfig)};`);
});

app.get('/sitemap.xml', async (req, res) => {
  const fallbackHost = req.get('host') ? `${req.protocol}://${req.get('host')}` : 'http://localhost:5000';
  const baseUrl = (env.siteUrl || fallbackHost).replace(/\/$/, '');
  const staticUrls = ['/', '/products', '/reviews', '/about', '/explore', '/book-eye-test', '/contact'];
  let productUrls = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = getSupabaseAdmin();
      const { data } = await supabase
        .from('products')
        .select('slug, updated_at')
        .eq('is_published', true);
      productUrls = (data || []).map((p) => ({
        loc: `${baseUrl}/products/${p.slug}`,
        lastmod: p.updated_at?.slice(0, 10),
      }));
    } catch {
      // Fallback to static URLs
    }
  }

  const xmlEntries = [
    ...staticUrls.map((u) => `<url><loc>${baseUrl}${u}</loc></url>`),
    ...productUrls.map(
      (p) => `<url><loc>${p.loc}</loc>${p.lastmod ? `<lastmod>${p.lastmod}</lastmod>` : ''}</url>`
    ),
  ].join('');

  res.header('Content-Type', 'application/xml');
  res.send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${xmlEntries}</urlset>`);
});

app.use('/api/v1', apiV1Routes);
app.use('/api', notFoundHandler);

if (publicDir) {
  app.use(
    express.static(publicDir, {
      index: false,
      setHeaders: (res, filePath) => {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        } else {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        }
      },
    })
  );
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(path.join(publicDir, 'index.html'));
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
