# AKP Log Book – Seetha Roadlines

Responsive vehicle-wise route logbook for Seetha Roadlines.

## Included
- Starter fleet numbers 3127, 4757, 4625 and 7543; add unlimited vehicles
- Add, search, edit and delete daily records (Date, Route Name, Driver, Route Boy)
- Export the selected vehicle's records to PDF or Excel-compatible CSV
- One-year retention: records older than one year are removed when data loads
- Local browser mode plus optional Supabase account-based cloud sync

## Run locally
Requires Node.js 20+.
```bash
npm install
npm run dev
```
Without Supabase configuration, records are saved in this browser's local storage.

## Enable cloud sync
1. Create a project at https://supabase.com.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Copy `.env.example` to `.env.local`.
4. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` to your Supabase project URL and anon/public key.
5. Restart the development server, then create an account or sign in.

Cloud mode uses Supabase Auth and row-level security. Each account can access only its own vehicles and route entries. Never put a service-role key in this app.

## Deploy on Vercel
Import this repository into Vercel, set the two Supabase environment variables, and deploy with build command `npm run build` and output directory `dist`.

Without Supabase setup, data stays in this browser and does not sync across devices. One-year cleanup currently runs when the app loads data; it is not a scheduled server-side purge.
