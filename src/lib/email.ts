import { Resend } from 'resend';
import { LIVE_SOCIAL } from './social';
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
    ['Adventure Matchmaker', 'A few questions, and every adventure is scored for your fitness.'],
    ['Group Match', 'Finds the trip your whole crew can finish. Even that one friend.'],
    ['Trail Mates', 'For the people you\'d share your last thepla with.'],
  ];
  const t = operator
    ? { eyebrow: 'Welcome, operator', heading: `Good to have you, ${name}.`, body: 'Confirm your email, then tell us about your trips so travellers can find them.', preheader: 'One tap to confirm your email and open your operator account.' }
    : { eyebrow: 'Welcome aboard', heading: `You're one tap from the trail, ${name}.`, body: 'Confirm your email and your account is ready. Easiest climb you\'ll do all year.', preheader: 'One tap to confirm your email. No boots needed.' };
  const small = `The link works once, for 1 hour. If it runs out, just log in and we'll send a fresh one. Didn't sign up? Ignore this email and nothing happens.`;
  return {
    subject: operator ? 'Confirm your email to open your operator account' : 'Confirm your email to start exploring',
    html: layout(t.eyebrow, t.heading,
      `<p class="c-body" style="${P}">${escapeHtml(t.body)}</p>
       ${actionButton(link, 'Verify my email', true)}
       ${operator ? '' : panel('What\'s waiting for you', perks.map(([k, d]) => `<span class="c-text" style="font: 700 14px/1.4 ${SANS}; color: ${C.text};">${k}</span><br><span class="c-body" style="font: 400 13px/1.5 ${SANS}; color: ${C.body};">${d}</span>`))}`,
      small, { preheader: t.preheader, signoff: true }),
    text: `Hi ${name},\n\n${t.body}\n${link}\n\n${small}\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendVerificationEmail(email: string, link: string, name: string, operator = false) {
  return send({ to: email, ...verificationEmail(link, name, operator) });
}

/**
 * A big pill button that works in every mail app. Outlook on Windows ignores padding on links,
 * so it gets a drawn (VML) button of its own; everyone else gets the styled link, whose whole
 * pill is clickable. The plain-text part of each email carries the link too. `help` adds a way
 * to reach us, for the emails someone can't get into their account without.
 */
function actionButton(link: string, label: string, help = false) {
  const width = 70 + label.length * 10;
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin: 26px 0 ${help ? 14 : 4}px;"><tr><td>
      <!--[if mso]><v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" xmlns:w="urn:schemas-microsoft-com:office:word" href="${link}" style="height:52px;v-text-anchor:middle;width:${width}px;" arcsize="50%" stroke="f" fillcolor="${C.orange}"><w:anchorlock/><center style="color:${C.ink};font-family:Arial,sans-serif;font-size:16px;font-weight:bold;">${label} &rarr;</center></v:roundrect><![endif]-->
      <!--[if !mso]><!--><a href="${link}" style="display: inline-block; padding: 18px 34px; border-radius: 999px; background: ${C.orange}; box-shadow: 0 10px 30px rgba(255, 81, 0, 0.35); font: 700 16px/16px ${SANS}; color: ${C.ink}; text-decoration: none; mso-hide: all;">${label} &rarr;</a><!--<![endif]-->
    </td></tr></table>${help ? `
    <p class="c-muted" style="font: 400 12px/1.7 ${SANS}; color: ${C.muted}; margin: 0 0 26px;">Button not working? <a href="${SITE_URL}/contact" class="c-link" style="color: ${C.link};">Tell us &rarr;</a></p>` : ''}`;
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
      `<p class="c-body" style="${P} margin-bottom: 18px;"><a href="mailto:${escapeHtml(msg.email)}" class="c-link" style="color: ${C.link}; font-weight: 700; text-decoration: none;">${escapeHtml(msg.email)}</a></p>
       <div class="c-panel c-text" style="font: 400 15px/1.65 ${SANS}; color: ${C.text}; white-space: pre-wrap; padding: 18px 20px; background: ${C.panel}; border: 1px solid ${C.line}; border-radius: 16px;">${escapeHtml(msg.message)}</div>`,
      `Reply to this email to answer ${escapeHtml(msg.name)} directly.${msg.page ? ` Sent from ${escapeHtml(msg.page)}.` : ''}`,
      { preheader: msg.message.slice(0, 120) }),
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
       ${note('Didn\'t ask for this?', 'Ignore this email. Your password stays as it is, and this link stops working within the hour.')}`,
      small, { preheader: 'Pick a new one within the hour and you\'re straight back in.', signoff: true }),
    text: `Pick a new password and you're straight back in:\n${link}\n\n${small}\n\nDidn't ask for this? Ignore this email: your password stays as it is.\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendPasswordResetEmail(email: string, link: string) {
  return send({ to: email, ...passwordResetEmail(link) });
}

