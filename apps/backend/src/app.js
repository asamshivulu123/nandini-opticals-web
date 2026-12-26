import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { isClerkConfigured } from './config/clerk.js';
import { env } from './config/env.js';
import { getSupabaseAdmin, isSupabaseConfigured } from './config/supabase.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import apiV1Routes from './routes/index.js';

const app = express();

app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || env.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Origin not allowed by CORS'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '1mb' }));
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
    timestamp: new Date().toISOString(),
  });
});

app.get('/sitemap.xml', async (req, res) => {
  const baseUrl = env.siteUrl.replace(/\/$/, '');
  const staticUrls = ['/', '/products', '/reviews', '/about', '/book-eye-test', '/contact'];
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

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
