# Deployment Guide

Nandini Opticals runs from a single unified folder (`nandini_opticals/`) serving:

- Customer Storefront: `/`
- Admin Login & Dashboard: `/admin`
- Express REST API: `/api/v1`

## 1. Supabase Setup

1. Apply `supabase/migrations/001_initial_schema.sql`, `002_rls_and_storage.sql`, and `003_clerk_user_auth.sql`.
2. Apply `supabase/seed.sql`.
3. Create your admin user in Supabase Authentication and promote their profile role to `'admin'`:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin-email@example.com';
   ```

## 2. Single-Folder Deployment (Render, Railway, Fly.io, VPS, etc.)

- **Build Command:** `npm install && npm run build`
- **Start Command:** `npm start`
- **Environment Variables** (set in your hosting dashboard or root `.env` from `.env.example`):
  - `NODE_ENV=production`
  - `PORT=5000` (or platform `$PORT`)
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `CLERK_PUBLISHABLE_KEY`
  - `CLERK_SECRET_KEY`
  - `CLERK_JWT_KEY` (optional)
  - `CORS_ORIGINS=https://your-domain.com`
  - `SITE_URL=https://your-domain.com`
  - `WHATSAPP_DIGITS=918142772048`

Note: `server/app.js` serves `dist/` (including `/admin`) and dynamically injects public keys via `/runtime-config.js`, so you only need to deploy this single folder.
