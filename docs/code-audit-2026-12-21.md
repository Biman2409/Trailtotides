# Code audit, 21 Dec 2026

A pass over the code itself: dead code, duplicated logic, names, and how the API routes deal
with bad input. Earlier audits (site-audit-2026-12-21.md and before) covered SEO, links,
counts, accessibility and phone layout; this one doesn't repeat them.

Started from master at 080abdb2. Five commits (aca80854, e4c66e6a, e4255ca9, e4c25e40, 848c1291),
plus the one that adds this report.

## How it was checked

After the changes, a clean copy of the commit was built for production and every sitemap page
was fetched (198 pages including sign-in pages: all 200). The old addresses redirect (308) with
`?trek=` kept, the removed API routes return 404, and log in answers bad bodies with 400. In
the browser, home, Explore, the map (with `?sort=constructor`, now ignored), an adventure
page, an operator, a destination, Contact, operator sign-up, story submit, Adventurepedia,
Matchmaker and ACE showed no console errors other than Vercel Analytics (which exists only on
Vercel) and no CSP violations. Kedarkantha still shows ₹12,475. The GPX file and the
sitemap (187 addresses) use the www address.

## Before and after

| Check | Before | After |
|---|---|---|
| `npm test` | 83 pass (84 after another session added a test) | 87 pass |
| `tsc --noEmit` | clean | clean |
| `eslint` | clean | clean |
| `npm run build` | passes | passes |
| First-load JS, each page (both built the same way) | | the same or 1 kB smaller on every page |
| Trail consistency (`check-consistency.mjs`) | 55 trails, 0 flagged | 55 trails, 0 flagged |
| Catalogue, ACE and adventure audits | only known items | the same known items |
| Files changed | | 129 files, 418 lines added, 656 removed |

## What was looked at, and what was already fine

- **Unused files:** an import graph from every page, route, layout, the middleware, the
  scripts and the tests. No file in `src/` is unreachable. `leadPricesCompute.ts` is used
  only by the build script and the tests, which is how it should be.
- **Dependencies:** every package in package.json is imported somewhere.
- **Leftovers:** no TODO/FIXME, no `console.log`, no lorem ipsum in `src/`. The `.orchids`
  folder is local only (git-ignored) and can be deleted from disk whenever you like.
- **Database:** every table and RPC the code uses is created by setup.sql or a migration,
  and nothing uses a dropped table.
- **Product names:** Compass.AI, Adventurepedia, Matchmaker and Trail to Tides are spelled the
  same way everywhere.

## Removed

| What | Why |
|---|---|
| `/api/xp/reset` | From the old template; nothing calls it (the profile resets XP through `DELETE /api/xp`) |
| `/api/stories/reactions` | From the old template; nothing calls it, and anyone could overwrite a story's reaction counts or create a public bucket |
| `src/app/guides/offline-maps`, `src/app/trailpedia`, `src/app/trailpedia/offline-maps` | Pages that only redirected. They are now permanent redirects in `next.config.ts`, with `?trek=` kept |
| `supabase/setup_only.sql` | A copy of setup.sql with different line breaks |
| `export` on 47 helpers | Used only inside their own file. Types stay exported |

## Merged

- **One site address.** `https://www.trailtotides.com` was written out in 33 files (as SITE,
  BASE, BASE_URL or inline). It now lives in `src/lib/site.ts`. Email sign-in and reset links
  were the one place using the bare domain (one extra redirect per click); they now use www,
  and `SITE_URL` in the environment can still override them.
- **One Supabase admin client.** 14 server files built their own service-role client. All
  now call `createAdminClient()` from `src/lib/supabase/server.ts`, which is now synchronous
  and doesn't persist a session or refresh tokens on the server.
- **One rupee formatter.** `inr()` in `src/lib/utils.ts` replaces eight copies. It rounds to
  whole rupees, as the operator offer copy already did.

## Fixed

1. **ACE page heading.** Its animated words had margins but no real spaces between them, so
   screen readers and Google read "Knowwhatanadventureasksofyou". It has real spaces now.
2. **Login crashed on a bad request.** A missing or malformed body returned a 500. It is
   now validated (zod) and gets a 400 with a readable message.
3. **Eight more routes** (ace-consent, ace-profile, operator-ratings, reviews, story comments,
   story submit, avatar and photo uploads) threw on a body that wasn't JSON or form data. They
   now return 400.
4. **XP action check.** `action in XP_REWARDS` also accepts inherited names such as
   `constructor` and `toString`. It is now `Object.hasOwn`, and a non-string slug is ignored.
   The map's `?sort=` had the same check.
5. **Page names.** The operator sign-up page heading said "Register your Company" while its
   title and every link say "List your company"; it now says "List your company". The
   forgot-password tab said "Reset your password", the same as the next step; it now says
   "Forgot password", like its heading.
6. **Component names.** Default exports match their files (`ContactClient`, `SubmitClient`)
   or end in Page (`AdventurepediaPage`, `TrekGuidesPage`, `OfflineMapsPage`).
7. **Spelling.** "acclimatization" (3 places) is now "acclimatisation", as in the other 63.
8. **Stale docs.** The README listed an Anthropic key the code never reads and left out Mapbox,
   the Compass switches and Google sign-in; it now lists what the code reads and what each
   one is for. The alerts job said "vercel.json runs it each morning"; it now says it is off
   and how to turn it on. setup.sql's bucket list matches the buckets the code uses.

## Page names

| Page | Menu | Tab title | Heading |
|---|---|---|---|
| / | Home | Trail to Tides | (hero) |
| /explore | Explore | Explore Adventures | Find your next adventure |
| /map | Map | Adventure Map | Adventure map of India and Nepal |
| /matchmaker | Matchmaker | Adventure Matchmaker | Adventures built for your body |
| /operators | Operators | Adventure Operators | The people who take you there |
| /adventurepedia | Learn | Adventurepedia: Guides to Adventure in India | Adventurepedia |
| /destinations | (footer, home) | Trekking Destinations in India & Nepal | Where do you want to go? |
| /stories | (home) | Field Stories | Voices from the Edge |
| /ace | (links) | How ACE™ rates adventures | Know what an adventure asks of you |
| /about, /contact | About, Contact | About Us; Contact Us: Enquiries, Operators & Press | Designed by Explorers for Explorers; Write to us. We write back. |
| /auth/operator-signup | List your company | List your company | List your company |

## For you to decide

1. **Title case or sentence case in tab titles.** Some are Title Case ("Explore Adventures",
   "Adventure Operators", "Field Stories", "My Profile") and some sentence case ("Trek guides",
   "Take your trek offline", "Am I ready?"). Headings are mostly sentence case. I left titles
   alone because they're indexed. Say which style you want and I'll make them all match.
2. **"Learn" vs "Adventurepedia".** The menu says Learn and the page says Adventurepedia.
   That's fine if it's deliberate.
3. **Login says "No account found with that username."** That tells anyone whether a username
   exists. It's friendlier, but a single "Wrong username or password" would give nothing away.
4. **Google Fonts in a fresh build.** Two clean builds failed in `next/font/google` (the
   loader couldn't read Google's reply), even one with the old cache copied in. They passed on
   a retry with a fresh cache. Vercel keeps its own cache, so deploys work, but self-hosting the fonts with
   `next/font/local` would remove the dependency.

## Not changed on purpose

Treks with no operators, shared hero photos, team notes in reviews, the hidden operators, the
thin non-trek data, the dimmed social icons, Bajre Dara's missing GPS: all already decided.
