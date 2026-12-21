# Site audit, 21 Dec 2026

Checked on a local production build of master (e0d769a1).

## What was checked

| Area | How | Result |
|---|---|---|
| Tests, types, lint | `npm test`, `tsc --noEmit`, `eslint` | 83/83 tests pass, no type or lint errors |
| Build | `npm run build` | Passes |
| Every page | Crawl of all 187 sitemap URLs plus every internal link found (195 pages) | No broken internal links, no slow pages, every page has a title, canonical and og:image after fixes |
| Trails | `scripts/check-consistency.mjs` | 55 trails, nothing flagged |
| Catalogue | `scripts/audit-catalogue.ts`, `audit-ace.ts`, `audit-adventures.ts` | ACE gap gate 0 of 3,072 pairs. "Declared vs ACE" mismatches are expected: every page shows `difficultyOf()`, never the raw field |
| Booking links | `scripts/audit-links.ts` | All Bikat links fine. Trek The Himalayas returns 429 to scripts (a bot block, as before) |
| Other outbound links (28) | One GET each | All fine. CDC refuses scripts (403); same pages as before |
| Console | Explore, adventure page, map, Matchmaker, trek guide | Clean apart from Vercel Analytics, which only exists on Vercel |
| Phone layout | 26 pages at 375 px | No sideways scrolling on any |
| Accessibility | Unnamed buttons, links and fields on 8 main pages | None |
| Counts | Every "N adventures / treks / operators" on 20 pages | All agree with the data |
| Map deep link | `/map?a=roopkund` | Works now (was open on 24 Nov) |

## Gaps found and fixed

1. **Similar adventures were in catalogue order.** An adventure page took the first six in its state, so the easy overnight Triund led with a 12-day Hard cycling trip. Both tabs now rank by same activity, then closest grade, then distance.
2. **"Bikat Adventures's".** The map card, booking buttons and compare table now write "Bikat Adventures'" (new `possessive()` in `src/lib/utils.ts`).
3. **Adventurepedia hub carried its whole search index.** About 500 kB of guide text was in every page view. It now loads from `/api/adventurepedia-index` (static) on first search. The page went from 612 kB to 180 kB (114 to 27 kB compressed). Shared `?q=` links still work.
4. **Trek guides had only FAQ structured data.** They now also have Article and BreadcrumbList, matching the breadcrumb shown in the hero.
5. **Log in had no heading in its server HTML.** It only showed "Loading…" until scripts ran. The heading is now in the fallback.
6. **Meta descriptions too long.** /adventurepedia (187 characters), the Camp life guide (175) and /privacy (179) are now under 160.
7. **/adventurepedia/ready had no share image.** It now has the default one.
8. **Reset password page** used the site's default description and could be indexed. It now has its own description and is noindex.
9. **The sign-in pages claimed "exclusive trails, expert advice".** Neither exists. They now say what an account gives you: saved adventures, ACE™ fit and operator comparison.

## Second pass, same day

- **CSP now enforced.** With a listener for policy violations, I went through 17 live pages, the map, the 3D trail, the weather panel and Google sign-in, and found nothing the policy would block. The header is now `Content-Security-Policy` (dev server also allows `eval` for hot reload). Blocked items still post to `/api/csp-report` and show in the Vercel logs as "CSP report:".
- **Custom events are stored.** `track()` now sends each event (name, page path, small properties, nothing about who) to `/api/event`, which adds it to a new `site_events` table (migration `20261221000000_create_site_events.sql`). The admin overview shows 30-day feature use and the top three events. Book clicks stay in `outbound_clicks`. The privacy policy says so (updated 21 December 2026). Until the migration is run in Supabase, events are dropped quietly as before.
- **Operator pages send less.** The calendar gets each trek's name and link once and the dates as short tuples, and only dates that can still be booked. Trek The Himalayas sends about 45 kB of departure data instead of about 283 kB.
- **Trail data:** not open. Gulabi Kantha's summit has been drawn since 26 Nov; Bajre Dara has no GPS recording anywhere and says "Verified GPS data missing" (closed by the owner).

## Still open

- Run `supabase/migrations/20261221000000_create_site_events.sql` in the Supabase SQL editor (the access token in .env.local has expired).
- A deploy that goes live while someone is on the site can make their next page fail to load a script chunk (seen once in this sweep, gone on reload). Vercel's Skew Protection fixes this but needs a paid plan.
