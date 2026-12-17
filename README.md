# Pingvite (`pingvite.in`)

Sunlit event discovery, instant ticketing, and invitation design platform tailored for local events across **India and the Middle East**.

## Tech Stack
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, Lucide Icons, Framer Motion, TanStack Query, `qrcode.react`
- **Backend / API:** Vercel Serverless Functions (`/api/*`)
- **Database:** PostgreSQL + Prisma ORM (`prisma/schema.prisma`)

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (optional for local preview—UI includes automatic seed fallback):**
   ```bash
   cp .env.example .env
   ```
   In Supabase, open **Connect > ORMs > Prisma** and copy both strings into `.env`:
   `DATABASE_URL` (transaction pooler, port 6543) and `DIRECT_URL` (session pooler, port 5432).
   For production, add both to the Vercel project's environment variables too.

3. **Generate Prisma client, apply migrations, and seed demo data:**
   ```bash
   npm run db:generate
   npm run db:deploy
   npm run db:seed
   ```

4. **Run locally:**
   ```bash
   npm run dev
   ```

5. **Build for production / Vercel:**
   ```bash
   npm run build
   ```
