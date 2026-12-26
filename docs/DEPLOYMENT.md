# Deployment Guide

Each application in the monorepo deploys independently:

## 1. Supabase (Database, Auth, Storage, Realtime)

1. Apply `supabase/migrations/001_initial_schema.sql` and `002_rls_and_storage.sql`.
2. Apply `supabase/seed.sql`.
3. Enable Email Confirmation in Supabase Auth settings and add your production Frontend URL and Admin URL to **Authentication -> URL Configuration -> Redirect URLs**.

## 2. Backend (`apps/backend` on Render)

- Root directory: `/` (monorepo root so `@nandini/shared` resolves)
- Build command: `npm install`
- Start command: `npm --workspace=@nandini/backend run start`
- Environment variables:
  - `NODE_ENV=production`
  - `PORT=5000` (or Render `$PORT`)
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `CORS_ORIGINS=https://your-storefront.vercel.app,https://your-admin.vercel.app`
  - `SITE_URL=https://your-storefront.vercel.app`
  - `WHATSAPP_DIGITS=918179103796`

## 3. Customer Frontend (`apps/frontend` on Vercel)

- Build command: `npm run build:frontend`
- Output directory: `apps/frontend/dist`
- Environment variables:
  - `VITE_API_BASE_URL=https://your-backend.onrender.com/api/v1`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_ADMIN_URL=https://your-admin.vercel.app`
  - `VITE_WHATSAPP_DIGITS=918179103796`

## 4. Admin Dashboard (`apps/admin` on Vercel)

- Build command: `npm run build:admin`
- Output directory: `apps/admin/dist`
- Environment variables:
  - `VITE_API_BASE_URL=https://your-backend.onrender.com/api/v1`
  - `VITE_SUPABASE_URL`
  - `VITE_SUPABASE_ANON_KEY`
  - `VITE_STOREFRONT_URL=https://your-storefront.vercel.app`
