# AKP Log Book – Seetha Roadlines

Responsive vehicle-wise route logbook for Seetha Roadlines.

## Included
- Starter fleet numbers 3127, 4757, 4625 and 7543; add unlimited vehicles
- Add, search, edit and delete daily records (Date, Route Name, Driver, Route Boy)
- Export the selected vehicle's records to PDF or Excel-compatible CSV
- One-year retention: browser cleanup on load plus a daily Supabase scheduled cleanup
- Supabase account-based cloud sync across devices

## Run locally
Requires Node.js 20+.
```bash
npm install
npm run dev
```

## Enable cloud sync
1. Create a Supabase project.
2. Run `supabase/schema.sql` in the Supabase SQL Editor.
3. Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your environment.
   Use your project URL and Supabase Publishable key for these values.
4. Restart the development server, then create one account and sign in.

Cloud mode uses Supabase Auth and row-level security. Each account can access only its own vehicles and route entries. Supabase keeps the login session in the browser, so a normal page refresh should not require signing in again. Do not put a service-role or secret key in this app.

## Deploy on Vercel
Import this repository into Vercel, set the two Supabase environment variables for Production, Preview and Development, and deploy with build command `npm run build` and output directory `dist`.

Without Supabase environment variables, data is saved only in the current browser and does not sync across devices. For shared business data, sign in with the same account on each device.