/** After any password change, so it can't happen behind someone's back */
export function passwordChangedEmail() {
  const link = `${SITE_URL}/auth/forgot-password`, body = 'Your new password works from now on. If you changed it, that\'s all. Back to the good stuff.';
  return {
    subject: 'Your password was changed',
    html: layout('Account safety', 'New password, same you.',
      `<p class="c-body" style="${P} margin-bottom: 22px;">${body}</p>
       ${note('Wasn\'t you?', `<a href="${link}" class="c-link" style="color: ${C.link}; font-weight: 700;">Reset your password</a> right away, then <a href="${SITE_URL}/contact" class="c-link" style="color: ${C.link}; font-weight: 700;">tell us</a>.`)}`,
      'We send this every time a password changes, to keep your account yours.', { preheader: 'If that was you, all good. If not, act now.', signoff: true }),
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
    html: layout('New email', 'Moving camp? Confirm the new address.', `<p class="c-body" style="${P}">${body}</p>${actionButton(link, 'Confirm new email', true)}`,
      small, { preheader: 'One tap and we\'ll write to you here from now on.', signoff: true }),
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
const SANS = "'DM Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";
const SERIF = "Fraunces, Georgia, 'Times New Roman', serif";
// White by default (inline, so every mail app gets it); the site's dark theme when the reader's
// mail app is in dark mode (DARK_CSS below). Solid colours, so apps without rgba get them right.
const C = {
  page: '#ffffff', card: '#ffffff', panel: '#f7f4f0', line: '#ebe5de',
  text: '#141210', body: '#4a443e', muted: '#8a8177',
  orange: '#ff5100', ink: '#1c1814', link: '#e04800', orangeTint: '#fff1e9', orangeLine: '#ffd6c2',
};
const D = {
  page: '#0a0a0a', card: '#131110', panel: '#1b1815', line: '#2a2622',
  text: '#ffffff', body: '#b3aca5', muted: '#7d766f',
  link: '#ff7d47', orangeTint: '#2a1408', orangeLine: '#4a2210',
};
// Each element names its role with a class; dark mode swaps the colours by role. Apple Mail,
// iOS Mail and Outlook follow prefers-color-scheme; Outlook.com marks its dark mode with
// data-ogsc / data-ogsb. Gmail ignores both and always shows the white version.
const DARK_RULES = `
  .c-page { background: ${D.page} !important; }
  .c-card { background: ${D.card} !important; border-color: ${D.line} !important; }
  .c-panel { background: ${D.panel} !important; border-color: ${D.line} !important; }
  .c-note { background: ${D.panel} !important; border-top-color: ${D.line} !important; border-right-color: ${D.line} !important; border-bottom-color: ${D.line} !important; }
  .c-chip { background: ${D.orangeTint} !important; border-color: ${D.orangeLine} !important; }
  .c-rule { border-color: ${D.line} !important; }
  .c-text { color: ${D.text} !important; }
  .c-body { color: ${D.body} !important; }
  .c-muted { color: ${D.muted} !important; }
  .c-link { color: ${D.link} !important; }
  .only-light { display: none !important; }
  .only-dark { display: block !important; max-height: none !important; overflow: visible !important; }`;
const DARK_CSS = `@media (prefers-color-scheme: dark) {${DARK_RULES}
}
${DARK_RULES.replace(/\n  \./g, '\n[data-ogsc] .').replace(/\[data-ogsc\] \.(c-page|c-card|c-panel|c-note|c-chip)/g, '[data-ogsb] .$1')}`;
const P = `font: 400 15px/1.65 ${SANS}; color: ${C.body}; margin: 0;`;

const LINK = `style="color: ${C.link};" class="c-link"`;

/** A titled box of rows */
function panel(title: string, rows: string[]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="c-panel" style="background: ${C.panel}; border: 1px solid ${C.line}; border-radius: 18px;">
    <tr><td class="c-muted" style="padding: 20px 20px 4px; font: 700 11px/1 ${SANS}; letter-spacing: 0.18em; text-transform: uppercase; color: ${C.muted};">${title}</td></tr>
    ${rows.map((r) => `<tr><td style="padding: 12px 20px 2px;">${r}</td></tr>`).join('')}
    <tr><td style="height: 16px; line-height: 16px; font-size: 0;">&nbsp;</td></tr></table>`;
}

/** A line set apart with the orange edge. `text` is HTML. */
function note(title: string, text: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="c-note" style="background: ${C.panel}; border: 1px solid ${C.line}; border-left: 3px solid ${C.orange}; border-radius: 14px;"><tr>
    <td class="c-body" style="padding: 16px 20px; font: 400 13px/1.6 ${SANS}; color: ${C.body};"><b class="c-text" style="color: ${C.text};">${title}</b> ${text}</td></tr></table>`;
}

/** What someone else typed, kept to one line */
const clean = (s: string, max: number) => s.replace(/[\s\u0000-\u001f]+/g, ' ').trim().slice(0, max);

export interface EmailFace { name: string; avatarId: number | null }

/** Someone's picture (ours, never one kept elsewhere), their initial, or a heart when we don't say who */
function faceOrHeart(face: EmailFace | null, size = 46) {
  if (face?.avatarId) return `<img src="${SITE_URL}/avatars/avatar-${face.avatarId}.png" width="${size}" height="${size}" alt="" style="display: block; width: ${size}px; height: ${size}px; border-radius: 50%; border: 0;">`;
  return `<div class="c-chip" style="width: ${size - 2}px; height: ${size - 2}px; border-radius: 50%; background: ${C.orangeTint}; border: 1px solid ${C.orangeLine}; text-align: center; font: 700 18px/${size - 2}px ${SANS}; color: ${C.orange};">${face ? escapeHtml([...face.name][0]?.toUpperCase() ?? '') : '&#9829;&#xFE0E;'}</div>`;
}

/** A face with a line next to it. `html` is HTML. */
const faceRow = (face: EmailFace | null, html: string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
    <td width="60" valign="middle" style="width: 60px;">${faceOrHeart(face)}</td>
    <td valign="middle" class="c-body" style="font: 400 15px/1.5 ${SANS}; color: ${C.body};">${html}</td></tr></table>`;

/** A list of facts, or things with a link: name on top, the detail under it */
function factRows(rows: [string, string][]) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="c-panel" style="background: ${C.panel}; border: 1px solid ${C.line}; border-radius: 16px;"><tr><td style="padding: 10px 20px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${rows.map(([k, v]) => `<tr><td valign="top" width="38%" class="c-muted" style="padding: 7px 12px 7px 0; font: 400 13px/1.5 ${SANS}; color: ${C.muted};">${k}</td><td valign="top" class="c-text" style="padding: 7px 0; font: 700 14px/1.5 ${SANS}; color: ${C.text};">${escapeHtml(v)}</td></tr>`).join('')}
  </table></td></tr></table>`;
}

const SUPABASE_PHOTO = '.supabase.co/storage/v1/object/public/';
/** A photo cut to the banner's shape by our image service. Photos kept anywhere else aren't used. */
export function bannerPhoto(url: string | null | undefined, alt: string) {
  if (!url?.startsWith('https://') || !url.includes(SUPABASE_PHOTO)) return undefined;
  return { src: `${url.split('?')[0].replace('/object/public/', '/render/image/public/')}?width=1120&amp;height=480&amp;resize=cover&amp;quality=70`, height: 240, alt };
}

/** A pair of images: one for the white email, one for dark mode (e.g. the logo's lettering) */
function themedImage(light: string, dark: string, attrs: string, style: string) {
  return `<img class="only-light" src="${light}" ${attrs} style="display: block; ${style}">`
    + `<!--[if !mso]><!--><img class="only-dark" src="${dark}" ${attrs} style="display: none; max-height: 0; overflow: hidden; mso-hide: all; ${style}"><!--<![endif]-->`;
}
// Only accounts that exist (src/lib/social.ts)
const SOCIAL = LIVE_SOCIAL.map((s) => [s.name, s.href]);

/**
 * One look for every email: white, or the website's dark theme when the reader's mail app is in
 * dark mode. The logo on the page, then a card with an optional photo (the home page headline),
 * an eyebrow, a serif heading, the body and a handwritten sign-off, then the small print and the
 * footer. Tables and inline styles, so it holds up in Gmail, Outlook and Apple Mail; with images
 * off the alt text still names us.
 */
function layout(eyebrow: string, heading: string, body: string, footer: string, opts: { banner?: { src: string; height: number; alt: string }; preheader?: string; link?: string; signoff?: boolean } = {}) {
  const b = opts.banner;
  return `<!doctype html>
<html lang="en" xmlns="http://www.w3.org/1999/xhtml" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><meta name="supported-color-schemes" content="light dark"><title>${escapeHtml(heading)}</title>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;700;800&family=Fraunces:opsz,wght@9..144,700&display=swap" rel="stylesheet">
<style>
:root { color-scheme: light dark; supported-color-schemes: light dark; }
@media (max-width: 480px) { .card { padding: 28px 22px 24px !important; } .h1 { font-size: 25px !important; } }
${DARK_CSS}
</style></head>
<body class="c-page" style="margin: 0; padding: 0; background: ${C.page}; color: ${C.body}; -webkit-text-size-adjust: 100%;">
${opts.preheader ? `<div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${escapeHtml(opts.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>` : ''}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.page}" class="c-page" style="background: ${C.page};"><tr><td align="center" style="padding: 28px 12px 40px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 560px;">
    <tr><td style="padding: 0 6px 20px;">
      <a href="${SITE_URL}" style="text-decoration: none;">${themedImage(`${ASSETS}/logo-light.png`, `${ASSETS}/logo.png`, 'width="171" height="30" alt="TRAIL to TIDES"', `border: 0; font: 800 16px/30px ${SANS}; letter-spacing: 0.08em; color: ${C.text};`)}</a>
    </td></tr>
    <tr><td bgcolor="${C.card}" class="c-card" style="background: ${C.card}; border: 1px solid ${C.line}; border-radius: 24px; overflow: hidden;">
      ${b ? `<div style="line-height: 0; font-size: 0;">${opts.link ? `<a href="${opts.link}">` : ''}<img src="${b.src}" width="560" height="${b.height}" alt="${escapeHtml(b.alt)}" style="display: block; width: 100%; max-width: 560px; height: auto; border: 0; border-radius: 23px 23px 0 0; color: ${C.text}; font: 800 22px/1.3 ${SANS};">${opts.link ? '</a>' : ''}</div>` : ''}
      <div class="card" style="padding: ${b ? '26px' : '36px'} 32px 28px;">
        <p style="font: 700 11px/1 ${SANS}; letter-spacing: 0.22em; text-transform: uppercase; color: ${C.orange}; margin: 0 0 12px;">${escapeHtml(eyebrow)}</p>
        <h1 class="h1 c-text" style="font: 700 29px/1.18 ${SERIF}; color: ${C.text}; margin: 0 0 14px;">${escapeHtml(heading)}</h1>
        ${body}
        ${opts.signoff ? `<div style="margin-top: 28px;">${themedImage(`${ASSETS}/signoff-light.png`, `${ASSETS}/signoff.png`, 'width="120" height="31" alt="See you out there, Team Trail to Tides"', `border: 0; color: ${C.link}; font: 700 13px/1.4 ${SANS};`)}</div>` : ''}
        <p class="c-muted c-rule" style="font: 400 12px/1.6 ${SANS}; color: ${C.muted}; margin: 24px 0 0; padding-top: 18px; border-top: 1px solid ${C.line};">${footer}</p>
      </div>
    </td></tr>
    <tr><td align="center" class="c-muted" style="padding: 26px 20px 0; font: 400 12px/1.9 ${SANS}; color: ${C.muted};">
      ${SOCIAL.map(([name, url]) => `<a href="${url}" class="c-text" style="color: ${C.text}; text-decoration: none; font-weight: 700;">${name}</a>`).join(` &nbsp;<span style="color: ${C.orange};">&#9679;</span>&nbsp; `)}<br>
      Find, compare and plan adventures matched to your fitness.<br>
      <a href="${SITE_URL}" class="c-body" style="color: ${C.body}; text-decoration: none; font-weight: 600;">trailtotides.com</a> &nbsp;&middot;&nbsp; <a href="${SITE_URL}/contact" class="c-body" style="color: ${C.body}; text-decoration: none;">hello@trailtotides.com</a> &nbsp;&middot;&nbsp; Mumbai, India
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
    request: { eyebrow: "Trail Mates", subject: `${who} wants to be your Trail Mate`, heading: "Someone wants to share your trail mix.", line: "wants to be your Trail Mate.", more: "Have a look and say yes or no. If it's a no, we won't tell them.", label: "See the request", link: `${SITE_URL}/trail-mates` },
    invite: { eyebrow: "Group Match", subject: `${who} asked you to join ${crew}`, heading: "There's a tent with room for you.", line: `asked you to join ${crew}.`, more: "See what you're all ready for, then vote on where to go.", label: "See the group", link: `${SITE_URL}/matchmaker/group/${group?.code ?? ""}` },
    message: { eyebrow: "Chats", subject: `${who} sent you a message`, heading: "You've got mail. The trail kind.", line: "sent you a message.", more: "It's waiting in your chats, best read with a chai.", label: "Read it", link: `${SITE_URL}/trail-mates/chat/${encodeURIComponent(username)}` },
  }[kind];
  return {
    subject: t.subject,
    html: layout(t.eyebrow, t.heading, `${faceRow({ name: who, avatarId }, `<b class="c-text" style="color: ${C.text};">${escapeHtml(who)}</b> ${escapeHtml(t.line)}`)}
      <p class="c-body" style="${P} margin-top: 16px;">${escapeHtml(t.more)}</p>${actionButton(t.link, t.label)}`,
      WHY, { preheader: t.more, signoff: true }),
    text: `Hi ${clean(hello, 40)},\n\n${who} ${t.line} ${t.more}\n${t.link}\n\n${whyText}`,
  };
}

/** What each kind of news opens with, when it's the only news */
const NEWS_WORDS: Record<NewsKind, { eyebrow: string; heading: string; more: string; label: string }> = {
  accepted: { eyebrow: "Trail Mates", heading: "You've got company.", more: "All that's left is to plan something with a view.", label: "Say hello" },
  photo_like: { eyebrow: "Your photo", heading: "Good eye.", more: "The view did half the work. You did the hard part.", label: "See your photo" },
  review_like: { eyebrow: "Your review", heading: "Well said.", more: "Somewhere, someone is packing better because of you.", label: "See your review" },
  story_like: { eyebrow: "Your story", heading: "Your story found a fan.", more: "Good trips end. Good stories get around.", label: "See your story" },
  photo_comment: { eyebrow: "Your photo", heading: "Your photo got someone talking.", more: "Go see what they said.", label: "Read the comment" },
  review_comment: { eyebrow: "Your review", heading: "Your review got a reply.", more: "Go see what they said.", label: "Read the comment" },
  story_comment: { eyebrow: "Your story", heading: "Someone read to the very end.", more: "Go see what they thought.", label: "Read the comment" },
  moment_comment: { eyebrow: "Campfire", heading: "Word from the Campfire.", more: "Pull up a log and see what they said.", label: "Go to the Campfire" },
  kudos: { eyebrow: "Campfire", heading: "Take a bow.", more: "Your legs earned this one.", label: "Go to the Campfire" },
  together_ask: { eyebrow: "Trail Mates", heading: "Your name came up.", more: "Say yes and it goes on both your profiles.", label: "Answer" },
  together_yes: { eyebrow: "Trail Mates", heading: "It's official.", more: "Two witnesses. Nobody can say it didn't happen.", label: "See it" },
  group_join: { eyebrow: "Group Match", heading: "One more for the trail.", more: "More legs, more snacks, more opinions.", label: "See the group" },
  group_pick: { eyebrow: "Group Match", heading: "There's a new contender.", more: "Vote now, or hold your peace on the climb.", label: "Vote on it" },
  group_trip: { eyebrow: "Group Match", heading: "It's happening.", more: "The plan is set. Time to break in those boots.", label: "See the plan" },
  challenge_ask: { eyebrow: "Challenge", heading: "You've been challenged.", more: "Bragging rights are on the line.", label: "See the challenge" },
  challenge_join: { eyebrow: "Challenge", heading: "Game on.", more: "They're in. May the best boots win.", label: "See the challenge" },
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
  const row = (l: NewsLine) => faceRow(l.face, `<b class="c-text" style="color: ${C.text};">${escapeHtml(clean(l.who, 80))}</b> ${escapeHtml(clean(l.text, 200))}`);
  const [first] = lines, extra = lines.length - 1, headline = said(first).replace(/\. .*$|\.$/, '');
  if (!extra) {
    const w = NEWS_WORDS[first.kind], link = SITE_URL + first.href;
    return {
      subject: headline,
      html: layout(w.eyebrow, w.heading, `${row(first)}<p class="c-body" style="${P} margin-top: 16px;">${escapeHtml(w.more)}</p>${actionButton(link, w.label)}`,
        WHY, { preheader: w.more, banner: photo && bannerPhoto(photo.url, photo.alt), link, signoff: true }),
      text: `Hi ${clean(hello, 40)},\n\n${said(first)} ${w.more}\n${link}\n\n${whyText}`,
    };
  }
  const shown = lines.slice(0, MOST_LINES), rest = lines.length - shown.length, link = `${SITE_URL}/trail-mates/news`;
  const more = rest ? `And ${rest} more on your News page.` : '';
  return {
    subject: `${headline}, plus ${extra} more`,
    html: layout('While you were away', 'It\'s been busy at base camp.',
      `${shown.map((l, i) => `<div class="c-rule" style="padding: 14px 0; ${i ? `border-top: 1px solid ${C.line};` : ''}"><a href="${SITE_URL}${escapeHtml(l.href)}" style="text-decoration: none; color: ${C.body};">${row(l)}</a></div>`).join('')}
       ${more ? `<p class="c-muted" style="font: 400 13px/1.6 ${SANS}; color: ${C.muted}; margin: 6px 0 0;">${more}</p>` : ''}${actionButton(link, 'Catch up')}`,
      WHY, { preheader: `${lines.length} things happened while you were out of signal.`, signoff: true }),
    text: `Hi ${clean(hello, 40)},\n\nWhile you were away:\n${shown.map((l) => `- ${said(l)}\n  ${SITE_URL}${l.href}`).join('\n')}\n${more ? `${more}\n` : ''}\nCatch up: ${link}\n\n${whyText}`,
  };
}

/** A story someone sent in has been published */
export function storyLiveEmail(s: { hello: string; title: string; slug: string; image: string }) {
  const link = `${SITE_URL}/stories/${encodeURIComponent(s.slug)}`, title = clean(s.title, 120);
  const body = 'We read it, loved it and put it up for everyone. It earned you XP too, so check your Passport for new badges.';
  return {
    subject: `Your story is live: ${title}`,
    html: layout('Your story', 'You\'re published.', `<p class="c-body" style="${P}"><b class="c-text" style="color: ${C.text};">${escapeHtml(title)}</b> is on Trail to Tides. ${body}</p>${actionButton(link, 'See your story')}`,
      'You get this because you sent us this story. Thank you for writing it.', { preheader: 'Go on, send it to the friend who said you wouldn\'t write it.', banner: bannerPhoto(s.image, title), link, signoff: true }),
    text: `Hi ${clean(s.hello, 40)},\n\n${title} is on Trail to Tides. ${body}\n${link}\n\nTrail to Tides · ${SITE_URL}`,
  };
}

export async function sendStoryLiveEmail(to: string, s: Parameters<typeof storyLiveEmail>[0]) {
  return send({ to, ...storyLiveEmail(s) });
}

/** To our own inbox when a member reports something. The report itself stays in the admin panel. */
export async function sendReportAlert(r: { what: string; reason: string; urgent: boolean }) {
  const link = `${SITE_URL}/admin`, line = `A member reported ${r.what}. Reason: ${r.reason.toLowerCase()}.`;
  return send({
    to: CONTACT_INBOX,
    subject: `${r.urgent ? "Urgent: a" : "A"} member report is waiting (${r.reason.toLowerCase()})`,
    html: layout("Reports", "A report needs a look.", `<p class="c-body" style="${P}">${escapeHtml(line)} Who it's about and what they wrote are in the admin panel, under Trail Mates.</p>${actionButton(link, "Open the admin panel")}`,
      "Sent to the team's inbox for each new report.", { link }),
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
  const small = (html: string) => `<p class="c-muted" style="font: 400 13px/1.6 ${SANS}; color: ${C.muted}; margin: 10px 0 0;">${html}</p>`;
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
    parts.push(panel(`New for ${escapeHtml(s.name)}`, s.items.map(row)) + small(`<a href="${escapeHtml(s.link)}" ${LINK}>See this search on the map &rarr;</a>`));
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
    html: layout('Your alerts', 'The trail has moved a little.', `<p class="c-body" style="${P} margin-bottom: 20px;">Here's what changed since yesterday, ${escapeHtml(clean(name, 40))}.</p>${parts.join('<div style="height: 18px; line-height: 18px; font-size: 0;">&nbsp;</div>')}`,
      `You get this because alerts are on. <a href="${settings}" ${LINK}>Change alerts</a> or <a href="${profile}" ${LINK}>stop watching a trip</a>.`,
      { preheader: 'What changed on the adventures you\'re keeping an eye on.', signoff: true }),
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
  ['Operators asked', q.operators.join(', ')],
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
      `${factRows(quoteFacts(q))}
       ${q.message ? `<p class="c-muted" style="font: 700 11px/1 ${SANS}; letter-spacing: 0.18em; text-transform: uppercase; color: ${C.muted}; margin: 24px 0 10px;">Their message</p><div class="c-text" style="font: 400 15px/1.65 ${SANS}; color: ${C.text}; white-space: pre-wrap;">${escapeHtml(q.message)}</div>` : ''}`,
      `Reply to this email to answer ${escapeHtml(name)} directly. Sent through Trail to Tides from <a href="${page}" ${LINK}>${escapeHtml(q.adventure.name)}</a>.`,
      { preheader: `Reply to this email to answer ${name} directly.` }),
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
      `<p class="c-body" style="${P} margin-bottom: 20px;">${body}</p>${factRows(quoteFacts(q))}${actionButton(link, 'See your requests')}`,
      'You get this because you asked for a quote on Trail to Tides.', { preheader: body, signoff: true }),
    text: `${body}\n\n${quoteFacts(q).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nSee your requests: ${link}\n\nTrail to Tides · ${SITE_URL}`,
  };
}
