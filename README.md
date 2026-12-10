# creatif-exhibition-dashboard
Creatif Technologies Visitor Lead Management System

Exhibition visitor lead registration, one-click WhatsApp brochure dispatch (`creatif_brochure_delivery`), delivery analytics, and Excel-compatible CSV export for **Creatif Technologies Pvt. Ltd.**

## Architecture & Security

- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, Lucide Icons, Recharts.
- **Database & Auth**: Supabase Auth + PostgreSQL (`public.visitor_leads`), preserving existing Row Level Security (RLS) restricted to `dashboardlogin@gmail.com`.
- **Server-Side WhatsApp Integration**: Vercel Serverless Functions under `api/` (`api/send-brochure.ts`, `api/wabotick-webhook.ts`, `api/health.ts`).
  - Caller Supabase JWT is verified server-side and passed to Supabase so existing RLS policies are strictly enforced.
  - WaBotick API tokens and endpoints stay strictly in server-side environment variables and are never exposed to the browser bundle.
  - Lead status transitions to `sent` only upon confirmed upstream API success (`2xx` and non-error payload).
- **Excel-Compatible CSV Export**: Pure TypeScript RFC 4180 CSV generator with UTF-8 BOM, formula-injection sanitization, and Excel text-literal formatting for `+91` numbers (no `xlsx` dependency).

## Local Development Setup

1. Copy `.env.example` to `.env.local` (`.env.local` is ignored by Git):
   ```bash
   cp .env.example .env.local
   ```
2. Fill in your Supabase project values in `.env.local`:
   - `VITE_SUPABASE_URL` / `SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY` / `SUPABASE_ANON_KEY`
3. Configure your WaBotick server variables (in `.env.local` for `vercel dev`, or in Vercel Project Settings for production):
   - `WABOTICK_API_TOKEN` (required, server-side only)
   - `WABOTICK_API_URL=https://app.wabotick.com/api/v1/whatsapp/send/template`
   - `WABOTICK_PHONE_NUMBER_ID=1185738051300105`
   - `WABOTICK_TEMPLATE_ID=482353`
   - `WABOTICK_TEMPLATE_NAME=creatif_brochure_delivery`
4. Run locally:
   - Frontend only: `npm run dev`
   - Full stack (Frontend + `/api/*` serverless functions): `npx vercel dev`

## Existing Table Schema (`public.visitor_leads`)

The dashboard maps directly to the existing `public.visitor_leads` columns without altering tables or RLS policies:
- `id`
- `visitor_name`
- `visitor_details` (nullable `TEXT`)
- `mobile_number`
- `company_name`
- `consent_given`
- `whatsapp_status` (`pending` | `sent` | `delivered` | `read` | `failed`)
- `whatsapp_message_id`
- `whatsapp_error`
- `created_at`
- `whatsapp_sent_at`
- `whatsapp_delivered_at`
