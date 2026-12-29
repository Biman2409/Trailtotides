# Trail to Tides

India's adventure platform: treks, rafting, diving and more, with mapped trails, operator
comparison, a fitness Matchmaker and an adventure map. Live at https://www.trailtotides.com.

## Running it

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Secrets live in `.env.local` (not committed).

## Where things are

| Path | What's there |
| --- | --- |
| `src/app/` | Pages and API routes (Next.js 15 App Router) |
| `src/lib/data.ts` | Every adventure: facts, prices, operators, copy |
| `src/lib/trails/` | Built trek trails, one JSON per trek, and the helpers that read them |
| `src/app/map/` | The Adventure Map (Leaflet with MapLibre styles, satellite from Esri) and the 3D "Fly the trail" view (Mapbox GL JS when a token is set) |
| `src/lib/email.ts` | Transactional emails (sent through Resend) |
| `supabase/` | Database schema: `setup.sql` for a fresh project, then `migrations/` in order |
| `scripts/operators/` | The daily crawler for operators' fees, dates and seats (Bikat, Trek The Himalayas), signed as TrailToTidesBot |
| `scripts/` | Trail builder and checks, email images, the hero contour image, image upload |
| `research/` | Trail check reports, and each operator's latest offers (`offers/`) |
| `.github/workflows/` | Trail builds (by hand) and the operator refresh (daily) |

## Trails

Trails are built from OpenStreetMap by `scripts/build-trail.mjs`, using the settings in
`scripts/trek-configs.mjs`. It runs on GitHub (Actions → Build trails), since Overpass isn't
reachable from every machine. After a build, these check the result and write their reports to
`research/`:

```bash
node scripts/check-trails.mjs
node scripts/check-consistency.mjs
node scripts/check-traces.mjs
```

## Deployment

Vercel builds and deploys every push to `master`; other branches get preview deployments.

Environment variables go in the Vercel project (Settings → Environment Variables), and locally
in `.env.local`:

| Variable | Needed for |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Everything that reads or writes data |
| `SUPABASE_SERVICE_ROLE_KEY` | Server routes that write for a user, the admin page, uploads |
| `GEMINI_API_KEY` | Compass.AI (without it, Compass falls back to keyword search) |
| `RESEND_API_KEY` | Sending email |
| `NEXT_PUBLIC_MAPBOX_TOKEN` | Satellite and terrain in "Fly the trail" (optional: falls back to open tiles) |
| `NEXT_PUBLIC_SITE_URL` | Password-reset links sent from the admin page |
| `BOT_SIGNING_KEY` | The operator crawler's signature. The same value goes in GitHub's Actions secrets |

Optional switches: `GEMINI_MODEL` (the first model Compass.AI tries), `COMPASS_AI=off` (keyword
search only), `NEXT_PUBLIC_GOOGLE_AUTH=off` (hides Google sign-in), `NEXT_PUBLIC_GOOGLE_CLIENT_ID`,
`EMAIL_FROM`, `SITE_URL` (address used in email links, defaults to the www site),
`GOOGLE_SITE_VERIFICATION`, `NEXT_PUBLIC_TRIP_ALERTS=on` ("Email me if this changes" on trek pages: run the `trip_watches`
migration and set `CRON_SECRET` first), and `CRON_SECRET` (for the daily alerts job).
