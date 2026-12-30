// The Terms of Use and Privacy Policy, in one place: the /terms and /privacy pages and the
// sign-up pop-up (TermsModal) all read these, so the three can't drift apart again.
// Keep them true to what the site does: when a feature starts collecting or sharing something
// new, say so here and move LEGAL_UPDATED. Parts about features that can be switched off
// (src/lib/features.ts) come and go with the switch.
// Paragraphs inside a section are separated by a blank line ("\n\n"). A paragraph can open with a
// bold label: "**Label.** text".

import { EMAIL_ALERTS, QUOTE_REQUESTS, TRIP_ALERTS } from "@/lib/features";

export const LEGAL_UPDATED = "30 December 2026";
const LEGAL_CONTACT = "hello@trailtotides.com";

export interface LegalSection { title: string; content: string }

/** Text that only applies while a feature is on */
const when = (on: boolean, text: string) => (on ? text : "");
/** Paragraphs, leaving out any that don't apply */
const paras = (...p: string[]) => p.filter(Boolean).join("\n\n");

export const TERMS_INTRO = `These terms cover your use of trailtotides.com (the "Platform"), run by Trail to Tides from Mumbai, India. By using the Platform or creating an account, you agree to them.`;

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: "1. What we do",
    content: `We help you find, compare and plan adventures in India and Nepal. We don't run or guide any adventure, and we don't take bookings or payments. You book directly with the operator, on their terms.`,
  },
  {
    title: "2. Your account",
    content: paras(
      `You can browse, like stories and photos, and send us a story without an account. Saving adventures, writing reviews, sharing photos, commenting, Trail Mates and Group Match need one. Sign up with an email and password, or with Google. Give accurate details, keep your password private, and tell us if someone else uses your account. One account per person.`,
      `**If you're under 18.** Use the Platform only with a parent's or guardian's permission, and set your profile to private: profiles are open to logged-in members unless you change that. Trail Mates, its chat, the Campfire, "looking for company" posts and group chats are only for people aged 18 or over.`,
    ),
  },
  {
    title: "3. Fair use",
    content: `Use the Platform to plan your own trips. Don't scrape or copy it in bulk, run automated tools against it or Compass.AI, get around its security or limits, impersonate anyone, send spam or do anything unlawful. We may limit, suspend or close accounts that do.`,
  },
  {
    title: "4. Prices and trip details",
    content: `We work to keep details accurate and show when prices were last checked, but trails close and prices, permits and dates change. Confirm anything that matters with the operator before you book.\n\nPrices are the operators' published starting prices, and may leave out taxes, travel and extras. Itinerary days count time on the trail; operators' trips often add travel days.`,
  },
  {
    title: "5. Maps, grades and forecasts",
    content: `Maps, trails, distances, heights, GPX files, difficulty grades, ACE™ ratings, Matchmaker scores and weather forecasts are planning aids, and some are estimates. Where no path is mapped, we draw the trail along the terrain and mark it. Don't navigate by them alone, and don't let them replace a guide, a proper map, local advice or your own judgement.`,
  },
  {
    title: "6. Adventure risk",
    content: `Adventures carry real risks: altitude sickness, injury, illness, death, lost property and dangerous weather. Whether a trip suits you, and whether you're fit, equipped and insured for it, is your decision. Get medical advice if you have a health condition, and follow your guide's instructions.`,
  },
  {
    title: "7. Operators",
    content: paras(
      `Operators are independent businesses. "Listing checked" means our team has reviewed their listing here. It isn't a check of their registration, insurance or safety record, or a guarantee of any kind. Bookings, payments, refunds and complaints are between you and the operator.`,
      when(QUOTE_REQUESTS, `**Quote requests.** We pass your name, email address, dates, group size and message to the operators you pick, and they reply to you directly. Send requests only for trips you're really considering.`),
      `**If you're an operator.** The details, logos, photos and prices you give must be accurate and yours to use. We review accounts and listings before they go live, and may edit, decline or remove them.${when(QUOTE_REQUESTS, " Reply to quote requests promptly and honestly.")}`,
    ),
  },
  {
    title: "8. What you post",
    content: paras(
      `Reviews must be honest and about your own trip. Stories and photos must be yours, or shared with permission, and mustn't show people who haven't agreed to it. Keep comments respectful.`,
      `We read stories before publishing them, and may edit them lightly. We can decline or remove anything you post. Notes written by our team are labelled and never counted as traveller reviews.`,
      `**It stays yours.** You give us a free, worldwide, non-exclusive licence to show, adapt and share what you post, on the Platform and in posts about it, until it's deleted. You can delete your own reviews, photos and comments. To take down a story, email ${LEGAL_CONTACT}.`,
    ),
  },
  {
    title: "9. Trail Mates and other members",
    content: paras(
      `Be yourself. Don't harass, threaten or pressure anyone, post sexual or hateful content, advertise, run scams, or share someone's private information. You can block or report a member, and end a Trail Mates connection, at any time. We may remove content, make a profile private, or suspend or close an account.`,
      `**Meeting up is your decision.** We don't check who members are, or their experience or fitness. Badges, ranks and scores rest largely on what members tell us. We don't arrange or supervise trips between members. Meet in a public place first, tell someone your plans, and take a guide where the route calls for one. In an emergency, contact the local emergency services first.`,
    ),
  },
  {
    title: "10. Compass.AI and the Matchmaker",
    content: `Compass.AI is a chat assistant that runs on Google's Gemini models. The Adventure Matchmaker compares your answers with each adventure's ACE™ rating. Both can be wrong or out of date, so check anything important.`,
  },
  {
    title: "11. Who owns what",
    content: `The Platform's text, design, adventure data, ACE™ ratings and trail work belong to us or to those who license them to us. Don't republish them in bulk without our written permission.\n\nMap data is © OpenStreetMap contributors. Maps come from OpenFreeMap, Esri and Mapbox, heights from the public Terrain Tiles dataset, and some photos from Unsplash. Their own terms apply. We don't control the other websites we link to.`,
  },
  {
    title: "12. Liability",
    content: `The Platform is provided as it is. As far as the law allows, we aren't liable for indirect losses, for what an operator or another member does or fails to do, or for injury, loss or damage on an adventure you take. Our total liability to you is limited to what you've paid us in the 12 months before the claim, if anything. Nothing here limits liability that the law says can't be limited.`,
  },
  {
    title: "13. Complaints",
    content: `Email ${LEGAL_CONTACT} with "Grievance" in the subject. We'll acknowledge it within 24 hours and aim to resolve it within 15 days.`,
  },
  {
    title: "14. Changes and governing law",
    content: `We may update these terms as the Platform changes. The date at the top shows the latest version, and it applies to your use from then on. Indian law governs these terms, and the courts of Mumbai, Maharashtra have exclusive jurisdiction.`,
  },
];

