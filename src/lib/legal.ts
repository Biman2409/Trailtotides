// The Terms of Use and Privacy Policy, in one place: the /terms and /privacy pages and the
// sign-up pop-up (TermsModal) all read these, so the three can't drift apart again.
// Keep them true to what the site does: when a feature starts collecting or sharing something
// new, say so here and move LEGAL_UPDATED.
// Paragraphs inside a section are separated by a blank line ("\n\n").

export const LEGAL_UPDATED = "30 December 2026";
const LEGAL_CONTACT = "hello@trailtotides.com";

export interface LegalSection { title: string; content: string }

export const TERMS_INTRO = `These terms cover your use of Trail to Tides at trailtotides.com (the "Platform"), run from Mumbai, India. By using the Platform or creating an account you agree to them. If you don't agree, please don't use it.`;

export const TERMS_SECTIONS: LegalSection[] = [
  {
    title: "1. What Trail to Tides is",
    content: `Trail to Tides helps you find, compare and plan adventures in India and Nepal, and contact the operators who run them. We give information and introductions only. We don't run, organise or guide any adventure, and we don't take bookings or payments: any booking is made directly with the operator, on their terms.`,
  },
  {
    title: "2. Your account",
    content: `You can browse without an account. To save adventures, request quotes, write reviews or stories, or use Group Match, you need one, either with an email and password or by signing in with Google. Give accurate details, keep your password to yourself and tell us if you think someone else has used your account. One account per person; operators use an operator account.\n\nIf you're under 18, use the Platform only with a parent's or guardian's permission. Keep your profile private too: profiles are open to logged-in members unless you change that at sign-up or in Settings. You must be 18 or over to use Trail Mates, including its chat, Campfire and "looking for company" posts, or a group's chat.`,
  },
  {
    title: "3. Using the Platform fairly",
    content: `Use the Platform for your own trip planning. Please don't scrape or copy its data in bulk, run automated tools against it or its Compass.AI chat, try to get around its security or rate limits, impersonate anyone, send spam or fake quote requests, or use it for anything unlawful. We may limit, suspend or close accounts that do.`,
  },
  {
    title: "4. Information on the Platform",
    content: `We work to keep adventure details, prices, seasons and operator information accurate, and show when prices were last checked. Conditions change, though: trails close, permits and prices change and operators update their trips. Treat what you read here as a starting point and confirm anything that matters, especially safety, permits, prices and dates, with the operator before you book.\n\nPrices are the operators' published starting prices and may not include taxes, travel to the start or optional extras. Itinerary days count the time on the trail; operators' trips are usually longer because they add travel days.`,
  },
  {
    title: "5. Maps, trails, grades and forecasts",
    content: `Trail maps, distances, heights, GPX downloads and the 3D "Fly the trail" view are drawn from OpenStreetMap, public elevation data and, in the 3D view, Mapbox's maps. Some stretches have no mapped path and are drawn along the terrain, and these are marked. Difficulty grades, ACE™ ratings, Adventure Matchmaker scores and weather forecasts are estimates to help you plan. None of them replaces a guide, a proper map, local advice or your own judgement on the day, and none of them is a navigation aid to rely on alone.`,
  },
  {
    title: "6. Adventure risk",
    content: `Adventure activities carry real risks, including altitude sickness, injury, illness, death, loss of property and dangerous weather. Whether an adventure suits you, and whether you're fit, healthy, equipped and insured for it, is your decision. Get medical advice if you have a health condition, and follow your guide's and operator's instructions.`,
  },
  {
    title: "7. Operators and quote requests",
    content: `Adventures are run by independent operators. "Listing checked" means our team has reviewed an operator's listing on the Platform; it isn't a check of their registration, insurance or safety record, or a guarantee of their safety, quality or conduct. Any contract, booking, payment, refund or complaint is between you and the operator, and we aren't a party to it.\n\nWhen you send a quote request, we pass your name, email address, chosen dates, group size and message to the operators you pick (see our Privacy Policy). Send requests only for trips you're genuinely considering. Operators reply to you directly.`,
  },
  {
    title: "8. Operator accounts",
    content: `If you sign up as an operator, the details, logos, photos and prices you give must be accurate and yours to use, and you agree to reply to quote requests promptly and honestly. We review operator accounts and listings before they go live and may decline, edit or remove them.`,
  },
  {
    title: "9. Reviews, stories, photos and comments",
    content: `Reviews must be about your own experience, honest and fair. Stories and photos must be your own, or ones you have permission to share, and mustn't show people who haven't agreed to it. Keep comments respectful and on topic. We moderate what's submitted and may edit it lightly for length and clarity, decline it or remove it. Notes written by our team are labelled as ours and aren't counted as traveller reviews.\n\nYou keep ownership of what you submit. You give Trail to Tides a non-exclusive, worldwide, royalty-free licence to show, adapt and share it on the Platform and in posts about the Platform, until you delete it or ask us to.`,
  },
  {
    title: "10. Member profiles and Trail Mates",
    content: `You choose who can see your profile, and you can change that or end a Trail Mates connection at any time. Use your real identity, and don't harass, threaten or pressure anyone, send sexual or hateful content, advertise or recruit for paid trips, run scams, or share someone's private information.\n\nYou can block or report another member. We look at reports and may remove content, make a profile private, or suspend or close an account. If someone is in immediate danger, contact the local emergency services first.\n\nWe don't check members' identity, experience or fitness. Badges, ranks and capability scores come largely from what members tell us, so they don't prove that someone is skilled or safe to travel with. "Looking for company" only puts members in touch: we don't check, arrange or supervise those trips. If you decide to meet or travel with another member, that's your own decision: meet in a public place first, tell someone your plans, and use a guide where the route calls for one.`,
  },
  {
    title: "11. Compass.AI and the Adventure Matchmaker",
    content: `Compass.AI is a chat assistant powered by Google's Gemini models. The Adventure Matchmaker scores your answers against each adventure's ACE™ rating on our own servers. Both give automatic suggestions that can be wrong, out of date or unsuitable for you. Check anything important before acting on it.`,
  },
  {
    title: "12. Our content and other people's",
    content: `The Platform's text, design, adventure data, ACE™ ratings and trail work belong to Trail to Tides or to the people who licensed them to us. Don't copy or republish them in bulk without our written permission. Map data is © OpenStreetMap contributors; map tiles come from OpenFreeMap, satellite imagery from Esri and its partners, the 3D view's map from Mapbox, elevation from the public Terrain Tiles dataset, and some photos from Unsplash. Their credits are shown on the Platform and their own terms apply. Links to operators' and other sites are for your convenience; we don't control those sites.`,
  },
  {
    title: "13. Liability",
    content: `The Platform is provided as it is. As far as the law allows, Trail to Tides isn't liable for indirect or consequential losses, for anything an operator does or fails to do, or for injury, loss or damage on an adventure you choose to take. Our total liability to you for any claim is limited to the amount you've paid Trail to Tides in the 12 months before it, if any. Nothing in these terms limits liability that can't be limited by law.`,
  },
  {
    title: "14. Grievances and contact",
    content: `If you have a complaint about content on the Platform, how we've handled your data or your account, email ${LEGAL_CONTACT} with "Grievance" in the subject. We'll acknowledge it within 24 hours and aim to resolve it within 15 days.`,
  },
  {
    title: "15. Changes, and the law that applies",
    content: `We may update these terms as the Platform changes. The date at the top shows the latest version, and we'll email account holders about significant changes. These terms are governed by the laws of India, and the courts of Mumbai, Maharashtra have exclusive jurisdiction over any dispute.`,
  },
];

