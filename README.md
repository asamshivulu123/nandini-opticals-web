# Nandini Opticals — Monorepo Platform

> **25+ Years of Excellence in Eye Care** · Sircilla, Telangana, India · Since 2000  
> Direct WhatsApp Ordering: **+91 8179103796** (`https://wa.me/918179103796`)

## Architecture Overview

This repository is an **npm workspaces monorepo** containing three independently deployable applications and two shared packages backed by **Supabase** (PostgreSQL, Auth, Storage, Realtime):

- `apps/frontend` (`@nandini/frontend`, port `5173`): Customer-facing optical e-commerce storefront (React, Vite, Tailwind CSS, Framer Motion, Swiper, i18next English/Telugu).
- `apps/backend` (`@nandini/backend`, port `5000`): Express.js REST API (`/api/v1`) handling server-side pricing, stock verification, private prescription storage, WhatsApp enquiry generation, and role-based admin authorization.
- `apps/admin` (`@nandini/admin`, port `5174`): Dedicated Admin Dashboard (React, Vite, Tailwind CSS, Recharts) for managing frames, prices, lens options, order enquiries, private prescriptions, review moderation, appointments, and storefront content.
- `packages/shared` (`@nandini/shared`): Shared constants, Zod validation schemas, INR currency/discount helpers, and WhatsApp message builders.
- `packages/ui` (`@nandini/ui`): Shared brand SVG logo (`BrandLogo` light & dark), buttons, badges, skeletons, star ratings, and empty states.
- `supabase/`: PostgreSQL migrations, RLS policies, storage bucket definitions, and initial configuration seed.

## Quick Start

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Supabase

1. Create a new Supabase project.
2. Run `supabase/migrations/001_initial_schema.sql` and `supabase/migrations/002_rls_and_storage.sql` in the Supabase SQL Editor.
3. Run `supabase/seed.sql` to populate initial categories, lens options, coatings, appointment slots, and configurable settings.
4. Create your admin user in Supabase Authentication, then promote their profile role to `'admin'`:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'your-admin-email@example.com';
   ```

### 3. Configure Environment Variables

Copy `.env.example` to `.env` in each app:
- `apps/backend/.env`
- `apps/frontend/.env`
- `apps/admin/.env`

> **Security Note:** Never place `SUPABASE_SERVICE_ROLE_KEY` in `apps/frontend` or `apps/admin`.

### 4. Run All Apps Concurrently

```bash
npm run dev
```

Or run individually:
- `npm run dev:backend` (http://localhost:5000)
- `npm run dev:frontend` (http://localhost:5173)
- `npm run dev:admin` (http://localhost:5174)

### 5. Build, Lint & Test

```bash
npm run build
npm run lint
npm run test
```

## Documentation

- [API Documentation](./docs/API.md)
- [Database Schema](./docs/DATABASE.md)
- [Deployment Guide](./docs/DEPLOYMENT.md)
- [Design System](./docs/DESIGN_SYSTEM.md)
- [Admin Guide](./docs/ADMIN_GUIDE.md)
