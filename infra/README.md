# Infrastructure & Deployment

## Option A: Single-Service Node Deployment (Render / Railway / Fly.io + Neon/Supabase)

1. Provision a free PostgreSQL database on Neon or Supabase and copy its `DATABASE_URL`.
2. Apply schema migrations against your database:
   ```bash
   npx prisma migrate deploy --schema apps/api/prisma/schema.prisma
   ```
3. Configure environment variables (never commit `.env`):
   - `DATABASE_URL`: PostgreSQL connection string
   - `JWT_SECRET`: long random string
   - `NODE_ENV=production`
   - `PORT=4000`
   - `WEB_ORIGIN`: your public origin URL
4. Build and start:
   ```bash
   npm ci
   npm run prisma:generate --workspace=@grant-review/api
   npm run build
   node apps/api/dist/server.js
   ```
   The Express server serves `/api/*` and the compiled Vite SPA from `apps/web/dist/`, and seeds demo data automatically on first boot if the `users` table is empty.

## Option B: Split Frontend (Vercel) + Backend (Render)

1. Deploy `apps/api` using `infra/render.yaml` with `DATABASE_URL`, `JWT_SECRET`, and `WEB_ORIGIN` pointing to your Vercel domain.
2. Deploy `apps/web` to Vercel with `VITE_API_BASE_URL` pointing to your Render API URL.

## Health Check

- `GET /api/health` returns `200 OK` with `{ "ok": true, "timestamp": "..." }`.
