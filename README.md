# AKP Log Book – Seetha Roadlines

Responsive vehicle-wise route logbook for Seetha Roadlines.

## Included
- Starter fleet numbers 3127, 4757, 4625 and 7543; add unlimited vehicles
- Add, search, edit and delete daily records (Date, Route Name, Driver, Route Boy)
- Export the selected vehicle's records to PDF or Excel-compatible CSV
- One-year retention: browser cleanup on load plus a daily Supabase scheduled cleanup
- Individual staff usernames and 4-digit PINs, with shared cloud logbook data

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
4. In Supabase Authentication settings, turn **off email confirmations** (the app uses usernames rather than real email addresses).
5. Restart the development server, then create a staff username and 4-digit PIN.

Cloud mode uses Supabase Auth. Each staff username is mapped to an internal non-deliverable email address, and the PIN is sent as an Auth password with a fixed application prefix. All authenticated staff accounts share the same fleet and route records. Supabase keeps the login session in the browser, so a normal page refresh should not require signing in again. Anyone who can create an account can access and change the shared logbook; only give access to trusted staff. Do not put a service-role or secret key in this app.

## Deploy on Vercel
Import this repository into Vercel, set the two Supabase environment variables for Production, Preview and Development, and deploy with build command `npm run build` and output directory `dist`.

Without Supabase environment variables, data is saved only in the current browser and does not sync across devices. Each staff member can use their own username and PIN on any device.
