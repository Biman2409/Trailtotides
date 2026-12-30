// Adventurepedia guides about choosing a trip, getting there, kit, and the people and places you
// meet. Same shape and rules as the guides in ./adventurepedia.ts, which spreads these into GUIDES.
// Rules that change (permits, drones) carry a source and the date they were checked.
import type { Guide } from "./adventurepedia";

export const PLANNING_GUIDES: Guide[] = [
  // ── Choose & plan ───────────────────────────────────────────────────────────
  {
    slug: "choosing-your-trek",
    title: "How to choose a trek and read its itinerary",
    short: "Choosing your trek",
    summary: "What makes a trek hard, how to read an itinerary line by line, how long a day will really take, and how to match it all to you.",
    topic: "plan",
    icon: "compass",
    updated: "2026-12-30",
    tldr: [
      "Distance tells you little. Look at height gained, sleeping height, ground underfoot and how many days in a row.",
      "Above 3,000 m, check that the sleeping height rises by 500 m a night or less.",
      "Reckon on an hour for every 5 km, plus an hour for every 600 m you climb, then add breaks.",
      "Choose for your least experienced or least fit person, not your strongest.",
      "A good plan has a spare day, and a way down from every camp.",
    ],
    sections: [
      {
        id: "hard",
        title: "What makes a trek hard",
        blocks: [
          { p: "Two treks of the same length can feel nothing alike. Six things decide how hard one is:" },
          { table: { head: ["Look at", "Why it matters"], rows: [
            ["Height gained each day", "The climbing tires you more than the distance. 1,000 m up in a day is a big day for most people"],
            ["Sleeping height", "Decides your risk of altitude sickness more than the highest point does"],
            ["Ground", "Snow, boulders, loose scree and river crossings can halve your speed"],
            ["Days in a row", "Day four on tired legs is harder than the same walk on day one"],
            ["Weight you carry", "A day pack of 5 to 7 kg and a full pack of 12 to 15 kg are different treks"],
            ["Remoteness", "How far it is to a road decides how serious a small problem becomes"],
          ] } },
          { p: "Grades such as Easy or Hard roll all this into a word, and every company draws the lines differently. On Trail to Tides, the [ACE™ score](/ace) shows each demand separately, so you can see whether a trek is hard on your lungs, your legs or your nerves." },
        ],
      },
      {
        id: "itinerary",
        title: "Reading an itinerary",
        blocks: [
          { steps: [
            "**Write down the sleeping height for each night.** Above 3,000 m, look for rises of 500 m or less, and an extra night at the same height for every 1,000 m gained.",
            "**Find the biggest day.** Note its climb, its descent and its hours. Could you do it on tired legs?",
            "**Find the highest point,** and how quickly you drop down afterwards. Lower is better for sleeping.",
            "**Count the walking days.** An \"8-day trek\" may include two days of driving.",
            "**Look for a spare day.** Without one, a day of bad weather costs you the pass or the summit.",
            "**Ask how you'd get out** from the farthest camp, and how long it would take.",
          ] },
          { callout: "tip", title: "We do some of this for you", text: "Each [trek guide](/adventurepedia/treks) lists its days and checks the nights against the ascent rules in [Altitude sickness](/adventurepedia/altitude-sickness#acclimatise)." },
        ],
      },
      {
        id: "time",
        title: "How long will a day take?",
        blocks: [
          { p: "Walkers have used Naismith's rule since 1892: allow an hour for every 5 km, plus an hour for every 600 m of climbing. It assumes a fit walker, a good path and no stops, so treat the answer as the least time you'll need." },
          { table: { head: ["Example day", "By the rule", "Allow"], rows: [
            ["8 km, climbing 600 m", "2 h 36 min", "About 4 hours"],
            ["12 km, climbing 900 m", "3 h 54 min", "About 6 hours"],
            ["10 km, climbing 1,200 m", "4 hours", "6 to 7 hours"],
          ] } },
          { p: "The last column adds about half as much again for breaks, photos, rough ground and a gentle pace. Above 4,000 m, or in snow, add more. A long, steep descent takes extra time too." },
        ],
      },
      {
        id: "match",
        title: "Matching it to you",
        blocks: [
          { list: [
            "**First trek:** 2 to 6 days, a high point under 4,000 m, on a popular route in season, with a group. See [Choosing your first trek](/adventurepedia/activities/trekking#first-trek).",
            "**Second or third:** a week, or a pass above 4,000 m, once you know how your body copes with height.",
            "**Remote or glacier treks:** only after several multi-day treks, one of them above 4,000 m.",
            "**Mixed groups:** pick for the person who will find it hardest. Everyone moves at that pace anyway.",
            "**Health conditions:** read [Trekking with a health condition](/adventurepedia/health-conditions) before you choose a height.",
          ] },
          { p: "The [Matchmaker](/matchmaker) compares your answers with every trek on the site and marks each one as ready, a stretch or not yet." },
        ],
      },
    ],
    related: ["choosing-a-season", "getting-fit", "choosing-an-operator"],
    appliesTo: ["Trekking"],
    sources: [
      { label: "High-altitude travel and altitude illness — CDC Yellow Book", url: "https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html" },
    ],
  },
  {
    slug: "getting-to-the-trailhead",
    title: "Getting to the trailhead: trains, mountain roads and spare days",
    short: "Getting there",
    summary: "The gateway towns, shared jeeps and mountain roads, staying safe and well on the drive, and why you should never book a tight flight home.",
    topic: "plan",
    icon: "road",
    updated: "2026-12-30",
    tldr: [
      "Expect a full day on the road between the nearest railway station or airport and most trailheads.",
      "Travel mountain roads in daylight, and leave early.",
      "Keep one spare day before your journey home; two in the monsoon.",
      "Carry cash. The last ATM is often hours before the trailhead.",
      "Driving up doesn't acclimatise you: the ascent rules still apply when you get out.",
    ],
    sections: [
      {
        id: "gateways",
        title: "The gateway towns",
        blocks: [
          { table: { head: ["Region", "Arrive at", "Then"], rows: [
            ["Garhwal, Uttarakhand", "Dehradun, Haridwar or Rishikesh", "A day by road to the valleys"],
            ["Kumaon, Uttarakhand", "Kathgodam", "A day by road to the valleys"],
            ["Himachal Pradesh", "Chandigarh, Delhi or Pathankot", "Overnight bus or a day's drive to Manali, Shimla or Dharamshala"],
            ["Kashmir", "Srinagar airport", "A few hours by road"],
            ["Ladakh", "Leh airport, or by road from Manali or Srinagar in season", "Rest for 48 hours in Leh first"],
            ["Sikkim and Darjeeling", "Bagdogra airport or New Jalpaiguri station", "Half a day to a day by road"],
            ["Nepal", "Kathmandu or Pokhara", "A mountain flight, or a day by road"],
          ] } },
          { p: "Every [trek guide](/adventurepedia/treks) has its own \"getting there\" section. Ask your operator exactly where their price starts: at the gateway town, or at the trailhead." },
        ],
      },
      {
        id: "roads",
        title: "Staying safe on mountain roads",
        blocks: [
          { list: [
            "**Travel in daylight.** Set off early, so a delay doesn't leave you on the worst stretch after dark.",
            "**Wear a seat belt,** and choose a vehicle that has them. Don't ride on the roof.",
            "**Speak up** if the driver is speeding, overtaking on blind bends, on the phone or falling asleep. You can ask them to stop.",
            "**Don't stop under fresh rockfall** or on a stretch with falling-stone signs, even for a photo.",
            "**Never cross flowing water or mud on a road,** on foot or in a vehicle. See [Monsoon hazards](/adventurepedia/monsoon-hazards#roads).",
            "**Check the road that morning.** Your operator, hotel, the local police and the Border Roads Organisation will know more than a map app does.",
          ] },
        ],
      },
      {
        id: "well",
        title: "Feeling well on the drive",
        blocks: [
          { list: [
            "**Travel sickness:** sit near the front, look at the road ahead rather than your phone, eat lightly and keep a window open. If you take tablets for it, ask a pharmacist, and take them before you set off.",
            "**Toilets** are few. Stop when there's one, and carry tissue and sanitiser.",
            "**Height creeps up on you.** A road can take you from the plains to 3,500 m in a day or two. Leh's own health advisory warns that travelling by road doesn't acclimatise you.",
          ] },
          { callout: "warn", title: "Arriving in Leh", text: "The district administration asks every tourist to spend at least 48 hours acclimatising in Leh before going higher, to places such as Khardung La or Pangong. Read [Altitude sickness](/adventurepedia/altitude-sickness) before you book." },
        ],
      },
      {
        id: "spare-days",
        title: "Spare days and the journey home",
        blocks: [
          { p: "Landslides, snow, strikes and low cloud all close roads and airports, and nobody can promise when they'll reopen." },
          { list: [
            "Leave **one full spare day** between the end of the trek and any flight, exam or work you can't miss, and **two in the monsoon**.",
            "Book refundable or changeable tickets for the way home if you can.",
            "Flights to Leh, Srinagar and Nepal's mountain airstrips run mostly in the morning and are often cancelled by weather.",
            "Check that your insurance covers delays as well as medical care: [Insurance and emergencies](/adventurepedia/insurance-and-emergencies).",
          ] },
        ],
      },
      {
        id: "last-town",
        title: "Before the last town",
        blocks: [
          { list: [
            "Draw enough cash for food, tips, porters and an unplanned night. Digital payments need signal.",
            "Fill your water, buy snacks and any medicine you've forgotten.",
            "Download the [offline map](/adventurepedia/offline-maps) and charge everything.",
            "Message home: where you're going, who with, and when you'll next have signal.",
          ] },
        ],
      },
    ],
    related: ["choosing-a-season", "monsoon-hazards", "budgeting"],
    sources: [
      { label: "48 hours acclimatisation for tourists arriving in Leh — District Leh", url: "https://leh.nic.in/48-hours-acclimatization-for-tourists-arriving-in-leh/" },
      { label: "Health advisory — Leh district tourist portal", url: "https://www.lahdclehpermit.in/healthadvisory" },
    ],
  },
  {
    slug: "trekking-words",
    title: "Trekking words explained: an A to Z",
    short: "Trekking words",
    summary: "Bugyal, col, scree, sweep, AMS, GPX: the words you'll meet in itineraries, briefings and on the trail, in plain English.",
    topic: "plan",
    icon: "book",
    updated: "2026-12-30",
    tldr: [
      "Bugyal, tal, nala, la and gompa are the local words you'll see most on maps.",
      "AMS, HAPE and HACE are the three altitude illnesses. Learn these before any other.",
      "\"Offloading\" means paying for a mule or porter to carry your main bag.",
    ],
    sections: [
      {
        id: "places",
        title: "Places and land",
        blocks: [
          { table: { head: ["Word", "Meaning"], rows: [
            ["Bugyal", "A high meadow in Uttarakhand, such as Dayara Bugyal"],
            ["Chorten, stupa", "A Buddhist shrine. Walk around it clockwise"],
            ["Col", "The low point of a ridge between two peaks; often the same as a pass"],
            ["Cornice", "A lip of wind-blown snow overhanging a ridge. It can break under you"],
            ["Crevasse", "A deep crack in a glacier, sometimes hidden by snow"],
            ["Dhar", "A ridge"],
            ["Glacier", "A slow river of ice"],
            ["Gompa", "A Buddhist monastery"],
            ["Kund", "A pool or small lake, often sacred"],
            ["La", "A mountain pass, in Ladakhi and Tibetan names such as Khardung La"],
            ["Mani wall", "A wall of stones carved with prayers. Keep it on your right"],
            ["Moraine", "The heaps of rock and gravel a glacier leaves behind"],
            ["Nala, nallah", "A stream or its gully. It may be dry until it rains"],
            ["Scree", "A slope of small loose stones"],
            ["Snout", "The lower end of a glacier, where its river begins"],
            ["Switchback", "A zigzag that makes a steep slope walkable"],
            ["Tal, tso", "A lake: tal in Hindi, tso in Ladakhi and Tibetan"],
            ["Tree line", "The height above which trees don't grow"],
          ] } },
        ],
      },
      {
        id: "people-kit",
        title: "People, kit and camp",
        blocks: [
          { table: { head: ["Word", "Meaning"], rows: [
            ["Base layer", "The clothing next to your skin, which moves sweat away"],
            ["Crampons", "Metal spikes fitted to stiff boots for ice and hard snow"],
            ["Gaiters", "Covers from boot to knee that keep snow and stones out"],
            ["GPX", "A file holding a route, which map apps and GPS watches can open"],
            ["Homestay", "A room in a village home, usually with meals"],
            ["Microspikes", "Small spikes on a rubber harness that fit over trekking shoes, for icy paths"],
            ["Offloading", "Paying for a mule or porter to carry your main bag"],
            ["Roadhead, trailhead", "Where the road ends and the walk begins"],
            ["Sweep", "The guide who walks last, so nobody is left behind"],
            ["Teahouse", "A simple trail lodge in Nepal with rooms and meals"],
            ["Toilet tent", "A small tent over a dug pit"],
          ] } },
        ],
      },
      {
        id: "safety-words",
        title: "Health and safety",
        blocks: [
          { table: { head: ["Word", "Meaning"], rows: [
            ["Acclimatisation", "Your body adjusting to thinner air. It takes days"],
            ["ACE™", "Trail to Tides' score of what an adventure asks of you. See [How ACE™ works](/ace)"],
            ["AMS", "Acute mountain sickness: a headache with nausea, tiredness or dizziness at height"],
            ["Buffer day", "A spare day for weather or rest"],
            ["Exposure", "A steep drop beside you, where a slip would be serious. Also used for harm from cold and wind"],
            ["HACE", "Fluid on the brain from altitude. An emergency: go down"],
            ["HAPE", "Fluid in the lungs from altitude. An emergency: go down"],
            ["ORS", "Oral rehydration salts, mixed with water"],
            ["Pulse oximeter", "A finger clip that estimates the oxygen in your blood"],
            ["SpO₂", "The oxygen reading an oximeter gives, as a percentage"],
            ["Turnaround time", "The hour at which you turn back, wherever you've got to"],
            ["Whumpf", "The thud of a snow layer collapsing. A sign of avalanche danger"],
          ] } },
          { p: "More on the ones that matter most: [Altitude sickness](/adventurepedia/altitude-sickness), [Snow and avalanches](/adventurepedia/snow-and-avalanches)." },
        ],
      },
      {
        id: "papers",
        title: "Papers and permits",
        blocks: [
          { table: { head: ["Word", "Meaning"], rows: [
            ["ILP", "Inner Line Permit, needed by Indian citizens from elsewhere for some border states and areas"],
            ["PAP, RAP", "Protected Area Permit and Restricted Area Permit, needed by foreign nationals in some areas"],
            ["PUC", "A vehicle's Pollution Under Control certificate"],
            ["TIMS", "Nepal's trekker registration card"],
          ] } },
          { p: "Who needs which: [Permits and documents](/adventurepedia/permits-and-documents)." },
        ],
      },
    ],
    related: ["choosing-your-trek", "trail-craft", "permits-and-documents"],
  },

  // ── Fitness & gear ──────────────────────────────────────────────────────────
  {
    slug: "boots-and-feet",
    title: "Boots, socks and looking after your feet",
    short: "Boots & feet",
    summary: "Choosing and fitting trekking shoes, breaking them in, lacing for climbs and descents, and stopping blisters before they start.",
    topic: "prepare",
    icon: "boot",
    updated: "2026-12-30",
    tldr: [
      "Fit and grip matter more than brand or price. Try shoes on in the evening, in your trekking socks.",
      "Your toes shouldn't touch the front when you stand on a downhill slope.",
      "Wear new shoes for short periods first, then for longer walks, before you trek in them.",
      "Stop at the first rub and cover it.",
      "Don't burst a blister. Keep it clean and covered, and watch for infection.",
    ],
    sections: [
      {
        id: "choose",
        title: "Which kind of shoe",
        blocks: [
          { table: { head: ["Type", "Good for", "Less good for"], rows: [
            ["Low trekking shoes", "Day hikes and dry, well-made paths with a light pack", "Snow, scree and deep mud, which get in at the top"],
            ["Mid or high trekking boots", "Most Himalayan treks: rough ground, snow, a loaded pack", "Hot, humid lowland walks"],
            ["Stiff mountaineering boots", "Glaciers and peaks that need crampons", "Ordinary trekking: heavy and hard to walk in"],
            ["Running shoes", "Training on roads and stairs", "Wet rock, snow and loose ground"],
          ] } },
          { p: "**Waterproof linings** help in snow and wet grass. They also dry slowly once water gets in at the top, so carry dry socks. **Soles** need deep lugs: press your thumbnail in, and very hard, shiny rubber is likely to slip on wet rock." },
        ],
      },
      {
        id: "fit",
        title: "Getting the fit right",
        blocks: [
          { steps: [
            "Shop in the evening, when your feet have swollen a little, and take your trekking socks.",
            "Unlace fully, step in, tap your heel back and lace up. The heel shouldn't lift as you walk.",
            "Stand facing down a ramp or stair. If your toes touch the front, go up half a size or try another shape.",
            "Check the width: snug over the middle of the foot, with room to wiggle your toes.",
            "Walk around the shop for ten minutes. A pressure point there will be a blister on day two.",
          ] },
          { p: "Then break them in: around the house, short walks, and finally 20 to 30 km in all, including stairs with a loaded pack. The [8-week plan](/adventurepedia/getting-fit#plan) is a good place to do it." },
        ],
      },
      {
        id: "lacing",
        title: "Lacing and socks",
        blocks: [
          { list: [
            "**Going up:** a little looser around the ankle, so it can bend.",
            "**Going down:** tighter across the top of the foot, so your toes don't slide forward.",
            "**In the cold:** don't over-tighten. Tight boots cut the blood flow to your toes.",
            "**Socks:** wool or synthetic trekking socks, never cotton. Bring two or three pairs, change damp ones, and dry them on the outside of your pack.",
            "**One warm pair** kept only for sleeping.",
            "**Toenails:** cut them short and straight a few days before you go.",
          ] },
        ],
      },
      {
        id: "blisters",
        title: "Blisters",
        blocks: [
          { p: "Blisters come from rubbing, and damp skin rubs more easily. You usually get a warning: a warm, sore spot." },
          { steps: [
            "**Stop at the warm spot.** Take the shoe off, dry the skin, shake out any grit, and cover it with tape or a blister plaster.",
            "**If a blister has formed, leave it whole.** The skin over it keeps germs out. Cover it with a soft or hydrocolloid dressing.",
            "**If it bursts by itself,** wash your hands, let it drain, clean it gently and cover it. Don't peel off the loose skin.",
            "**Check it every evening.** Heat, pus, spreading redness or worsening pain mean infection. Tell your leader and get medical help.",
          ] },
          { callout: "warn", title: "Diabetes or poor feeling in your feet", text: "You may not feel a blister forming. Look at your feet, including the soles, every morning and evening, and ask your doctor about foot care before you trek." },
        ],
      },
      {
        id: "care",
        title: "Looking after your boots",
        blocks: [
          { list: [
            "Loosen them fully in camp, and pull out the insoles to dry.",
            "Never dry them beside a stove or fire: heat ruins the glue and the leather.",
            "On freezing nights, keep them inside the tent in a bag.",
            "**Old boots can fail suddenly.** The foam in the sole breaks down with age, even in a cupboard. Flex and walk in them well before the trek, and carry strong tape and a spare lace.",
          ] },
        ],
      },
    ],
    related: ["what-to-pack", "getting-fit", "sprains-and-injuries"],
    appliesTo: ["Trekking"],
    sources: [{ label: "Blisters — NHS", url: "https://www.nhs.uk/conditions/blisters/" }],
  },

  // ── People & nature ─────────────────────────────────────────────────────────
  {
    slug: "villages-and-culture",
    title: "Villages, temples and the people who work on the trail",
    short: "Villages & culture",
    summary: "Being a good guest in mountain villages, temples and monasteries, staying in homestays, and treating porters, guides and mule teams fairly.",
    topic: "care",
    icon: "people",
    updated: "2026-12-30",
    tldr: [
      "Learn the greeting, ask before photographing people, and dress modestly in villages.",
      "At temples and monasteries, follow the local rules on shoes, leather, cameras and who may enter.",
      "Walk clockwise around stupas and mani walls.",
      "Ask your operator how porters are paid, equipped, insured and loaded.",
      "Don't hand out sweets or money to children. Give through a school instead.",
    ],
    sections: [
      {
        id: "guest",
        title: "Being a good guest",
        blocks: [
          { list: [
            "**Greet people.** Namaste works almost everywhere; in Ladakh and Spiti, say julley.",
            "**Ask first** before photographing anyone, their home or a ceremony, and accept a no.",
            "**Dress modestly** in villages: shoulders and knees covered.",
            "**Stay on paths** through fields, and close gates behind you. Those terraces are someone's income.",
            "**Keep the noise down.** Villages sleep early. Leave the speaker at home.",
            "**Ask about alcohol.** Many villages and holy places don't allow it.",
            "**Water is often scarce,** especially in Ladakh and Spiti. Use little, and skip the long shower.",
          ] },
        ],
      },
      {
        id: "sacred",
        title: "Temples, monasteries and sacred places",
        blocks: [
          { list: [
            "Take your shoes off where others do. Some temples also don't allow leather.",
            "Walk clockwise around stupas, chortens and mani walls. Don't sit or step on them.",
            "Ask before taking photos inside, and never use flash on old paintings.",
            "Don't touch statues, prayer books or offerings.",
            "Many lakes and springs are holy. Ask before you swim, and never wash in them.",
            "Some temples limit who can enter, and a few villages ask visitors not to touch homes or shrines. Follow the signs and your guide.",
          ] },
        ],
      },
      {
        id: "homestays",
        title: "Staying in a homestay",
        blocks: [
          { list: [
            "Book ahead and arrive when you said you would: dinner is cooked for you.",
            "Expect a simple, clean room, a shared bathroom, and hot water by the bucket.",
            "Eat what the family eats. Tell them early about allergies or diet.",
            "Ask before you walk into the kitchen; in many homes it's a special place.",
            "Pay the agreed price. Hard bargaining over a small sum hurts them more than it helps you.",
          ] },
        ],
      },
      {
        id: "porters",
        title: "Porters, guides and mule teams",
        blocks: [
          { p: "Your trek runs on people who carry, cook and lead. They face the same cold and height that you do, often with less kit. Before you book, ask the operator:" },
          { list: [
            "Do porters have warm clothing, proper shoes, shelter and food at every camp?",
            "What's the most a porter carries, and does that include their own things?",
            "Are the staff insured, and what happens if one of them falls ill?",
            "Are the mules rested, fed and free of open sores?",
          ] },
          { p: "On the trail, pack light, learn names, and say thank you. If a porter looks ill, tell the leader: they get altitude sickness too, and must never be sent down alone. For tipping, see [Camp life](/adventurepedia/camp-life#phones-tips)." },
        ],
      },
      {
        id: "giving",
        title: "Giving well",
        blocks: [
          { p: "Handing sweets, pens or money to children teaches them to ask strangers, and can keep them out of school. If you'd like to help, ask a local school, health post or your operator what's needed. Buying local food, crafts and homestay nights does the most good of all." },
        ],
      },
    ],
    related: ["leave-no-trace", "photography-and-drones", "camp-life"],
  },
  {
    slug: "photography-and-drones",
    title: "Photography and drones: rules and good manners",
    short: "Photos & drones",
    summary: "Where you can't take photos or fly, India's drone categories and permissions, keeping batteries alive in the cold, and staying safe while you shoot.",
    topic: "care",
    icon: "camera",
    updated: "2026-12-30",
    tldr: [
      "Don't photograph military posts, bridges, airports or checkposts.",
      "Check the government's drone airspace map for your exact spot. Areas near the border are off limits.",
      "A tiny drone may not need a pilot's certificate, but it still has to follow the airspace rules.",
      "Parks, sanctuaries and temples have their own rules. Get permission in writing.",
      "No photo is worth a cliff edge. Stop walking before you look through a camera.",
    ],
    sections: [
      {
        id: "photos",
        title: "What not to photograph",
        blocks: [
          { list: [
            "**Military and border sites:** camps, convoys, checkposts, bridges, tunnels and airports. If a soldier or police officer asks you to delete a photo, do it.",
            "**People who haven't agreed,** especially women, children, and anyone praying or grieving.",
            "**Inside temples and monasteries,** unless there's a sign or someone says you may.",
            "**Nests, dens and animals with young.** If it changes what it's doing because of you, you're too close.",
          ] },
        ],
      },
      {
        id: "drones",
        title: "Drone rules in India",
        blocks: [
          { p: "The Drone Rules, 2021 sort drones by weight and airspace by colour. This is the outline, checked in December 2026. Rules change, so confirm on the aviation regulator's Digital Sky website before every trip." },
          { table: { head: ["Weight", "Class", "Pilot certificate"], rows: [
            ["Up to 250 g", "Nano", "Not needed"],
            ["Over 250 g, up to 2 kg", "Micro", "Not needed for non-commercial flying"],
            ["Over 2 kg", "Small and larger", "Needed"],
          ] } },
          { table: { head: ["Zone", "What it means"], rows: [
            ["Green", "No permission needed, up to 120 m (400 ft) above the ground. Lower near airports"],
            ["Yellow", "Controlled airspace. You need permission from air traffic control"],
            ["Red", "No flying without the central government's permission"],
          ] } },
          { list: [
            "**Registration:** drones need a unique identification number from the Digital Sky system. Check whether yours is covered before you travel.",
            "**Borders:** the ban near international borders is reported as 25 km. That takes in much of Ladakh, Spiti, Kinnaur, Sikkim and upper Uttarakhand.",
            "**National parks and sanctuaries:** ask the forest department for written permission. Many popular treks are inside one.",
            "**Visitors from abroad:** ask the regulator, and check customs rules, before you bring a drone into India.",
          ] },
          { callout: "warn", title: "If you're not sure, don't fly", text: "Entering a red zone without permission is an offence. A drone also frightens animals and pack mules on narrow paths, and spoils the quiet for everyone else." },
        ],
      },
      {
        id: "devices",
        title: "Satellite and GPS devices",
        blocks: [
          { p: "Satellite phones and messengers need a licence in India, even if you're only passing through. The UK government warns its travellers that the rule may also cover some handheld and cycling GPS units, and that people have been arrested. See [Satellite devices](/adventurepedia/insurance-and-emergencies#devices)." },
        ],
      },
      {
        id: "batteries",
        title: "Cameras in the cold",
        blocks: [
          { list: [
            "Cold drains batteries. Carry a spare in an inside pocket, and sleep with them in your bag.",
            "A \"dead\" battery often works again once it's warm.",
            "Coming in from the cold, leave the camera in its closed bag until it warms up, so water doesn't form inside.",
            "Keep a dry cloth handy, and a waterproof bag for rain and river crossings.",
          ] },
        ],
      },
      {
        id: "safe",
        title: "Staying safe while you shoot",
        blocks: [
          { list: [
            "Stop, then look at the screen. Never walk and film on a narrow path.",
            "Stay back from edges, cornices, river banks and waterfalls. Rock near them is often loose or wet.",
            "Don't step off the trail in snow for a better angle.",
            "Tell the group you're stopping, so they don't walk on without you.",
            "Think before you share the exact location of a fragile meadow, nest or rare flower.",
          ] },
        ],
      },
    ],
    related: ["villages-and-culture", "permits-and-documents", "offline-maps"],
    sources: [
      { label: "The Drone Rules, 2021 — Ministry of Civil Aviation", url: "https://pib.gov.in/PressReleasePage.aspx?PRID=1749154" },
      { label: "Drone classes and rules: background note — Press Information Bureau", url: "https://static.pib.gov.in/WriteReadData/specificdocs/documents/2022/jan/doc202212810701.pdf" },
      { label: "India: safety and security — UK Foreign, Commonwealth & Development Office", url: "https://www.gov.uk/foreign-travel-advice/india/safety-and-security" },
    ],
  },
];
