import { Resend } from 'resend';
import { SITE_URL } from "@/lib/site";
import type { NewsKind, NewsLine } from "@/lib/mates";

const resend = process.env.RESEND_API_KEY 
  ? new Resend(process.env.RESEND_API_KEY) 
  : null;

// Every email goes from hello@trailtotides.com (the domain must be verified in Resend).
// EMAIL_FROM can override it, e.g. for a staging sender.
const FROM = process.env.EMAIL_FROM || 'Trail to Tides <hello@trailtotides.com>';

/** Sign-up: the account can't log in until this link is opened */
export function verificationEmail(link: string, name: string, operator = false) {
  const perks = [
    ['matchmaker', 'Adventure Matchmaker', 'A few questions, and every adventure is scored for your fitness.'],
    ['group', 'Group Match', 'Finds the trip your whole crew can finish. Even that one friend.'],
    ['mates', 'Trail Mates', 'For the people you\'d share your last thepla with.'],
  ];
  const t = operator
    ? { eyebrow: 'Welcome, operator', heading: `Good to have you, ${name}.`, body: 'Confirm your email, then tell us about your trips so travellers can find them.', preheader: 'One tap to confirm your email and open your operator account.' }
    : { eyebrow: 'Welcome aboard', heading: `One tap and you're in, ${name}.`, body: 'Confirm your email and your account is ready. It\'s the easiest climb you\'ll do all year.', preheader: 'One tap to confirm your email. No boots needed.' };
  const small = `The link works once, for 1 hour. If it runs out, just log in and we'll send a fresh one. Didn't sign up? Ignore this email and nothing happens.`;
  return {
    subject: operator ? 'Confirm your email to open your operator account' : 'Confirm your email to start exploring',
    html: layout(t.eyebrow, t.heading,
      `<p class="c-body" style="${P}">${escapeHtml(t.body)}</p>
       ${actionButton(link, 'Verify my email', true)}
       ${operator ? '' : panel('Good things past this point', perks.map(([img, k, d]) => iconRow(`${ASSETS}/icon-${img}.png`, `<b class="c-text" style="color: ${C.text};">${k}</b><br><span style="font-size: 13px;">${d}</span>`)))}`,
      small, { art: operator ? 'operator' : 'welcome', preheader: t.preheader, signoff: true }),
    text: `Hi ${name},\n\n${t.body}\n${link}\n\n${small}\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendVerificationEmail(email: string, link: string, name: string, operator = false) {
  return send({ to: email, ...verificationEmail(link, name, operator) });
}

/**
 * The one button: as wide as everything else in the card, so it lines up on every screen. Outlook on
 * Windows ignores padding on links, so it gets a drawn (VML) button of its own; everyone else gets the
 * styled link, whose whole pill is clickable. The plain-text part of each email carries the link too.
 * `help` adds a way to reach us, for the emails someone can't get into their account without.
 */
function actionButton(link: string, label: string, help = false) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin: 24px 0 0;"><tr><td align="center">
      <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${link}" style="height:52px;v-text-anchor:middle;width:${WIDTH - 2 * SIDE - 2}px;" arcsize="50%" stroke="f" fillcolor="${C.button}"><w:anchorlock/><center style="color:${C.onButton};font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${label}</center></v:roundrect><![endif]-->
      <!--[if !mso]><!--><a href="${link}" style="display: block; padding: 18px 20px; border-radius: 999px; background: ${C.button}; font: 700 16px/16px ${SANS}; color: ${C.onButton}; text-align: center; text-decoration: none; mso-hide: all;">${label}</a><!--<![endif]-->
    </td></tr></table>${help ? `
    <p class="c-muted" style="font: 400 13px/1.6 ${SANS}; color: ${C.muted}; text-align: center; margin: 12px 0 24px;">Button not working? <a href="${SITE_URL}/contact" ${LINK}>Tell us</a></p>` : ''}`;
}

/** Every contact message lands here; replying goes straight back to the sender */
export const CONTACT_INBOX = 'hello@trailtotides.com';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export interface ContactMessage { name: string; email: string; topic?: string; message: string; page?: string }

/** A contact-form message, to our inbox */
function contactEmail(msg: ContactMessage) {
  const topic = msg.topic?.trim();
  return {
    subject: `New message from ${msg.name}${topic ? ` · ${topic}` : ''}`,
    text: `${msg.message}\n\n— ${msg.name} <${msg.email}>${topic ? `\nTopic: ${topic}` : ''}${msg.page ? `\nSent from: ${msg.page}` : ''}`,
    html: layout(`New message${topic ? ` · ${topic}` : ''}`, msg.name,
      `<p class="c-body" style="${P} margin-bottom: 20px;"><a href="mailto:${escapeHtml(msg.email)}" class="c-link" style="color: ${C.link}; font-weight: 700; text-decoration: none;">${escapeHtml(msg.email)}</a></p>
       <div class="c-panel c-text" style="font: 400 15px/1.65 ${SANS}; color: ${C.text}; white-space: pre-wrap; padding: 18px 20px; background: ${C.panel}; border: 1px solid ${C.line}; border-radius: 16px;">${escapeHtml(msg.message)}</div>`,
      `Reply to this email to answer ${escapeHtml(msg.name)} directly.${msg.page ? ` Sent from ${escapeHtml(msg.page)}.` : ''}`,
      { art: 'mail', preheader: msg.message.slice(0, 120) }),
  };
}

export async function sendContactEmail(msg: ContactMessage) {
  return send({ to: CONTACT_INBOX, replyTo: msg.email, ...contactEmail(msg) });
}

/** Forgot password: the link signs them in on the reset page, where they choose a new one */
export function passwordResetEmail(link: string) {
  const small = 'The link works once, for 1 hour. Need another? Ask again from the login page.';
  return {
    subject: 'Reset your Trail to Tides password',
    html: layout('Password reset', 'Lost the trail? Here\'s the way back.',
      `<p class="c-body" style="${P}">Pick a new password and you're straight back in. It happens to the best of us, usually right after a long trek.</p>
       ${actionButton(link, 'Choose a new password', true)}
       ${note('Didn\'t ask for this?', 'Ignore this email. Your password stays as it is, and this link stops working within the&nbsp;hour.')}`,
      small, { art: 'key', preheader: 'Pick a new one within the hour and you\'re straight back in.', signoff: true }),
    text: `Pick a new password and you're straight back in:\n${link}\n\n${small}\n\nDidn't ask for this? Ignore this email: your password stays as it is.\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendPasswordResetEmail(email: string, link: string) {
  return send({ to: email, ...passwordResetEmail(link) });
}

/** After any password change, so it can't happen behind someone's back */
export function passwordChangedEmail() {
  const link = `${SITE_URL}/auth/forgot-password`, body = 'Your new password is working. If you changed it, there\'s nothing left to do. Go and plan something.';
  return {
    subject: 'Your password was changed',
    html: layout('Account safety', 'New password, same you.',
      `<p class="c-body" style="${P} margin-bottom: 24px;">${body}</p>
       ${note('Wasn\'t you?', `<a href="${link}" class="c-link" style="color: ${C.link}; font-weight: 700;">Reset your password</a> right away, then <a href="${SITE_URL}/contact" class="c-link" style="color: ${C.link}; font-weight: 700; white-space: nowrap;">tell us</a>.`)}`,
      'We send this every time a password changes, to keep your account yours.', { art: 'shield', preheader: 'If that was you, all good. If not, act now.', signoff: true }),
    text: `${body}\n\nWasn't you? Reset your password right away: ${link}\nThen tell us: ${SITE_URL}/contact\n\nTrail to Tides · ${SITE_URL}`,
  };
}

/** Never gets in the way of the change itself: a failure is only logged */
export async function sendPasswordChangedEmail(email: string | undefined) {
  if (!email) return;
  const res = await send({ to: email, ...passwordChangedEmail() });
  if ('error' in res) console.error('password changed email:', res.error);
}

/** Settings: a new address only takes effect once this link, sent to it, is confirmed */
export function emailChangeEmail(link: string) {
  const body = 'Someone asked to use this address for their Trail to Tides account. If that was you, confirm it and we\'ll write to you here from now on.';
  const small = 'The link works once, for 1 hour, while you\'re logged in. Didn\'t ask for this? Ignore this email and nothing happens.';
  return {
    subject: 'Confirm your new email address',
    html: layout('New email', 'Moving camp?', `<p class="c-body" style="${P}">${together(body)}</p>${actionButton(link, 'Confirm new email', true)}`,
      small, { art: 'mail', preheader: 'One tap and we\'ll write to you here from now on.', signoff: true }),
    text: `${body}\n${link}\n\n${small}\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendEmailChangeEmail(email: string, link: string) {
  return send({ to: email, ...emailChangeEmail(link) });
}

// ── Account emails: alerts and quote requests ────────────────────────────────

// Built by scripts/build-email-assets.mjs and served from the live site
const ASSETS = `${SITE_URL}/email`;
// The site's own fonts where the mail app loads them (Apple Mail, iOS), close fallbacks elsewhere
/** The card, and the space inside it left and right, in pixels */
const WIDTH = 560, SIDE = 32;
const SANS = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SERIF = "Fraunces, Georgia, 'Times New Roman', serif";
/** The "to" in our name: our script where web fonts load, a slanted serif elsewhere */
const SCRIPT = "italic 600 1.1em/1 Caveat, Georgia, serif";
// White by default (inline, so every mail app gets it); the site's dark theme when the reader's
// mail app is in dark mode (DARK_CSS below). Solid colours, so apps without rgba get them right.
const C = {
  page: '#ffffff', card: '#ffffff', panel: '#f7f4f0', line: '#ebe5de',
  text: '#141210', body: '#4a443e', muted: '#756c62',
  link: '#e04800', orangeTint: '#fff1e9', orangeLine: '#ffd6c2', tides: '#3b82f6',
  // Deeper than our orange, with white text: the one pairing that stays readable whether a mail app
  // leaves the colours alone, darkens the email or flips every colour
  button: '#d14400', onButton: '#ffffff',
};
const D = {
  page: '#0a0a0a', card: '#131110', panel: '#1b1815', line: '#2a2622',
  text: '#ffffff', body: '#b3aca5', muted: '#958d85',
  link: '#ff7d47', orangeTint: '#2a1408', orangeLine: '#4a2210', tides: '#60a5fa',
};
// Each element names its role with a class; dark mode swaps the colours by role. Apple Mail,
// iOS Mail and Outlook follow prefers-color-scheme; Outlook.com marks its dark mode with
// data-ogsc / data-ogsb. Gmail ignores both: its phone apps darken the white version themselves.
const DARK_RULES = `
  .c-page { background: ${D.page} !important; }
  .c-card { background: ${D.card} !important; border-color: ${D.line} !important; }
  .c-panel { background: ${D.panel} !important; border-color: ${D.line} !important; }
  .c-chip { background: ${D.orangeTint} !important; border-color: ${D.orangeLine} !important; }
  .c-rule { border-color: ${D.line} !important; }
  .c-text { color: ${D.text} !important; }
  .c-body { color: ${D.body} !important; }
  .c-muted { color: ${D.muted} !important; }
  .c-link { color: ${D.link} !important; }
  .c-tides { color: ${D.tides} !important; }`;
const DARK_CSS = `@media (prefers-color-scheme: dark) {${DARK_RULES}
}
${DARK_RULES.replace(/\n  \./g, '\n[data-ogsc] .').replace(/\[data-ogsc\] \.(c-page|c-card|c-panel|c-chip)/g, '[data-ogsb] .$1')}`;
const P = `font: 400 16px/1.6 ${SANS}; color: ${C.body}; text-align: center; margin: 0;`;

const LINK = `style="color: ${C.link};" class="c-link"`;

const BOX = `background: ${C.panel}; border: 1px solid ${C.line}; border-radius: 18px;`;

/** A box of rows with hairlines between them, titled if you like */
function panel(title: string, rows: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="c-panel" style="${BOX}">
    ${title ? `<tr><td class="c-muted" style="padding: 20px 20px 2px; font: 700 13px/1.4 ${SANS}; color: ${C.muted};">${title}</td></tr>` : ''}
    ${rows.map((r, i) => `<tr><td style="padding: 0 20px;"><div class="c-rule" style="padding: 14px 0;${i ? ` border-top: 1px solid ${C.line};` : ''}">${r}</div></td></tr>`).join('')}</table>`;
}

/** Something to know, set apart. `text` is HTML. */
function note(title: string, text: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="c-panel" style="${BOX}"><tr>
    <td class="c-body" style="padding: 16px 20px; font: 400 14px/1.6 ${SANS}; color: ${C.body};"><b class="c-text" style="color: ${C.text};">${title}</b><br>${text}</td></tr></table>`;
}

/** Keeps the last two words on one line, so none is left alone */
const together = (html: string) => html.replace(/ (\S{1,12})$/, '&nbsp;$1');

/** What someone else typed, kept to one line */
const clean = (s: string, max: number) => s.replace(/[\s\u0000-\u001f]+/g, ' ').trim().slice(0, max);

export interface EmailFace { name: string; avatarId: number | null }

/** Someone's picture (ours, never one kept elsewhere), their initial, or a heart when we don't say who */
function faceOrHeart(face: EmailFace | null) {
  if (!face || face.avatarId) return picture(face ? `${SITE_URL}/avatars/avatar-${face.avatarId}.png` : `${ASSETS}/icon-heart.png`);
  return `<div class="c-chip" style="width: 46px; height: 46px; border-radius: 50%; background: ${C.orangeTint}; border: 1px solid ${C.orangeLine}; text-align: center; font: 700 18px/46px ${SANS}; color: ${C.link};">${escapeHtml([...face.name][0]?.toUpperCase() ?? '')}</div>`;
}
const picture = (src: string) => `<img src="${src}" width="48" height="48" alt="" style="display: block; width: 48px; height: 48px; border-radius: 50%; border: 0;">`;

/** A picture with a line next to it. Both are HTML. */
const pictureRow = (img: string, html: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="62" valign="middle" style="width: 62px;">${img}</td>
    <td valign="middle" class="c-body" style="font: 400 15px/1.45 ${SANS}; color: ${C.body};">${html}</td></tr></table>`;
const faceRow = (face: EmailFace | null, html: string) => pictureRow(faceOrHeart(face), html);
const iconRow = (src: string, html: string) => pictureRow(picture(src), html);

/** A list of facts: what it is on the left, the answer on the right */
function factRows(rows: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="c-panel" style="${BOX}"><tr><td style="padding: 12px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${rows.map(([k, v]) => `<tr><td valign="top" width="38%" class="c-muted" style="padding: 7px 12px 7px 0; font: 400 14px/1.5 ${SANS}; color: ${C.muted};">${k}</td><td valign="top" class="c-text" style="padding: 7px 0; font: 700 14px/1.5 ${SANS}; color: ${C.text};">${escapeHtml(v)}</td></tr>`).join('')}
  </table></td></tr></table>`;
}

const SUPABASE_PHOTO = '.supabase.co/storage/v1/object/public/';
/** A photo cut to the banner's shape by our image service. Photos kept anywhere else aren't used. */
export function bannerPhoto(url: string | null | undefined, alt: string) {
  if (!url?.startsWith('https://') || !url.includes(SUPABASE_PHOTO)) return undefined;
  return { src: `${url.split('?')[0].replace('/object/public/', '/render/image/public/')}?width=1120&amp;height=480&amp;resize=cover&amp;quality=70`, height: 240, alt };
}

/** Our landscapes, drawn by scripts/build-email-art.mjs */
type Art = 'welcome' | 'operator' | 'key' | 'shield' | 'mail' | 'mates' | 'tent' | 'vote' | 'pack' | 'chat' | 'stamp' | 'heart' | 'comment' | 'fire' | 'flag' | 'story' | 'bell' | 'quote' | 'news';

// Many mail apps (Gmail's among them) darken an email themselves: they recolour text and backgrounds
// and leave pictures alone. So the logo's lettering is real text, and the sign-off is drawn in
// colours that read on white and on black.
const LOGO = `<table role="presentation" align="center" cellpadding="0" cellspacing="0" style="margin: 0 auto;"><tr>
        <td style="padding-right: 10px;"><a href="${SITE_URL}"><img src="${ASSETS}/logo-icon.png" width="32" height="32" alt="" style="display: block; border: 0;"></a></td>
        <td style="font: 900 18px/32px ${SANS}; letter-spacing: -0.02em; white-space: nowrap;"><a href="${SITE_URL}" class="c-text" style="color: ${C.text}; text-decoration: none;">TRAIL <span class="c-muted" style="font: ${SCRIPT}; letter-spacing: 0; padding-right: 3px; color: ${C.muted};">to</span> TIDES</a></td>
      </tr></table>`;
const SIGNOFF = `<div align="center" style="margin-top: 28px; text-align: center;"><img src="${ASSETS}/signoff-any.png" width="107" height="28" alt="See you out there, Team Trail to Tides" class="c-link" style="display: block; margin: 0 auto; border: 0; color: ${C.link}; font: 700 13px/1.4 ${SANS};"></div>`;

/**
 * One look for every email: white, or the website's dark theme when the reader's mail app is in
 * dark mode. The logo, then a card: a picture (someone's photo, or our own landscape with an icon
 * for what the email is about), a serif heading, the body, one button and a handwritten sign-off.
 * The small print sits under the card. Everything shares the same left and right edge. Tables and
 * inline styles, so it holds up in Gmail, Outlook and Apple Mail; with images off it still reads.
 */
function layout(eyebrow: string, heading: string, body: string, footer: string, opts: { banner?: { src: string; height: number; alt: string }; art?: Art; preheader?: string; link?: string; signoff?: boolean } = {}) {
  const b = opts.banner ?? (opts.art ? { src: `${ASSETS}/art-${opts.art}.jpg`, height: 160, alt: '' } : undefined);
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeHtml(heading)}</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700;800;900&family=Caveat:wght@600&family=Fraunces:opsz,wght@9..144,700&display=swap" rel="stylesheet">
<style>
:root { color-scheme: light dark; supported-color-schemes: light dark; }
@media (max-width: 480px) { .card { padding: 26px 20px 28px !important; } .h1 { font-size: 26px !important; } }
${DARK_CSS}
</style></head>
<body class="c-page" style="margin: 0; padding: 0; background: ${C.page}; color: ${C.body}; -webkit-text-size-adjust: 100%;">
${opts.preheader ? `<div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${escapeHtml(opts.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" class="c-page" style="background: ${C.page};"><tr><td align="center" style="padding: 32px 12px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: ${WIDTH}px;">
    <tr><td align="center" style="padding: 0 0 22px;">
      ${LOGO}
    </td></tr>
    <tr><td bgcolor="${C.card}" class="c-card" style="background: ${C.card}; border: 1px solid ${C.line}; border-radius: 24px; overflow: hidden;">
      ${b ? `<div style="line-height: 0; font-size: 0;">${opts.link ? `<a href="${opts.link}">` : ''}<img src="${b.src}" width="560" height="${b.height}" alt="${escapeHtml(b.alt)}" style="display: block; width: 100%; max-width: 560px; height: auto; border: 0; border-radius: 23px 23px 0 0; color: ${C.text}; font: 800 22px/1.3 ${SANS};">${opts.link ? '</a>' : ''}</div>` : ''}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td class="card" style="padding: ${b ? '30px' : '38px'} ${SIDE}px 32px;">
        <p style="font: 700 13px/1 ${SANS}; color: ${C.link}; text-align: center; margin: 0 0 10px;" class="c-link">${escapeHtml(eyebrow)}</p>
        <h1 class="h1 c-text" style="font: 700 30px/1.2 ${SERIF}; color: ${C.text}; text-align: center; margin: 0 0 14px;">${together(escapeHtml(heading))}</h1>
        ${body}
        ${opts.signoff ? SIGNOFF : ''}
      </td></tr></table>
    </td></tr>
    <tr><td align="center" class="c-muted" style="padding: 22px 20px 0; font: 400 13px/1.6 ${SANS}; color: ${C.muted}; text-align: center;">${footer}</td></tr>
    <tr><td align="center" class="c-muted" style="padding: 18px 20px 0; font: 400 12px/1.9 ${SANS}; color: ${C.muted}; text-align: center;">
      ${[['trailtotides.com', SITE_URL], ['Contact', `${SITE_URL}/contact`]].map(([name, url]) => `<a href="${url}" class="c-body" style="color: ${C.body}; text-decoration: none; font-weight: 700;">${name}</a>`).join(' &nbsp;&middot;&nbsp; ')}<br>
      <span style="font: 700 10px/1.8 ${SANS}; letter-spacing: 0.12em; text-transform: uppercase;">&copy; ${new Date().getFullYear()} <span class="c-link" style="color: ${C.link}; font-weight: 800;">TRAIL</span> <span style="font: ${SCRIPT}; letter-spacing: 0; padding-right: 3px; text-transform: none;">to</span> <span class="c-tides" style="color: ${C.tides}; font-weight: 800;">TIDES</span>. <span style="display: inline-block; white-space: nowrap;">Designed for explorers by explorers</span></span>
    </td></tr>
  </table>
</td></tr></table>
</body></html>`;
}
async function send(msg: { to: string | string[]; subject: string; html: string; text: string; replyTo?: string }) {
  if (!resend) return { error: 'Email service not configured' };
  try {
    const { data, error } = await resend.emails.send({ from: FROM, ...msg });
    return error ? { error: error.message } : { success: true, data };
  } catch (err: unknown) {
    return { error: err instanceof Error ? err.message : 'An unknown error occurred' };
  }
}

export interface MateEmail {
  kind: "request" | "invite" | "message";
  /** Their first name */
  hello: string;
  from: string;
  username: string;
  avatarId?: number | null;
  group?: { name: string; code: string };
}

const SETTINGS = `${SITE_URL}/settings#privacy`;
const WHY = `You get this because activity emails are on. <a href="${SETTINGS}" ${LINK}>Turn them off in Settings</a> any time.`;
const whyText = `Turn these emails off in Settings: ${SETTINGS}\n\nTrail to Tides · ${SITE_URL}`;

/** Something from a Trail Mate that's waiting. It says who, never what they wrote. */
export async function sendMateEmail(to: string, m: MateEmail) {
  return send({ to, ...mateEmail(m) });
}

export function mateEmail({ kind, hello, from, username, avatarId = null, group }: MateEmail) {
  const who = clean(from, 60), crew = clean(group?.name ?? "a group", 40);
  const t = {
    request: { art: "mates" as Art, eyebrow: "Trail Mates", subject: `${who} wants to be your Trail Mate`, heading: "Someone wants to share your trail mix.", line: "wants to be your Trail Mate.", more: "Yes or no, it's your call. If it's a no, we won't breathe a word.", label: "See the request", link: `${SITE_URL}/trail-mates` },
    invite: { art: "tent" as Art, eyebrow: "Group Match", subject: `${who} asked you to join ${crew}`, heading: "There's room in the tent.", line: `asked you to join ${crew}.`, more: "See what you're all ready for and vote on where to go. Snorers welcome, at the far end.", label: "See the group", link: `${SITE_URL}/matchmaker/group/${group?.code ?? ""}` },
    message: { art: "chat" as Art, eyebrow: "Chats", subject: `${who} sent you a message`, heading: "You've got mail. The trail kind.", line: "sent you a message.", more: "It's waiting in your chats. Best read with a chai.", label: "Read the message", link: `${SITE_URL}/trail-mates/chat/${encodeURIComponent(username)}` },
  }[kind];
  return {
    subject: t.subject,
    html: layout(t.eyebrow, t.heading, `<p class="c-body" style="${P} margin-bottom: 22px;">${together(escapeHtml(t.more))}</p>
      ${panel('', [faceRow({ name: who, avatarId }, `<b class="c-text" style="color: ${C.text};">${escapeHtml(who)}</b> ${escapeHtml(t.line)}`)])}${actionButton(t.link, t.label)}`,
      WHY, { art: t.art, preheader: t.more, signoff: true }),
    text: `Hi ${clean(hello, 40)},\n\n${who} ${t.line} ${t.more}\n${t.link}\n\n${whyText}`,
  };
}

/** What each kind of news opens with, when it's the only news */
const NEWS_WORDS: Record<NewsKind, { art: Art; eyebrow: string; heading: string; more: string; label: string }> = {
  accepted: { art: "mates", eyebrow: "Trail Mates", heading: "You've got company.", more: "All that's left is to plan something with a view.", label: "Say hello" },
  photo_like: { art: "heart", eyebrow: "Your photo", heading: "Good eye.", more: "The view did half the work. You carried the camera up.", label: "See your photo" },
  review_like: { art: "heart", eyebrow: "Your review", heading: "Well said.", more: "Somewhere, someone is packing better because of you.", label: "See your review" },
  story_like: { art: "story", eyebrow: "Your story", heading: "Your story found a fan.", more: "Good trips end. Good stories get around.", label: "See your story" },
  photo_comment: { art: "comment", eyebrow: "Your photo", heading: "Your photo got someone talking.", more: "Worth a thousand words. They added a few more.", label: "Read the comment" },
  review_comment: { art: "comment", eyebrow: "Your review", heading: "Your review got a reply.", more: "Someone has thoughts about your thoughts.", label: "Read the comment" },
  story_comment: { art: "comment", eyebrow: "Your story", heading: "Someone read to the very end.", more: "And then they had something to say.", label: "Read the comment" },
  moment_comment: { art: "fire", eyebrow: "Campfire", heading: "Word from the Campfire.", more: "Pull up a log and see what they said.", label: "Go to the Campfire" },
  kudos: { art: "fire", eyebrow: "Campfire", heading: "Take a bow.", more: "Carefully, though. Your legs did all the work.", label: "Go to the Campfire" },
  together_ask: { art: "stamp", eyebrow: "Trail Mates", heading: "Your name came up.", more: "Say yes and it goes on both your profiles.", label: "Give your answer" },
  together_yes: { art: "stamp", eyebrow: "Trail Mates", heading: "It's official.", more: "Two witnesses. Nobody can say it didn't happen.", label: "See the stamp" },
  group_join: { art: "tent", eyebrow: "Group Match", heading: "One more for the trail.", more: "More legs, more snacks, more opinions.", label: "See the group" },
  group_pick: { art: "vote", eyebrow: "Group Match", heading: "There's a new contender.", more: "Vote now, or hold your peace on the climb.", label: "Cast your vote" },
  group_trip: { art: "pack", eyebrow: "Group Match", heading: "It's happening.", more: "The plan is set. Time to break in those boots.", label: "See the plan" },
  challenge_ask: { art: "flag", eyebrow: "Challenge", heading: "You've been challenged.", more: "Only bragging rights are at stake. So, everything.", label: "See the challenge" },
  challenge_join: { art: "flag", eyebrow: "Challenge", heading: "Game on.", more: "They're in. May the best boots win.", label: "See the challenge" },
};
/** More than this and the rest wait on the News page */
const MOST_LINES = 5;

export interface NewsEmail { hello: string; lines: NewsLine[]; photo?: { url: string; alt: string } }

/** Likes, comments and the rest: one thing gets a card of its own, several share a short list */
export async function sendNewsEmail(to: string, n: NewsEmail) {
  return send({ to, ...newsEmail(n) });
}

export function newsEmail({ hello, lines, photo }: NewsEmail) {
  const said = (l: NewsLine) => `${clean(l.who, 80)} ${clean(l.text, 200)}`;
  const row = (l: NewsLine) => faceRow(l.face, `<b class="c-text" style="color: ${C.text};">${escapeHtml(clean(l.who, 80))}</b> ${together(escapeHtml(clean(l.text, 200)))}`);
  const [first] = lines, extra = lines.length - 1, headline = said(first).replace(/\. .*$|\.$/, '');
  if (!extra) {
    const w = NEWS_WORDS[first.kind], link = SITE_URL + first.href;
    return {
      subject: headline,
      html: layout(w.eyebrow, w.heading, `<p class="c-body" style="${P} margin-bottom: 22px;">${together(escapeHtml(w.more))}</p>${panel('', [row(first)])}${actionButton(link, w.label)}`,
        WHY, { art: w.art, preheader: w.more, banner: photo && bannerPhoto(photo.url, photo.alt), link, signoff: true }),
      text: `Hi ${clean(hello, 40)},\n\n${said(first)} ${w.more}\n${link}\n\n${whyText}`,
    };
  }
  const shown = lines.slice(0, MOST_LINES), rest = lines.length - shown.length, link = `${SITE_URL}/trail-mates/news`;
  const more = rest ? `And ${rest} more on your News page.` : '';
  return {
    subject: `${headline}, plus ${extra} more`,
    html: layout('While you were away', 'It\'s been busy at base camp.',
      `<p class="c-body" style="${P} margin-bottom: 22px;">You went out of signal. Everyone else didn't.</p>
       ${panel('', shown.map((l) => `<a href="${SITE_URL}${escapeHtml(l.href)}" style="text-decoration: none; color: ${C.body};">${row(l)}</a>`))}
       ${more ? `<p class="c-muted" style="font: 400 14px/1.6 ${SANS}; color: ${C.muted}; text-align: center; margin: 14px 0 0;">${more}</p>` : ''}${actionButton(link, 'Catch up')}`,
      WHY, { art: 'news', preheader: `${lines.length} things happened while you were out of signal.`, signoff: true }),
    text: `Hi ${clean(hello, 40)},\n\nWhile you were away:\n${shown.map((l) => `- ${said(l)}\n  ${SITE_URL}${l.href}`).join('\n')}\n${more ? `${more}\n` : ''}\nCatch up: ${link}\n\n${whyText}`,
  };
}

/** A story someone sent in has been published */
export function storyLiveEmail(s: { hello: string; title: string; slug: string; image: string }) {
  const link = `${SITE_URL}/stories/${encodeURIComponent(s.slug)}`, title = clean(s.title, 120);
  const body = 'We read it, loved it and put it up for everyone. It earned you XP too, so check your Passport for new badges. Autographs are up to you.';
  return {
    subject: `Your story is live: ${title}`,
    html: layout('Your story', 'You\'re published.', `<p class="c-body" style="${P}"><b class="c-text" style="color: ${C.text};">${escapeHtml(title)}</b> is on Trail to Tides. ${body}</p>${actionButton(link, 'See your story')}`,
      'You get this because you sent us this story. Thank you for writing it.', { art: 'story', preheader: 'Go on, send it to the friend who said you wouldn\'t write it.', banner: bannerPhoto(s.image, title), link, signoff: true }),
    text: `Hi ${clean(s.hello, 40)},\n\n${title} is on Trail to Tides. ${body}\n${link}\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendStoryLiveEmail(to: string, s: Parameters<typeof storyLiveEmail>[0]) {
  return send({ to, ...storyLiveEmail(s) });
}

/** To our own inbox when a story comes in, so nobody waits because we didn't look */
export async function sendStoryAlert(s: { title: string; author: string; region: string; words: number }) {
  const link = `${SITE_URL}/admin#stories`, title = clean(s.title, 120), line = `By ${clean(s.author, 100)}, from ${clean(s.region, 100)}. ${s.words} words.`;
  return send({
    to: CONTACT_INBOX,
    subject: `A story is waiting: ${title}`,
    html: layout("Stories", "A new story is in.", `<p class="c-body" style="${P}"><b class="c-text" style="color: ${C.text};">${escapeHtml(title)}</b><br>${escapeHtml(line)}</p>${actionButton(link, "Read it")}`,
      "Sent to the team's inbox for each new story.", { art: "story", link }),
    text: `${title}\n${line}\nRead it: ${link}`,
  });
}

/** To our own inbox when a member reports something. The report itself stays in the admin panel. */
export async function sendReportAlert(r: { what: string; reason: string; urgent: boolean }) {
  const link = `${SITE_URL}/admin`, line = `A member reported ${r.what}. Reason: ${r.reason.toLowerCase()}.`;
  return send({
    to: CONTACT_INBOX,
    subject: `${r.urgent ? "Urgent: a" : "A"} member report is waiting (${r.reason.toLowerCase()})`,
    html: layout("Reports", "A report needs a look.", `<p class="c-body" style="${P}">${escapeHtml(line)} Who it's about and what they wrote are in the admin panel, under Trail Mates.</p>${actionButton(link, "Open the admin panel")}`,
      "Sent to the team's inbox for each new report.", { art: "flag", link }),
    text: `${line}\nOpen the admin panel: ${link}`,
  });
}

export interface AlertItem { name: string; slug: string; line: string }

/** The daily digest: wishlist news and new matches for saved searches, in one email */
export type AlertSearch = { name: string; link: string; items: AlertItem[] };

export async function sendAlertDigest(to: string, name: string, wishlist: AlertItem[], searches: AlertSearch[], trips: AlertItem[] = []) {
  return send({ to, ...alertDigestEmail(name, wishlist, searches, trips) });
}

export function alertDigestEmail(name: string, wishlist: AlertItem[], searches: AlertSearch[], trips: AlertItem[]) {
  const page = (i: AlertItem) => `${SITE_URL}/experiences/${encodeURIComponent(i.slug)}`;
  const row = (i: AlertItem) => `<a href="${page(i)}" class="c-text" style="font: 700 15px/1.4 ${SANS}; color: ${C.text}; text-decoration: none;">${escapeHtml(i.name)}</a><br><span class="c-body" style="font: 400 13px/1.5 ${SANS}; color: ${C.body};">${escapeHtml(i.line)}</span>`;
  const line = (i: AlertItem) => `- ${i.name}: ${i.line} (${page(i)})`;
  const small = (html: string) => `<p class="c-muted" style="font: 400 13px/1.6 ${SANS}; color: ${C.muted}; text-align: center; margin: 12px 0 0;">${html}</p>`;
  const parts: string[] = [], text: string[] = [];
  if (trips.length) {
    const hurry = 'Prices and seats move fast, so check the operator\'s page before you book travel.';
    parts.push(panel('Trips you\'re watching', trips.map(row)) + small(hurry));
    text.push('Trips you\'re watching:', ...trips.map(line), hurry, '');
  }
  if (wishlist.length) {
    parts.push(panel('On your wishlist', wishlist.map(row)));
    text.push('On your wishlist:', ...wishlist.map(line), '');
  }
  for (const s of searches) {
    parts.push(panel(`New for ${escapeHtml(s.name)}`, s.items.map(row)) + small(`<a href="${escapeHtml(s.link)}" ${LINK}>See this search on the map</a>`));
    text.push(`New for ${s.name}:`, ...s.items.map(line), s.link, '');
  }
  const count = wishlist.length + searches.reduce((n, s) => n + s.items.length, 0);
  const settings = `${SITE_URL}/settings`, profile = `${SITE_URL}/profile`;
  return {
    subject: trips.length
      ? `${trips[0].name}: ${trips.length > 1 ? `${trips.length} changes` : 'something changed'} on your watched trips`
      : wishlist.length && !searches.length
      ? `${wishlist[0].name}${wishlist.length > 1 ? ` and ${wishlist.length - 1} more` : ''}: news from your wishlist`
      : `${count} new ${count === 1 ? 'adventure' : 'adventures'} for your saved searches`,
    html: layout('Your alerts', 'The trail has moved a little.', `<p class="c-body" style="${P} margin-bottom: 22px;">Here's what changed since yesterday, ${escapeHtml(clean(name, 40))}.</p>${parts.join('<div style="height: 18px; line-height: 18px; font-size: 0;">&nbsp;</div>')}`,
      `You get this because alerts are on. <a href="${settings}" ${LINK}>Change alerts</a> or <a href="${profile}" ${LINK}>stop watching a trip</a>.`,
      { art: 'bell', preheader: 'What changed on the adventures you\'re keeping an eye on.', signoff: true }),
    text: `${text.join('\n')}\nChange alerts: ${settings}\nStop watching a trip: ${profile}\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export interface QuoteEmail {
  traveller: { name: string; email: string };
  adventure: { name: string; slug: string };
  operators: string[];
  startDate: string;
  flexible: boolean;
  groupSize: number;
  message: string;
}

const quoteFacts = (q: QuoteEmail): [string, string][] => [
  ['Adventure', q.adventure.name],
  ['Starting', `${q.startDate}${q.flexible ? ' (flexible)' : ''}`],
  ['Group size', String(q.groupSize)],
  ['Asked', q.operators.join(', ')],
];

/** To the operators asked (and our inbox, which forwards to operators who aren't on the platform yet) */
export async function sendQuoteRequest(to: string[], q: QuoteEmail) {
  return send({ to, replyTo: q.traveller.email, ...quoteRequestEmail(q) });
}

export function quoteRequestEmail(q: QuoteEmail) {
  const name = clean(q.traveller.name, 60), page = `${SITE_URL}/experiences/${encodeURIComponent(q.adventure.slug)}`;
  return {
    subject: `Quote request: ${q.adventure.name} for ${q.groupSize}, from ${q.startDate}`,
    html: layout('Quote request', `${name} would like a price.`,
      `<p class="c-body" style="${P} margin-bottom: 22px;">Hit reply and it goes straight to them. They're half packed already.</p>${factRows(quoteFacts(q))}
       ${q.message ? `<div style="height: 14px; line-height: 14px; font-size: 0;">&nbsp;</div>${panel('Their message', [`<div class="c-text" style="font: 400 15px/1.65 ${SANS}; color: ${C.text}; white-space: pre-wrap;">${escapeHtml(q.message)}</div>`])}` : ''}`,
      `Reply to this email to answer ${escapeHtml(name)} directly. Sent through Trail to Tides from <a href="${page}" ${LINK}>${escapeHtml(q.adventure.name)}</a>.`,
      { art: 'quote', preheader: `Reply to this email to answer ${name} directly.` }),
    text: `${quoteFacts(q).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${q.message}\n\nReply to this email to answer ${name} directly.`,
  };
}

/** The traveller's copy, so they know what was sent and to whom */
export async function sendQuoteCopy(q: QuoteEmail) {
  return send({ to: q.traveller.email, ...quoteCopyEmail(q) });
}

export function quoteCopyEmail(q: QuoteEmail) {
  const link = `${SITE_URL}/profile`, one = q.operators.length === 1;
  const body = `We've passed it to ${one ? 'the operator' : `${q.operators.length} operators`}. ${one ? 'Their reply comes' : 'Their replies come'} straight to this inbox, so keep an eye out.`;
  return {
    subject: `Your quote request for ${q.adventure.name} is on its way`,
    html: layout('Quote request sent', 'Your request is on the trail.',
      `<p class="c-body" style="${P} margin-bottom: 22px;">${together(body)}</p>${factRows(quoteFacts(q))}${actionButton(link, 'See your requests')}`,
      'You get this because you asked for a quote on Trail to Tides.', { art: 'quote', preheader: body, signoff: true }),
    text: `${body}\n\n${quoteFacts(q).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nSee your requests: ${link}\n\nTrail to Tides · ${SITE_URL}`,
  };
}
