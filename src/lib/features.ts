// Switches for features that rely on email. The site emails account links (verification, password
// reset), contact messages and reports to our own inbox, and Trail Mates news.
// Turning one back on brings its UI, API and emails back together.

/** "Get quotes" on adventure pages: emails the request to operators and a copy to the traveller */
export const QUOTE_REQUESTS = false;

/** Emails about what other members do: requests, invites, messages, likes, comments and so on. Each member can turn them off in Settings. */
export const MATE_EMAILS = true;

/** The daily digest of wishlist news and saved-search matches, and the settings that control it */
export const EMAIL_ALERTS = false;

/** "Email me if this changes" on trek pages. Set NEXT_PUBLIC_TRIP_ALERTS=on in Vercel once the
 *  trip_watches migration has run and CRON_SECRET is set; until then nothing about it shows */
export const TRIP_ALERTS = process.env.NEXT_PUBLIC_TRIP_ALERTS === "on";
