# Nandini Opticals — Unified Platform

> **25+ Years of Excellence in Eye Care** · Sircilla, Telangana, India · Since 2000  
> Direct WhatsApp Ordering: **+91 8142772048** (`https://wa.me/918142772048`)

## Architecture Overview

Nandini Opticals is structured as a single unified application folder containing the customer storefront, `/admin` portal, and Express API backed by **Supabase** (PostgreSQL, Auth, Storage) and **Clerk** (customer auth):

- `src/`: React + Vite + Tailwind CSS frontend serving both the customer storefront (`/`) and the Admin Login & Dashboard (`/admin`, `/admin/login`).
- `src/ui/`: Shared UI components (`BrandLogo`, `Button`, `Badge`, `Skeleton`, `StarRating`, `EmptyState`).
- `server/`: Express.js REST API (`/api/v1`), health check (`/health`), sitemap (`/sitemap.xml`), runtime config (`/runtime-config.js`), and static production server for `dist/`.
- `shared/`: Shared constants, Zod validation schemas, INR currency/discount helpers, and WhatsApp message builders.
- `tests/`: Node test suite for shared utilities and API guards.
- `supabase/`: PostgreSQL migrations, RLS policies, storage bucket definitions, and initial configuration seed.

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase

1. Create a new Supabase project.
2. Run the migrations in `supabase/migrations/` in the Supabase SQL Editor.
3. Run `supabase/seed.sql` to populate initial categories, lens options, coatings, appointment slots, and configurable settings.
4. Create your admin user in Supabase Authentication, then promote their profile role to `'admin'`:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin-email@example.com';
   ```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in the project root and fill in your Supabase, Clerk, and store settings.

> **Security Note:** Never expose `SUPABASE_SERVICE_ROLE_KEY` or `CLERK_SECRET_KEY` as `VITE_*` variables.

### 4. Run Locally (Development)

```bash
npm run dev
```

- Storefront: `http://localhost:5173/`
- Admin Login & Dashboard: `http://localhost:5173/admin`
- Backend API: `http://localhost:5000/api/v1`

### 5. Build & Run in Production (Single Folder)

```bash
npm run build
npm start
```

Everything is served from one server on `PORT` (default `5000`): `/` for the storefront, `/admin` for admin login & dashboard, and `/api/v1` for the API. See [Deployment Guide](./docs/DEPLOYMENT.md).

### 6. Lint & Test

```bash
npm run lint
npm run test
```
