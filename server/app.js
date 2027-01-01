import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { BUSINESS_INFO, resolveCanonicalOrigin } from '../shared/index.js';
import { isClerkConfigured } from './config/clerk.js';
import { env } from './config/env.js';
import { isSupabaseConfigured } from './config/supabase.js';
import { loadSiteSettingsData } from './controllers/publicController.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiV1Routes from './routes/index.js';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  listPublishedProductsForSeo,
  renderSeoHtml,
  resolvePageSeo,
} from './services/seoService.js';
import { getCached } from './utils/cache.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const distIndexPath = path.resolve(__dirname, '../dist/index.html');
const vercelShellPath = path.resolve(__dirname, 'dist-shell.html');
const publicDir = fs.existsSync(distDir) ? distDir : null;

function getHtmlShellPath() {
  if (fs.existsSync(distIndexPath)) return distIndexPath;
  if (fs.existsSync(vercelShellPath)) return vercelShellPath;
  return null;
}

const hasFrontendShell = Boolean(getHtmlShellPath());

const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(compression());

if (env.nodeEnv !== 'test' && isSupabaseConfigured()) {
  loadSiteSettingsData().catch(() => {});
}

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'self'"],
        formAction: ["'self'", 'https://api.razorpay.com', 'https://*.razorpay.com'],
        scriptSrc: [
          "'self'",
          "'unsafe-inline'",
          "'wasm-unsafe-eval'",
          'blob:',
          'https://cdn.jsdelivr.net',
          'https://www.gstatic.com',
          'https://checkout.razorpay.com',
          'https://*.clerk.accounts.dev',
          'https://*.clerk.com',
          'https://clerk.nandinioptical.com',
          'https://challenges.cloudflare.com',
        ],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
        mediaSrc: ["'self'", 'blob:', 'https:'],
        workerSrc: ["'self'", 'blob:'],
        connectSrc: [
          "'self'",
          'blob:',
          'data:',
          'https://cdn.jsdelivr.net',
          'https://www.gstatic.com',
          'https://storage.googleapis.com',
          'https://*.supabase.co',
          'wss://*.supabase.co',
          'https://*.clerk.accounts.dev',
          'https://*.clerk.com',
          'https://*.clerk.com:*',
          'https://clerk-telemetry.com',
          'https://clerk.nandinioptical.com',
          'https://api.razorpay.com',
          'https://checkout.razorpay.com',
          'https://lumberjack.razorpay.com',
          'https://*.razorpay.com',
        ],
        frameSrc: [
          "'self'",
          'https://api.razorpay.com',
          'https://checkout.razorpay.com',
          'https://*.razorpay.com',
          'https://www.instagram.com',
          'https://www.google.com',
          'https://maps.google.com',
          'https://*.clerk.accounts.dev',
          'https://*.clerk.com',
          'https://clerk.nandinioptical.com',
          'https://challenges.cloudflare.com',
        ],
      },
    },
    crossOriginOpenerPolicy: { policy: 'same-origin-allow-popups' },
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  })
);

app.use((req, res, next) => {
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});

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

const sensitiveLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    error: { code: 'RATE_LIMITED', message: 'Too many requests on this action. Please wait a moment.' },
  },
});

app.use('/api/v1', apiLimiter);
app.use('/api/v1/payments', sensitiveLimiter);
app.use('/api/v1/prescriptions', sensitiveLimiter);
app.use('/api/v1/appointments', sensitiveLimiter);
app.use('/api/v1/contact', sensitiveLimiter);
app.use('/api/v1/reviews', sensitiveLimiter);
app.use('/api/v1/explore-reels', sensitiveLimiter);

app.get('/health', (req, res) => {
  res.json({
    success: true,
    service: 'nandini-opticals-backend',
    supabaseConfigured: isSupabaseConfigured(),
    clerkConfigured: isClerkConfigured(),
    frontendBundled: hasFrontendShell,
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

app.get('/robots.txt', (req, res) => {
  const origin = resolveCanonicalOrigin(env.siteUrl);
  res.type('text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=3600');
  res.send(buildRobotsTxt({ origin }));
});

app.get('/llms.txt', async (req, res) => {
  const origin = resolveCanonicalOrigin(env.siteUrl);
  const [siteData, products] = await Promise.all([
    loadSiteSettingsData().catch(() => ({ settings: {} })),
    listPublishedProductsForSeo(),
  ]);
  const business = { ...BUSINESS_INFO, ...(siteData?.settings?.business || {}) };
  res.type('text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.send(buildLlmsTxt({ origin, business, products }));
});

app.get('/sitemap.xml', async (req, res) => {
  const origin = resolveCanonicalOrigin(env.siteUrl);
  const products = await listPublishedProductsForSeo();
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
  res.send(buildSitemapXml({ origin, products }));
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
}

app.get('*', async (req, res, next) => {
  if (req.path.startsWith('/api')) return next();
  const shellPath = getHtmlShellPath();
  if (!shellPath) return next();

  try {
    const templateHtml = fs.readFileSync(shellPath, 'utf8');
    const seo = await resolvePageSeo({ pathname: req.path, siteUrl: env.siteUrl });
    const html = renderSeoHtml(templateHtml, seo);

    if (seo.noindex || seo.status >= 400) {
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
    } else {
      res.setHeader('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    }

    res.type('text/html; charset=utf-8');
    return res.status(seo.status).send(html);
  } catch {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(shellPath);
  }
});

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