export const PRIVACY_INTRO = `What Trail to Tides ("we") collects on trailtotides.com, why, who sees it, and what you can do about it. We collect what the Platform needs to work. We don't sell your data or share it for advertising.`;

const alerts = [when(EMAIL_ALERTS, "wishlist and saved-search alerts"), when(TRIP_ALERTS, "changes to trips you asked us to watch")].filter(Boolean).join(" and ");

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: "1. What we collect",
    content: paras(
      `**Your account.** Your name, username, email address and password (kept only as a secure hash). If you use Google, the name, email address and photo it shares with us. A profile photo and phone number if you add them, and your settings.`,
      `**What you do.** Your wishlist, saved searches and comparisons, the trips you log and your notes on them, your Adventure Passport, badges and points (XP)${when(TRIP_ALERTS, ", trips you ask us to watch")}${when(QUOTE_REQUESTS, ", quote requests")}, and the reviews, photos, stories, comments and likes you post.`,
      `**Trail Mates and groups.** Your confirmation that you're 18 or over, who can see your profile, your requests and Trail Mates, who you've blocked, chats, kudos, shared trips, invite links and who joined through them, challenges, "looking for company" posts, and your groups' votes, dates, packing lists and messages. If you're reported or report someone, the reason, any details and a copy of what was reported.`,
      `**Fitness and health.** Your Adventure Matchmaker answers and scores (section 4).`,
      `**If you write to us.** Your name, email address and message. You can send a story without an account, and we keep the name and details you put on it.`,
      `**Operators.** Company and contact details, logos, photos and listings.`,
      `**How the site is used.** Page views, features used and clicks through to operators' websites, without recording who you are. If you like a story or photo without an account, we save the like with a random number from your browser, which doesn't say who you are. We use your IP address to limit abuse, and clear those records within two days. Our hosting provider keeps short-lived technical logs.`,
      `We don't collect payment details. You pay operators directly.`,
    ),
  },
  {
    title: "2. How we use it",
    content: paras(
      `To run your account and the features you use, suggest adventures and safety notes that suit you, connect you with other members, answer you, moderate posts, look into reports, and keep the Platform secure and improve it.`,
      `**Emails.** We email you about your account and stories you've sent us, and about what other members do that involves you, such as requests, messages waiting for you, likes, comments and group news. Those emails never include what anyone wrote in a chat or comment, and you can turn them off in Settings.${when(!!alerts, ` If you ask for them, we also email you about ${alerts}.`)}`,
    ),
  },
  {
    title: "3. Who sees it",
    content: paras(
      `**Your profile.** All logged-in members can open it unless you choose Trail Mates only, or private, when you sign up or in Settings. It shows your name, username, picture, passport, trips, badges, capability scores, photos, reviews and stories, and what you have in common with the person looking. You can switch off any section. Your wishlist shows only if you switch it on. With Trail Mates only, other members still see your name, username and picture, so they can send a request.`,
      `**Never on your profile.** Your health answers, email address, phone number and private trip notes.`,
      `**What you post.** Reviews, photos, comments and stories are public and carry your name or username, and sometimes your picture, even if your profile is private.`,
      `**Trail Mates.** Someone you send a request to sees your name, username, picture and note. The Campfire shows your Trail Mates when you log a trip, share a photo, write a review or publish a story, if your profile is open to them. A trip you both confirm shows on both profiles, and to the Trail Mates of either of you. Your Trail Mates keep your name and picture in their list even if you go private.`,
      `**Groups and challenges.** Group members see your name, capability scores, votes, dates, packing and messages, and Trail Mates among them who can open your profile see whether you logged the group's trip. People who join later can read earlier messages. Challenge members see your name, picture and how many adventures you've logged.`,
      `**Being found.** Unless your profile is private, logged-in members can find you by name, and see your "looking for company" posts and offers to answer questions. People in your groups may be suggested to you, and you to them.`,
      `**Links you share.** Anyone with your public passport link sees your rank, stamps, badges and capability scores. Anyone with your invite link sees your name and picture, and a member can use it to become your Trail Mate. You can turn the first off and replace the second.`,
      `**Chats.** Only the people in a chat see it. Messages are stored on our servers and aren't end-to-end encrypted. Deleting one you sent removes it for everyone, apart from a copy in any report about it.`,
      `**What we keep quiet.** We don't tell anyone that you declined, blocked or reported them. We say when someone gets a new like, but not from whom. Blocking hides your profiles from each other and separates you in groups and challenges, but not what you've each posted publicly.`,
      `**Our team.** We can see member activity and reports, to run the Platform and keep it safe. Our admin pages show a request's note or a chat message only when the person who received it reports it.`,
      when(QUOTE_REQUESTS, `**Operators.** When you request a quote, your name, email address, dates, group size and message go to our inbox and to the operators you pick. Each is emailed separately, and their own privacy policies then apply.`),
      `**Companies that run parts of the Platform.** Supabase (database, sign-in and files), Vercel (hosting and page counts), Resend (sending email), Zoho (our inbox), Google (sign-in and Compass.AI) and Mapbox (the 3D trail view).`,
      `**Authorities.** Only where the law requires it.`,
    ),
  },
  {
    title: "4. Fitness and health answers",
    content: paras(
      `The Adventure Matchmaker asks about your fitness to work out eight capability scores. It also asks a few health questions, which you can skip: heart or breathing conditions, joints, bones and recent injuries, ongoing medical needs, medication side effects, smoking and alcohol. If you answer them, they lower some scores and add safety notes to adventure pages.`,
      `We keep health answers separate from your profile. We never show them to other members, send them to an AI service or sell them. Your scores can be seen by your groups and anyone who can see them on your profile or passport, so a lowered score could hint at a health answer.`,
      `Until you finish the questions, your answers are saved in your browser. You can delete your scores and health answers any time in Settings.`,
    ),
  },
  {
    title: "5. Compass.AI",
    content: `Google's Gemini models write Compass.AI's answers. We send Google your conversation and, if you've taken the Matchmaker, your eight capability levels. We don't send your name, email address or health answers. Google may keep what it receives, have people review it and use it to improve its products, so don't type anything personal or confidential.`,
  },
  {
    title: "6. Maps, weather and other outside services",
    content: paras(
      `Some parts of a page load straight from other companies, which then receive your IP address and the place you're looking at or searching for: OpenFreeMap, Esri, Mapbox and Terrain Tiles on Amazon Web Services (maps and heights), OpenStreetMap's Nominatim (place search), Open-Meteo (weather) and unpkg (map software). Mapbox also collects anonymous usage data. Google's button loads on the log in and sign up pages, some story photos load from the site they're kept on, and our emails load their fonts from Google.`,
      `**"Near me".** Your browser shares your location only when you tap it and agree. It stays in your browser: we don't receive or store it.`,
      `**Photos.** We remove hidden details, such as where a photo was taken, from adventure and story photos before they're uploaded. We don't do this for profile photos or photos you link to.`,
    ),
  },
  {
    title: "7. Cookies and browser storage",
    content: `Our only cookies keep you signed in. Your browser also remembers things on your device, such as your theme, map style, comparison list, likes, Compass.AI chat and unfinished stories. We don't use advertising or tracking cookies. Google may set its own on the log in and sign up pages. Clearing your browser's site data signs you out and removes all of this.`,
  },
  {
    title: "8. Where we keep it, and for how long",
    content: paras(
      `Our database is in South Korea, and our site runs mainly on servers in the United States. The other companies above may store data elsewhere. We use encrypted connections and strict access rules, though no online service can promise perfect security.`,
      `We keep your data while your account is open. You can delete your account in Settings; operators should email us. Your profile, chats (for both people), posts, stories and files are deleted, usually straight away and always within 30 days, unless the law requires us to keep something.`,
      `**What stays.** Dates and packing items you added to a group, and reports you made, without your name. Messages you sent through our contact form${when(QUOTE_REQUESTS, ", quote requests already emailed")} and our own record of moderation decisions stay for as long as we need them. You can ask us to delete your messages.`,
    ),
  },
  {
    title: "9. Your rights",
    content: `You can see, correct or delete your data, and withdraw consent, including under India's Digital Personal Data Protection Act, 2023. Much of this is in your profile and Settings. For the rest, email ${LEGAL_CONTACT} and we'll reply within 30 days. If you're not satisfied, you can complain to the Data Protection Board of India.`,
  },
  {
    title: "10. Children",
    content: `The Platform isn't meant for children. If you're under 18, use it only with a parent's or guardian's permission and keep your profile private. Trail Mates is for people aged 18 or over. If a child has given us data without permission, tell us and we'll delete it.`,
  },
  {
    title: "11. Changes and contact",
    content: `We update this policy when the way we handle data changes, and the date at the top shows the latest version. If we want to use your data in a new way that needs your consent, we'll ask first. Questions or complaints: ${LEGAL_CONTACT} (put "Grievance" in the subject for a complaint).`,
  },
];