export const PRIVACY_INTRO = `This policy explains what Trail to Tides ("we", "us") collects when you use trailtotides.com, why, who else sees it, and what you can do about it. We collect what the Platform needs to work and we don't sell your data.`;

export const PRIVACY_SECTIONS: LegalSection[] = [
  {
    title: "1. What we collect",
    content: `Your account: your name, email address and password (stored only as a secure hash), or, if you sign in with Google, the name, email address and profile photo Google shares with us. Optionally a username, profile photo and phone number.\n\nWhat you do with your account: your wishlist, saved searches and comparisons, trips you ask us to watch, adventures you mark as done, your Adventure Passport (rank, stamps and badges), the points (XP) you earn and what for, Group Match groups and votes, reviews, stories, photos and comments you submit, likes, quote requests, messages you send through the contact form, and your settings.\n\nMember profiles and Trail Mates: who you let see your profile, your confirmation that you're 18 or over, the Trail Mates requests you send and receive (with any note), who your Trail Mates are, who you've blocked, and any reports you send us or that are made about you. Also your chats with Trail Mates, the adventures and plans you share in them, trips you've both confirmed doing together, kudos, the adventures you've offered to answer questions about, your "looking for company" posts, your invite link, the challenges you start or join, friends who joined through your link (counted for your points), your groups' plans (the days you can make, the trip you settle on, what each of you is packing and the group's chat), and the news we show you about all this. A report includes the reason, any details given and a copy of what was reported.\n\nAdventure Matchmaker: your fitness answers and the eight capability scores worked out from them, and, only if you choose to answer them, a few health questions (see section 4).\n\nOperator accounts: company and contact details, logos, photos and listings.\n\nUsage: Vercel Web Analytics counts page views without cookies and without identifying you. We also count clicks through to operators' websites (which adventure, which operator and which button) and which features get used (for example opening the 3D trail view or downloading a trail file, with the page and adventure), with nothing that says who clicked. To stop abuse we briefly use your IP address to limit how often requests can be sent; our hosting provider keeps short-lived technical logs.\n\nWe don't collect payment details: you pay operators directly.`,
  },
  {
    title: "2. How we use it",
    content: `To run your account and the features you use; to show adventures, fit scores and safety notes that suit you; to pass your quote requests to the operators you choose; to email you about your account, your quote requests, and what other members do that involves you: Trail Mates requests, invites and messages you haven't read, likes, comments and kudos on what you post, and news from your groups and challenges (never what anyone wrote, and you can turn these off in Settings) and, if you turn them on, wishlist alerts (when a saved adventure comes into season or its price drops) and trip alerts (when the price, dates or seats change on a trip you ask us to watch); to answer messages; to connect you with other members when you choose to; to moderate what members post and look into reports; and to keep the Platform secure and improve it. You can turn alerts off at any time in Settings.`,
  },
  {
    title: "3. Who sees your information",
    content: `Operators: when you request a quote, your name, email address, chosen dates, group size and message go to our inbox and to each operator you picked who has an approved account here. Each email goes separately, so operators don't see each other. Once an operator has your details, their own privacy policy applies. Clicking "Visit site" takes you to the operator's own website.\n\nOther people on the Platform: your name or username appears with the reviews, photos, comments and stories you post, sometimes with your profile picture. Members of a Group Match you join see your name and capability scores, the days you say you can make, what you offer to bring, and what you write in the group's chat.\n\nYour member profile is open to all logged-in members unless you choose otherwise: you can make it private when you sign up, or limit it to your Trail Mates or make it private any time in Settings. It shows your name, username, picture, Adventure Passport (including adventures you've done), badges, capability scores, photos, reviews and stories. It can also show what you have in common with the person looking, such as treks you've both done. Your wishlist is included only if you switch it on, and you can switch off any other section, which also keeps it out of your passport's public link and the Campfire. What you post still shows on adventure and story pages. Making your profile private turns your passport's public link off. If you choose Trail Mates only, other logged-in members can still see your name, username and picture, so they can send a request.\n\nWhen you send a Trail Mates request, that person sees your name, username, picture and note. If your profile is private, we ask you to open it to Trail Mates first. Your Trail Mates keep seeing your name and picture in their list, even if you later make your profile private.\n\nWe don't tell people when you decline their request, invite or challenge, block them or report them. Blocking hides your profiles from each other and takes you out of each other's groups and challenges, but what you've each posted on adventure and story pages stays visible.\n\nSeparately, if you turn on your public passport link, anyone with the link can see your rank, stamps, badges and capability radar without logging in.\n\nOther members never see your health answers, email address, phone number or private trip notes on your profile.\n\nOur team can see member activity, including Trail Mates connections and reports, to run the Platform and keep it safe. The team's admin pages show a request's note or a chat message only if the person who received it reports it.\n\nChats are between you and one Trail Mate, and a group's chat is seen by everyone in the group, including people who join later. They're stored on our servers and aren't end-to-end encrypted. Deleting a message you sent removes it for everyone, though a copy stays with any report about it.\n\nAnyone who opens your personal invite link sees your name and picture, even without an account, and members can use it to become your Trail Mate straight away. You can replace the link at any time, and the old one stops working.\n\nLogged-in members can find you by name or username if your profile is open to Trail Mates or members. People in a group with you may be suggested to you, and you to them.\n\nIf you join a mate challenge, everyone in it sees your name, picture and how many adventures you've logged between its dates. After a group trip, Trail Mates in the group who can open your profile can see whether you've logged it.\n\nThe Campfire shows your Trail Mates, if your profile is open to them, when you log a trip, share a photo, write a review or publish a story. If you confirm that you did a trip with a Trail Mate, it's shown on both your profiles, and at the Campfire to the Trail Mates of either of you. Comments on a trip there can be read by everyone who can see it. If you offer to answer questions about an adventure, or post that you're looking for company, any logged-in member can see your name, username, picture and what you wrote, for as long as your profile is open to Trail Mates or members.\n\nWe tell people when someone comments, accepts a request, gives kudos, asks about a shared trip, joins or suggests something in their group, or challenges them. We tell them they have a new like, but not who it's from.\n\nService providers who run parts of the Platform for us: Supabase (database, sign-in and file storage), Vercel (hosting and analytics), Resend (sending emails), Zoho (our email inbox), Mapbox (the 3D trail view) and Google (Google sign-in and Compass.AI, see section 5). They handle your data only to provide their service to us.\n\nWe don't sell your data or share it for advertising. We'd disclose it to authorities only where the law requires.`,
  },
  {
    title: "4. Fitness and health answers (Adventure Matchmaker)",
    content: `The Adventure Matchmaker asks about your fitness and, optionally, a few health questions: heart or breathing conditions, joint or bone conditions and recent injuries, ongoing medical needs, medication side effects, smoking and alcohol. Your fitness answers set your eight capability scores. If you answer the health questions, they lower specific scores by fixed amounts (for example, a heart or breathing condition lowers Stamina and Power), never by more than half in total, and they add safety notes on the adventure pages where they matter. Skipping them leaves your scores as your fitness answers set them.\n\nYour health answers are stored separately from your profile, are never shown to anyone else, are never sent to Compass.AI or any other AI service, and are never sold. Your capability scores are visible to members of any Group Match you join, to anyone who can open your profile (all logged-in members, unless you change that), and to anyone with your public passport link if it's on, so a lowered score could hint that a health answer affected it, but the answers themselves are never shared. You can delete your capability and health data at any time in Settings.`,
  },
  {
    title: "5. Compass.AI",
    content: `Compass.AI's answers are written by Google's Gemini models. When you use it, the messages in your conversation and, if you've taken the Adventure Matchmaker, your eight capability levels (not your health answers) are sent to Google so it can suggest adventures that fit you. We don't send your name or email address with them. Google processes them under its own terms and privacy policy. Please don't type personal details into the chat that you wouldn't want processed this way.`,
  },
  {
    title: "6. Maps, photos and weather",
    content: `Maps load straight from the services that draw them: OpenFreeMap for the map, Esri for satellite imagery, the public Terrain Tiles dataset on Amazon Web Services for heights and 3D terrain, and Open-Meteo for weather forecasts. The 3D "Fly the trail" view draws its map with Mapbox, which also collects anonymous usage data about how its maps load. Searching for a place on the map uses OpenStreetMap's Nominatim. Like any website you visit, these services receive your IP address and the area or place being looked up.\n\n"Near me" asks your browser for your location only when you tap it. It's used in your browser to find adventures nearby and isn't sent to us or stored.`,
  },
  {
    title: "7. Cookies and browser storage",
    content: `We use cookies only to keep you signed in. Your browser also stores a few preferences on your device, such as light or dark theme, your chosen map style and your comparison list. We don't use advertising or cross-site tracking cookies, and our analytics doesn't use cookies. Clearing your browser's site data signs you out and resets these preferences.`,
  },
  {
    title: "8. Where it's stored, and for how long",
    content: `Your data is stored by Supabase and our hosting providers, whose servers may be outside India. It's protected by access controls on every table, encrypted connections and hashed passwords, though no online service can promise perfect security.\n\nWe keep your account data while your account is open. When you delete your account, your profile, saved items and uploaded files are removed within 30 days, except where the law requires us to keep something. Your member profile, Trail Mates, invite link, chats (for both people), group messages, challenges you started, posts, stories, comments, blocks and any reports about you are deleted too. A day or packing item you added to a group stays for the others, without your name. You can delete your account yourself in Settings. Reports you sent are kept without your name attached. We keep reports for as long as we need them to deal with the problem and spot repeated behaviour.\n\nQuote requests and contact messages are kept for as long as we need them to follow up and for our records, and you can ask us to delete them.`,
  },
  {
    title: "9. Your rights",
    content: `You can ask to see the personal data we hold about you, correct it, delete it, or withdraw consent you've given (for example for alerts, a public passport or an open member profile), including under India's Digital Personal Data Protection Act, 2023. Much of this you can do yourself in your profile and Settings; for anything else, email ${LEGAL_CONTACT}. We'll reply within 30 days. If you're not satisfied with how we've handled a request, you can complain to the Data Protection Board of India.`,
  },
  {
    title: "10. Children",
    content: `The Platform isn't meant for children. If you're under 18, use it only with a parent's or guardian's permission. If you're under 18, set your profile to private. Trail Mates is for people aged 18 or over. If you believe a child has given us personal data without that permission, contact us and we'll delete it.`,
  },
  {
    title: "11. Changes and contact",
    content: `We'll update this policy when the Platform's handling of data changes. The date at the top shows the latest version, and we'll email account holders about significant changes. For privacy questions or complaints, email ${LEGAL_CONTACT} (put "Grievance" in the subject for a complaint) or write to Trail to Tides, Mumbai, India.`,
  },
];
