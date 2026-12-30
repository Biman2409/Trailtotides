// Adventurepedia guides on health and on the hazards of the mountains. Same shape and rules as the
// guides in ./adventurepedia.ts, which spreads these into GUIDES. Every medical or emergency
// instruction here comes from the sources listed on its guide: check them again before changing one.
import type { Guide } from "./adventurepedia";

const CDC_ALTITUDE = { label: "High-altitude travel and altitude illness — CDC Yellow Book", url: "https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/high-altitude-travel-and-altitude-illness.html" };
const CDC_HEAT = { label: "Heat and cold illness in travellers — CDC Yellow Book", url: "https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/heat-and-cold-illness-in-travelers.html" };
const READY_LANDSLIDE = { label: "Landslides and debris flow — Ready.gov", url: "https://www.ready.gov/landslides-debris-flow" };

export const SAFETY_GUIDES: Guide[] = [
  // ── Health ──────────────────────────────────────────────────────────────────
  {
    slug: "health-conditions",
    title: "Trekking with a health condition",
    short: "Health conditions",
    summary: "Asthma, diabetes, blood pressure, heart conditions, epilepsy, pregnancy and more: who can usually go high, who needs a specialist, and how to plan it.",
    topic: "health",
    icon: "heart",
    updated: "2026-12-30",
    tldr: [
      "Many well-controlled conditions don't rule out a trek. Poorly controlled ones often do.",
      "See your doctor at least 4 to 6 weeks before you go, and before you pay for anything you can't get back.",
      "Don't go high within 90 days of a heart attack or stroke.",
      "Carry your medicines in two separate bags, and keep them from freezing.",
      "Tell the operator and the trek leader. They can't help with what they don't know.",
    ],
    sections: [
      {
        id: "overview",
        title: "Who can usually go high",
        blocks: [
          { p: "These lists follow the US Centers for Disease Control's travel medicine handbook. They're a starting point for a talk with your doctor, not a decision." },
          { callout: "warn", title: "Don't go high with any of these", text: "A heart attack or stroke in the last 90 days, unstable angina, or heart failure that isn't stable. Unstable or poorly controlled asthma, severe chronic lung disease (COPD) or severe pulmonary hypertension. Poorly controlled epilepsy, sickle cell anaemia, an untreated high-risk brain aneurysm, or a high-risk pregnancy." },
          { p: "**Get specialist advice first.** You may be able to go, with care:" },
          { list: [
            "**Heart:** stable angina, heart disease not treated with a stent or bypass, stable heart failure, or a poorly controlled heart rhythm",
            "**Blood pressure:** high and poorly controlled, or mild pulmonary hypertension",
            "**Lungs and sleep:** moderate COPD, or severe sleep apnoea",
            "**Others:** epilepsy that isn't fully controlled, sickle cell trait, very severe obesity, or past radial keratotomy eye surgery",
          ] },
          { p: "**Likely no extra risk from the height,** if you're stable and your treatment is settled:" },
          { list: [
            "Well-controlled asthma, or mild COPD",
            "Controlled high blood pressure, or heart disease already treated with a stent or bypass",
            "Diabetes, or controlled epilepsy",
            "Mild or moderate sleep apnoea",
            "A low-risk pregnancy, within the limits below",
          ] },
          { callout: "warn", title: "\"Low risk\" is about height, not distance from help", text: "Even a well-controlled condition is harder to manage two days' walk from a road. Ask your doctor about both: the altitude, and being far from a hospital." },
        ],
      },
      {
        id: "asthma",
        title: "Asthma",
        blocks: [
          { list: [
            "Keep taking your preventer inhaler as prescribed, before and during the trek.",
            "Carry your reliever inhaler in a pocket, not in the mule bag, and pack a spare.",
            "Cold, dry air and hard climbs can set asthma off. A scarf or buff over your mouth warms the air.",
            "Keep the inhaler warm in an inside pocket.",
            "If you've had a bad attack recently, put the trek off.",
          ] },
          { p: "Breathlessness at rest that your inhaler doesn't settle may not be asthma. At altitude, treat it as possible HAPE: [act on it](/adventurepedia/altitude-sickness#act)." },
        ],
      },
      {
        id: "diabetes",
        title: "Diabetes",
        blocks: [
          { list: [
            "You can travel safely to high altitude, but be used to hard exercise first, and check your blood sugar more often than usual.",
            "**Some glucose meters aren't accurate at height.** Check your model's altitude and temperature limits, and carry a backup.",
            "**Insulin must not freeze.** Keep it, and your meter, close to your body by day and in your sleeping bag at night.",
            "Long days use more sugar. Agree a plan for food and doses with your diabetes team, and keep fast sugar in your pocket.",
            "**Altitude sickness can trigger ketoacidosis,** which is harder to treat if you're taking acetazolamide (Diamox). Discuss this with your doctor before you take it.",
            "Low sugar can look like altitude sickness or cold. If in doubt, check, and tell the people walking with you what to do.",
            "Look at your feet morning and evening: [Boots and feet](/adventurepedia/boots-and-feet).",
          ] },
        ],
      },
      {
        id: "heart",
        title: "Heart and blood pressure",
        blocks: [
          { list: [
            "Your heart works harder at height, and harder again on a climb. Get checked if you have a heart condition, or symptoms such as chest pain, blackouts or unusual breathlessness.",
            "Ask your doctor whether you need an exercise test before a hard trek.",
            "Keep taking your blood pressure tablets. Don't stop or change a dose on your own.",
            "Some medicines affect how you cope with heat, cold and thirst. Ask about yours.",
          ] },
          { callout: "warn", title: "Chest pain on a climb", text: "Stop, sit down and tell the leader. Pressure or tightness in the chest, pain spreading to an arm, jaw or back, sweating or faintness is an emergency. Call 112, or start the evacuation plan." },
        ],
      },
      {
        id: "others",
        title: "Epilepsy, allergies, pregnancy and more",
        blocks: [
          { list: [
            "**Epilepsy:** take your medicine on time and protect your sleep. Avoid solo walking, swimming and climbing. Teach your group what to do.",
            "**Severe allergies:** carry two adrenaline pens if they're prescribed, and show others how to use them. Tell the kitchen, in person.",
            "**Pregnancy:** the CDC suggests not sleeping above about 3,050 m, and only going with a healthy, low-risk pregnancy. Think hard about being far from care.",
            "**Sleep apnoea:** ask your doctor about altitude, and plan how you'd power a machine.",
            "**Recent surgery or illness:** ask your surgeon or doctor when it's safe to trek and to fly.",
            "**Mental health:** if things are stable, a trek can be wonderful. Bring your medicines, and tell someone you trust in the group.",
          ] },
        ],
      },
      {
        id: "plan",
        title: "A plan for the trek",
        blocks: [
          { steps: [
            "**See your doctor** 4 to 6 weeks ahead or more, with the itinerary: highest sleeping height, hours a day, and the distance to a hospital.",
            "**Get a letter** listing your condition, medicines by their generic names, and doses.",
            "**Pack enough medicine** for the trip plus a week, split between two bags. Keep it in its original packaging.",
            "**Tell your insurer.** Not declaring a condition can void your cover: [Insurance](/adventurepedia/insurance-and-emergencies#insurance).",
            "**Tell the operator** when you book, and the leader on day one: what it looks like when it goes wrong, and what helps.",
            "**Agree when you'd turn back,** and stick to it.",
          ] },
        ],
      },
    ],
    related: ["altitude-sickness", "insurance-and-emergencies", "families-and-older-trekkers"],
    appliesTo: ["Trekking", "Mountaineering"],
    sources: [
      CDC_ALTITUDE,
      { label: "Travellers with chronic illnesses — CDC Yellow Book", url: "https://www.cdc.gov/yellow-book/hcp/travelers-with-additional-considerations/travelers-with-chronic-illnesses.html" },
      { label: "Pregnant travellers — CDC Yellow Book", url: "https://www.cdc.gov/yellow-book/hcp/family-travel/pregnant-travelers.html" },
    ],
  },
  {
    slug: "sun-and-heat",
    title: "Sun, heat and heatstroke",
    short: "Sun & heat",
    summary: "Protecting skin and eyes at height, trekking in India's hot months, drinking the right amount, and telling heat exhaustion from heatstroke.",
    topic: "health",
    icon: "sun",
    updated: "2026-12-30",
    tldr: [
      "Use broad-spectrum sunscreen of SPF 30 or more, and put it on again every 2 to 4 hours.",
      "In the hot months, walk early and rest between 11 am and 3 pm.",
      "Drink when you're thirsty, and eat something salty on long, sweaty days. Forcing down water is dangerous.",
      "Heat exhaustion should improve within 30 minutes of cooling and resting.",
      "Hot and confused, fitting or collapsed means heatstroke: cool them fast and call for help.",
    ],
    sections: [
      {
        id: "sun",
        title: "Sunburn and snow blindness",
        blocks: [
          { p: "The sun is stronger the higher you go, and snow, water and sand throw it back up at you. You can burn on a cold or cloudy day." },
          { list: [
            "**Sunscreen:** broad spectrum, SPF 30 or more; we suggest SPF 50 at height. Put on plenty, and again every 2 to 4 hours, or sooner if you sweat.",
            "**Easy to miss:** ears, neck, under the nose and chin, backs of the hands, and the parting in your hair.",
            "**Lips:** a balm with SPF 30 or more.",
            "**Hat:** a wide brim all round. A baseball cap leaves your ears and neck bare.",
            "**Eyes:** sunglasses that block UVA and UVB. On snow, wear wraparound or glacier glasses.",
            "**Clothing:** a light, long-sleeved shirt beats sunscreen, because it doesn't wear off.",
          ] },
          { callout: "tip", title: "Some medicines make you burn faster", text: "Certain antibiotics, including doxycycline, and some other common medicines do this. Ask your pharmacist about yours." },
        ],
      },
      {
        id: "avoid",
        title: "Walking in the heat",
        blocks: [
          { p: "The Western Ghats, the Deccan, Rajasthan and the lower Himalayan valleys can be dangerously hot from March to June. Humidity makes it worse, because sweat stops cooling you." },
          { list: [
            "Start at first light, and be done or in shade by 11 am.",
            "Take it easy at first. It takes most people one to two weeks to get used to heat.",
            "Wear loose, light-coloured clothing, and wet your hat and neck when you can.",
            "Plan the day around water. Know where the next source is, and whether it's dry in summer.",
            "Children, older people, and those with heart conditions or diabetes are at higher risk.",
            "Skip the walk if you're ill, hungover or haven't slept.",
          ] },
        ],
      },
      {
        id: "drinking",
        title: "How much to drink",
        blocks: [
          { p: "Drink enough to satisfy your thirst, in regular small amounts. On days of more than six hours, or in real heat, take salt as well: salty snacks, a meal, or oral rehydration salts (ORS)." },
          { callout: "warn", title: "You can drink too much", text: "The CDC calls the old advice to force down fluids \"outdated and dangerous\". Too much water dilutes the salt in your blood. If someone has been drinking a lot and becomes confused with a normal temperature, don't give more water. Get medical help." },
        ],
      },
      {
        id: "tell",
        title: "Heat exhaustion or heatstroke?",
        blocks: [
          { table: { head: ["", "Heat exhaustion", "Heatstroke: an emergency"], rows: [
            ["Mind", "Tired, dizzy, irritable", "Confused, strange behaviour, fits, unconscious"],
            ["Skin", "Sweating, pale and clammy", "Very hot. May be dry, or still sweating if they were exercising"],
            ["Body", "Headache, nausea, cramps, thirst", "Fast breathing and heartbeat, poor coordination, collapse"],
            ["After 30 minutes of cooling", "Better", "No better"],
          ] } },
          { p: "If you're unsure, treat it as heatstroke." },
        ],
      },
      {
        id: "treat",
        title: "What to do",
        blocks: [
          { steps: [
            "**Move them** into shade or somewhere cool, and lie them down.",
            "**Take off** extra clothing, the pack and shoes.",
            "**Cool the skin:** wet it with cool water and fan hard. Put cold packs or wet cloths at the neck and armpits.",
            "**If they're awake and thinking clearly,** give water, ORS or a sports drink in sips.",
            "**Stay with them.** Heat exhaustion should ease within 30 minutes. That's the end of walking for the day.",
          ] },
          { callout: "warn", title: "Heatstroke", text: "Call 112 or start the evacuation at once, and keep cooling with all the water you have while you wait. Don't give drinks to anyone who's confused or drowsy. If they're unconscious but breathing, roll them onto their side. If they aren't breathing, start CPR." },
        ],
      },
    ],
    related: ["first-aid-and-water", "choosing-a-season", "health-conditions"],
    sources: [
      { label: "Heat exhaustion and heatstroke — NHS", url: "https://www.nhs.uk/conditions/heat-exhaustion-heatstroke/" },
      CDC_HEAT,
      { label: "Sun exposure in travellers — CDC Yellow Book", url: "https://www.cdc.gov/yellow-book/hcp/environmental-hazards-risks/sun-exposure-in-travelers.html" },
    ],
  },
  {
    slug: "sprains-and-injuries",
    title: "Sprains, falls and cuts on the trail",
    short: "Sprains & injuries",
    summary: "Telling a sprain from a break, sore knees, stopping bleeding, head injuries, and deciding whether to walk on or call for help.",
    topic: "health",
    icon: "emergency",
    updated: "2026-12-30",
    tldr: [
      "Stop, make the place safe, then look at the injury.",
      "Heavy bleeding comes first: press hard with a clean cloth and don't let go.",
      "A crack, an odd shape, numbness, or cold or blue skin points to a break. Don't walk on it.",
      "Sprains need protection, rest, cold, a bandage and raising for the first 2 to 3 days.",
      "Anyone knocked out, confused, vomiting or drowsy after a blow to the head needs a hospital.",
    ],
    sections: [
      {
        id: "first",
        title: "The first few minutes",
        blocks: [
          { steps: [
            "**Stop, and check for danger:** falling stones, a slope, a river, lightning. Don't become the second casualty.",
            "**Are they awake and breathing normally?** If not breathing, start CPR and send for help.",
            "**Look for heavy bleeding** and stop it.",
            "**Keep them still and warm.** Put a mat or pack underneath, and a jacket over them. An injured person gets cold fast, even in summer.",
            "**Tell the leader,** and write down the time and what you see.",
          ] },
          { callout: "warn", title: "After a big fall", text: "If they have neck or back pain, numbness, or weakness in an arm or leg, don't move them unless they're in danger where they are. Keep the head still and get help." },
        ],
      },
      {
        id: "bleeding",
        title: "Cuts and bleeding",
        blocks: [
          { list: [
            "**Press** firmly on the wound with a clean cloth or dressing. If blood soaks through, add another on top and keep pressing.",
            "**If something is stuck in it,** leave it there and press on either side.",
            "**Once it stops,** wash the wound with clean, treated water, pat the skin dry and cover it. Change the dressing if it gets wet or dirty.",
            "**Get medical help** if it won't stop, is deep or gaping, came from an animal, or has dirt you can't wash out.",
            "**Tetanus:** check that your jab is up to date before you travel.",
            "**Later signs of infection:** more pain, swelling, heat, pus, redness that spreads, or a fever.",
          ] },
        ],
      },
      {
        id: "sprain-break",
        title: "Sprain or break?",
        blocks: [
          { p: "Twisted ankles are among the most common trekking injuries. You often can't be sure without an X-ray, so treat it as broken if any of these is true:" },
          { list: [
            "You heard a crack",
            "It's an odd shape or points the wrong way",
            "It's numb or tingling, or the skin is blue, grey or cold",
            "They can't put weight on it or take more than a few steps",
          ] },
          { p: "**For a sprain,** use PRICE for the first 2 to 3 days:" },
          { list: [
            "**Protect** it with a support or a firm boot.",
            "**Rest** it: no more walking than you must.",
            "**Ice:** something cold wrapped in cloth, for up to 20 minutes every 2 to 3 hours. Snow in a bag works; never put it straight on the skin.",
            "**Compress** with a bandage: snug, not tight. Loosen it if the toes go numb, cold or blue.",
            "**Elevate** it on a pack.",
          ] },
          { p: "Paracetamol helps with the pain. Avoid heat, alcohol and massage for the first couple of days." },
          { p: "**For a possible break,** don't try to straighten it. Pad and support it in the position you find it, take off rings, watches and anything tight, check that fingers or toes stay warm and pink, and arrange to get them carried out." },
        ],
      },
      {
        id: "knees",
        title: "Sore knees",
        blocks: [
          { p: "Knees usually complain on long descents, when each step lands with more than your body weight." },
          { list: [
            "Shorten your steps, keep your knees soft and take zigzags, not short cuts.",
            "Use two trekking poles, set a little longer for going down.",
            "Move weight to the mule bag. A lighter pack helps at once.",
            "Train for descents: stairs down, step-downs and squats, in the weeks before. See [Getting fit](/adventurepedia/getting-fit#exercises).",
            "A knee that locks, gives way or swells up quickly needs a doctor, not a strap.",
          ] },
        ],
      },
      {
        id: "head",
        title: "Blows to the head",
        blocks: [
          { p: "Get them to a hospital urgently if, after a knock to the head, they:" },
          { list: [
            "were knocked out, or can't stay awake",
            "are confused, behave oddly, or have trouble speaking, seeing, walking or balancing",
            "have a fit, or new weakness or numbness",
            "vomit, or have a headache that gets worse",
            "have clear fluid or blood coming from the ears or nose",
            "fell from more than about a metre, or take blood thinners",
          ] },
          { p: "If they seem fine, stop for the day and keep someone with them for at least 24 hours. At altitude, a headache and vomiting could be the height or the injury. Either way, the answer is to go down." },
        ],
      },
      {
        id: "decide",
        title: "Walk on, walk out or call for help?",
        blocks: [
          { table: { head: ["What you see", "What to do"], rows: [
            ["Small cut, mild sprain, can walk almost normally", "Treat it, lighten their pack, and go on slowly if the ground is easy"],
            ["Limping, painful, slower by the hour", "Head for the nearest road, not the next camp"],
            ["Can't bear weight, possible break, deep wound", "Stop. Keep them warm and send for a stretcher, mule or vehicle"],
            ["Head injury, heavy bleeding, bad fall, trouble breathing", "Emergency. Call 112 or use the operator's rescue plan now"],
          ] } },
          { p: "A first-aid course teaches this far better than a page can. Indian Red Cross and St John Ambulance branches run them, and several mountaineering schools teach wilderness first aid." },
        ],
      },
    ],
    related: ["first-aid-and-water", "insurance-and-emergencies", "boots-and-feet"],
    appliesTo: ["Trekking", "Mountaineering"],
    sources: [
      { label: "Sprains and strains — NHS", url: "https://www.nhs.uk/conditions/sprains-and-strains/" },
      { label: "Broken ankle — NHS", url: "https://www.nhs.uk/conditions/broken-ankle/" },
      { label: "Cuts and grazes — NHS", url: "https://www.nhs.uk/conditions/cuts-and-grazes/" },
      { label: "Head injury and concussion — NHS", url: "https://www.nhs.uk/conditions/head-injury-and-concussion/" },
    ],
  },

  // ── Safety & emergencies ────────────────────────────────────────────────────
  {
    slug: "mountain-weather",
    title: "Mountain weather and lightning",
    short: "Weather & lightning",
    summary: "Where to find a real forecast in India, reading the sky, what the warning colours mean, and what to do when you hear thunder.",
    topic: "safety",
    icon: "weather",
    updated: "2026-12-30",
    tldr: [
      "Check the India Meteorological Department's warnings the evening before and again that morning.",
      "Be off passes, peaks and ridges by early afternoon.",
      "If you can hear thunder, you're close enough to be struck. Turn back then, not when the rain starts.",
      "A tent gives no protection from lightning. A hard-topped vehicle or a proper building does.",
      "Wait 30 minutes after the last thunder before you go back up.",
    ],
    sections: [
      {
        id: "forecast",
        title: "Finding a forecast you can trust",
        blocks: [
          { list: [
            "**India Meteorological Department (IMD):** district forecasts, short-range \"nowcasts\" and colour-coded warnings, at [mausam.imd.gov.in](https://mausam.imd.gov.in/). This is the one that officials act on.",
            "**Damini app:** made by the government's tropical weather institute in Pune. It alerts you to lightning within 20 km and 40 km.",
            "**Phone weather apps:** often give the forecast for the nearest town, which may be 2,000 m below your camp. Check what height it's for.",
            "**Local people:** your leader, shepherds and shopkeepers know which cloud means trouble in their valley.",
          ] },
          { table: { head: ["IMD colour", "Meaning", "For a trekker"], rows: [
            ["Green", "No warning", "Go, and keep watching the sky"],
            ["Yellow", "Be aware", "Go with a shorter plan and a way out"],
            ["Orange", "Be prepared", "Stay low. Put off passes, summits and long drives"],
            ["Red", "Take action", "Don't set out"],
          ] } },
          { p: "The last column is our advice; the warnings themselves come from IMD. No signal on the trek? Agree before you leave how your leader will get forecasts." },
        ],
      },
      {
        id: "height",
        title: "How height changes the weather",
        blocks: [
          { list: [
            "**It gets colder:** roughly 6 to 7°C for every 1,000 m you climb. 20°C in the valley can mean freezing at 3,000 m above it.",
            "**Wind steals heat.** A breezy pass feels far colder than the thermometer says.",
            "**Afternoons are worse.** Sun heats the slopes, air rises, and cloud builds from late morning. That's why trekkers start early.",
            "**It's local.** One valley can be soaked while the next stays dry.",
          ] },
        ],
      },
      {
        id: "signs",
        title: "Signs that it's turning",
        blocks: [
          { list: [
            "Cotton-wool clouds growing taller than they are wide before noon",
            "A dark, flat cloud base, or a cloud top spreading like an anvil",
            "Wind that suddenly drops, changes direction or turns cold",
            "Cloud pouring over a ridge or filling the valley below you",
            "A ring around the sun or moon, with high thin cloud thickening: bad weather may come within a day or so",
            "Distant thunder, or static on your hair or metal poles. Static means danger right now",
          ] },
        ],
      },
      {
        id: "lightning",
        title: "When you hear thunder",
        blocks: [
          { p: "Nowhere outdoors is safe in a thunderstorm; some places are just less bad. The best protection is a turnaround time that gets you down before storms build." },
          { steps: [
            "**Go down at once.** Leave peaks, ridges, passes and open ground. Take the side of the mountain without cloud over it, if you can choose.",
            "**Get inside** a proper building or a hard-topped vehicle if there's one in reach. Open shelters, tents, small huts, cave mouths and overhangs don't protect you.",
            "**If there's nothing,** find a dry dip or a stand of low trees of even height. Keep away from lone or tall trees, water, wire fences and railings.",
            "**Spread out,** at least 7 m apart, so one strike can't hurt everyone.",
            "**Put down metal poles and ice axes,** and move away from them.",
            "**Wait 30 minutes** after the last thunder.",
          ] },
          { p: "**How far away is it?** Count the seconds between the flash and the bang and divide by three: that's the distance in kilometres. Don't rely on it. The next strike can land somewhere else." },
          { callout: "warn", title: "If it's striking around you and you can't move", text: "As a last resort, crouch or sit with your feet together on your pack or foam mat. Never lie flat: current running through the ground causes about half of lightning injuries. This lowers the risk a little. It doesn't make you safe." },
        ],
      },
      {
        id: "struck",
        title: "If someone is struck",
        blocks: [
          { list: [
            "They don't hold a charge. It's safe to touch them.",
            "**If several are hurt, go first to anyone who isn't breathing,** and start CPR. People struck by lightning can survive this if someone starts quickly.",
            "Move everyone to safer ground if the storm is still close.",
            "Check for burns, broken bones and head injuries. Keep them warm.",
            "Everyone who's been struck needs a hospital, even if they seem fine.",
          ] },
        ],
      },
    ],
    related: ["monsoon-hazards", "trail-craft", "choosing-a-season"],
    appliesTo: ["Trekking", "Mountaineering"],
    sources: [
      { label: "India Meteorological Department: forecasts and warnings", url: "https://mausam.imd.gov.in/" },
      { label: "Lightning warnings and the Damini app — Ministry of Earth Sciences", url: "https://pib.gov.in/PressReleasePage.aspx?PRID=1813993" },
      { label: "Lightning risk management for backcountry campers and hikers — US National Weather Service (PDF)", url: "https://www.weather.gov/media/owlie/backcountry_lightning.pdf" },
      { label: "Lightning safety — US National Park Service", url: "https://www.nps.gov/articles/lightning-safety.htm" },
    ],
  },
  {
    slug: "monsoon-hazards",
    title: "Landslides, flash floods and cloudbursts",
    short: "Monsoon hazards",
    summary: "Where not to camp or stop, the warning signs of a landslide or flood, what to do in the moment, and when to call the trip off.",
    topic: "safety",
    icon: "water",
    updated: "2026-12-30",
    tldr: [
      "Don't camp in dry stream beds, on river banks or below bare, broken slopes.",
      "A stream that suddenly rises, drops or turns muddy is a warning. Move uphill, away from the channel.",
      "Never walk or drive through moving water. 15 cm can knock you down.",
      "In a landslide's path, move uphill and out of it as fast as you can.",
      "An orange or red rain warning is a reason to stay put.",
    ],
    sections: [
      {
        id: "when",
        title: "When and where",
        blocks: [
          { p: "The risk is highest from July to mid-September on the Himalaya's southern slopes, in the Northeast and in the Western Ghats. Heavy rain at any time of year can bring it on, and so can an earthquake. A **cloudburst** drops a huge amount of rain on a small area in about an hour, and the flood can arrive in a valley where it hasn't rained at all." },
          { p: "The rain-shadow regions such as Ladakh and Spiti are drier and safer to plan around, but not immune. See [The monsoon question](/adventurepedia/choosing-a-season#monsoon)." },
        ],
      },
      {
        id: "camp",
        title: "Choosing where to camp and stop",
        blocks: [
          { list: [
            "Stay well above the river, not on its gravel or sand, however flat it looks.",
            "Look for old flood lines: grass and sticks caught in bushes, or fresh mud.",
            "Avoid the mouths of gullies, and fans of boulders. Boulders arrive there in floods.",
            "Avoid slopes with fresh scars, new cracks, leaning trees or water coming out in new places.",
            "Agree which way everyone would go, uphill, if there's an alarm at night. Many people killed by landslides were asleep.",
          ] },
        ],
      },
      {
        id: "signs",
        title: "Warning signs",
        blocks: [
          { table: { head: ["What you notice", "What it can mean"], rows: [
            ["A low rumble that grows louder", "A landslide or flood on its way"],
            ["Trees cracking, or boulders knocking together", "Debris moving above you"],
            ["A stream suddenly rising, dropping or turning from clear to muddy", "A blockage or a slide upstream. Water may follow"],
            ["Small stones trickling down", "The slope is moving. Bigger rocks may be next"],
            ["Heavy rain or black cloud upstream", "A flash flood, even if it's dry where you are"],
          ] } },
        ],
      },
      {
        id: "act",
        title: "What to do",
        blocks: [
          { steps: [
            "**Flood or debris in a valley:** drop your pack if it slows you, and go uphill, out of the channel. Don't try to outrun it downstream.",
            "**Landslide coming:** get out of its path, uphill if you can.",
            "**Can't get out of the way of falling stones?** Get behind something solid, curl up, and protect your head with your arms or pack.",
            "**Afterwards, stay away from the slide.** More often follows. Look for injured people from its edge, and tell rescuers where they are.",
            "**Call 112** when you have signal, and message home that you're safe.",
          ] },
        ],
      },
      {
        id: "roads",
        title: "On the road",
        blocks: [
          { list: [
            "Never drive or walk through moving water. About 15 cm can knock you over, and 30 cm can carry off a car.",
            "Never cross a bridge while a flood or debris flow is coming towards it.",
            "At a fresh slide, wait where the police or road crew tell you, away from the slope. Don't climb over the debris.",
            "Cross an open slide zone one vehicle at a time, without stopping, and only when you're told to.",
            "If the road is shut, turn round and find a room early, before everyone else does.",
          ] },
        ],
      },
      {
        id: "call-off",
        title: "When to call it off",
        blocks: [
          { p: "Put it off if there's an orange or red rain warning for the district, if it has rained hard for several days, if the road to the trailhead is closing on and off, or if local people say no. In some districts, trekking is banned while a warning is in force: see [Local bans](/adventurepedia/permits-and-documents#local-orders)." },
        ],
      },
    ],
    related: ["mountain-weather", "getting-to-the-trailhead", "trail-craft"],
    sources: [
      READY_LANDSLIDE,
      { label: "Floods — Ready.gov", url: "https://www.ready.gov/floods" },
      { label: "India Meteorological Department: forecasts and warnings", url: "https://mausam.imd.gov.in/" },
    ],
  },
  {
    slug: "snow-and-avalanches",
    title: "Snow travel and avalanches",
    short: "Snow & avalanches",
    summary: "India's avalanche bulletins, the slopes that slide, the warning signs, the kit a group needs, and what to do in the first ten minutes.",
    topic: "safety",
    icon: "snow",
    updated: "2026-12-30",
    tldr: [
      "Avalanches start on snow slopes steeper than about 30 degrees, and run onto the flat ground below.",
      "Most happen during or soon after heavy snow, strong wind or a sudden thaw.",
      "Fresh avalanches, cracks shooting through the snow, or a \"whumpf\" sound mean: get off and away.",
      "Read the official avalanche bulletin for your district before a winter trek.",
      "Someone buried has the best chance in the first 10 minutes. Your group is the rescue.",
    ],
    sections: [
      {
        id: "bulletin",
        title: "Check the bulletin",
        blocks: [
          { p: "The Defence Geoinformatics Research Establishment (DGRE), part of the defence research body DRDO, issues avalanche warning bulletins in the snow season. They cover districts in Jammu and Kashmir, Ladakh, Himachal Pradesh, Uttarakhand and Sikkim, and each runs for 24 hours from 5 pm. Search for \"DGRE avalanche warning bulletin\", or ask your operator for today's." },
          { table: { head: ["Level", "DGRE's description", "What it says about moving"], rows: [
            ["1 Green", "Generally safe", "Valleys are generally safe. Snow-loaded slopes only in the early morning, with care"],
            ["2 Yellow", "Partly unsafe", "Valleys only, with care. Avoid snow-loaded slopes"],
            ["3 Orange", "Unsafe", "Selected safer valley routes only, with extreme care"],
            ["4 Red", "Highly unsafe", "Stop all movement"],
            ["5 Black", "Extremely unsafe", "Stop all movement and leave avalanche areas"],
          ] } },
          { callout: "warn", title: "A district is a big place", text: "The bulletin can't see your slope. DGRE itself says to take care at every level, because snow and weather change quickly." },
        ],
      },
      {
        id: "terrain",
        title: "Slopes that slide",
        blocks: [
          { list: [
            "**Steepness:** most avalanches start on slopes between about 30 and 45 degrees, much like a black ski run.",
            "**What's above counts.** You can be on flat ground and still be hit by a slope overhead.",
            "**Gullies and bowls** collect wind-blown snow and bury people deeper.",
            "**Clues that it slides often:** a treeless strip through forest, or trees bent downhill or stripped of branches on one side.",
            "**Cornices** can break further back than you'd expect. Stay well away from the edge, and don't stop beneath one.",
          ] },
        ],
      },
      {
        id: "flags",
        title: "Red flags",
        blocks: [
          { list: [
            "Avalanches on nearby slopes in the last day or two",
            "Cracks shooting out from your feet",
            "A \"whumpf\", or a hollow, drum-like sound",
            "Heavy snowfall or rain. It can stay dangerous for several days",
            "Strong wind piling snow into smooth, rounded drifts",
            "A sudden thaw, rain on snow, or strong sun on a slope",
          ] },
          { p: "See any of these and keep off steep snow, and out from under it. Having no red flags doesn't prove that a slope is safe: some weak layers last for weeks." },
        ],
      },
      {
        id: "travel",
        title: "Travelling on snow",
        blocks: [
          { list: [
            "Go with a leader trained in snow, and turn back when they say so.",
            "Start early and cross sunny slopes while they're frozen.",
            "Cross a suspect slope one at a time, from one safe spot to the next, with everyone else watching.",
            "Put on microspikes before the icy bit. They're not enough on steep, hard snow, which needs crampons, an ice axe and training.",
            "Never slide down for fun unless the leader has checked where it ends.",
            "Don't step on snow bridges over streams late in the day. They melt from below.",
          ] },
        ],
      },
      {
        id: "kit",
        title: "Rescue kit",
        blocks: [
          { p: "Anyone going into avalanche terrain should carry all three, and have practised with them: a **transceiver** to find a buried person, a **probe** to pin down where they are, and a **shovel** to dig. One without the others is little use. Most Indian snow treks avoid avalanche terrain instead of carrying this kit. Ask your operator which slopes on the route can slide, and what they do about them." },
        ],
      },
      {
        id: "caught",
        title: "If an avalanche hits",
        blocks: [
          { steps: [
            "**If you're caught:** shout, try to get off to the side, and fight to stay near the surface. As it slows, put a hand in front of your face to make space to breathe.",
            "**If you're watching:** keep your eyes on the person, and fix the place you last saw them.",
            "**Check it's safe** from a second slide, then search downhill from that point. Look for clothing or kit on the surface, and use transceivers if you have them.",
            "**Dig fast.** Uncover the face and chest first, and clear the airway. Start CPR if they're not breathing.",
            "**Send for help** without stopping the search if there are enough of you.",
          ] },
          { p: "A Swiss study of 40 years of accidents found that about 9 in 10 people survived if they were dug out within 10 minutes. Between 10 and 30 minutes, that fell to about 3 in 10. Outside help almost never arrives that fast." },
          { callout: "tip", title: "Learn it properly", text: "Reading isn't training. If you plan to ski, climb or trek in steep winter terrain, take an avalanche course first. Ask the national mountaineering institutes and ski schools in Gulmarg, Manali and Auli." },
        ],
      },
    ],
    related: ["cold-injuries", "mountain-weather", "lost-or-separated"],
    appliesTo: ["Trekking", "Mountaineering"],
    sources: [
      { label: "Avalanche warning bulletin, with the danger scale (April 2026) — DGRE, DRDO (PDF)", url: "https://drdo.gov.in/drdo/sites/default/files/avalanche_warning_bulletin/DGRE_AWB_25-Apr-2026.pdf" },
      { label: "Basic avalanche safety — Colorado Avalanche Information Center", url: "https://avalanche.state.co.us/basic-avalanche-safety-info" },
      { label: "Avalanche red flags — Avalanche.org", url: "https://avalanche.org/avalanche-tutorial/red-flags.php" },
      { label: "Avalanche survival in Switzerland, 1981 to 2020 — JAMA Network Open", url: "https://jamanetwork.com/journals/jamanetworkopen/fullarticle/2824053" },
    ],
  },
  {
    slug: "lost-or-separated",
    title: "Lost or separated: what to do",
    short: "Lost or separated",
    summary: "How to avoid losing the trail, the four steps when you do, signalling for help without a phone, and getting through a night out.",
    topic: "safety",
    icon: "compass",
    updated: "2026-12-30",
    tldr: [
      "The moment you're unsure, stop. Stay calm and stay put.",
      "Only go back if you're certain of the way to the last place you knew.",
      "Six whistle blasts or torch flashes in a minute, then a minute's pause, means \"help\".",
      "Get warm and sheltered before dark. Cold is a bigger danger than hunger.",
      "Tell someone your route and return time before every trek.",
    ],
    sections: [
      {
        id: "avoid",
        title: "Not getting lost",
        blocks: [
          { list: [
            "**Leave your plan** with someone at home and with your hotel or homestay: route, group, and when to raise the alarm.",
            "**Carry the trail offline** on your phone, and check it at every junction: [Offline maps](/adventurepedia/offline-maps).",
            "**Stay between the leader and the sweep.** Wait at junctions until the person behind has seen you.",
            "**Say so** before you step off the trail for the toilet or a photo, and leave your pack where people can see it.",
            "**Look back often.** The way home looks different.",
            "**Don't follow an animal track, a shortcut or strangers** because it seems quicker.",
          ] },
        ],
      },
      {
        id: "stop",
        title: "When you realise: STOP",
        blocks: [
          { steps: [
            "**Stop.** Sit down, drink some water, eat something. Panic makes people walk further from the trail.",
            "**Think.** When were you last sure where you were? What did you pass since then?",
            "**Observe.** Check your offline map: GPS works without signal. Look for landmarks, listen for water, voices or bells. Note the weather and how much daylight is left.",
            "**Plan.** If you're very confident of the way back to the last known point, go slowly, marking your way. If not, stay where you are.",
          ] },
          { callout: "warn", title: "Don't follow a stream down", text: "In the Himalaya and the Western Ghats, streams drop into gorges and over waterfalls. People get stuck there, or fall." },
        ],
      },
      {
        id: "stay",
        title: "When to stay put",
        blocks: [
          { p: "Stay if you're not sure of the way, if it's getting dark, if visibility is poor, or if you're hurt or worn out. Your group will come back along the trail, and a person who stays still is much easier to find." },
          { list: [
            "Move only to be safer or easier to see: off a ridge in a storm, or to a clearing near the trail.",
            "Spread out something bright. Tie a cloth where it can be seen from above and below.",
            "Never split up a group that's lost together.",
          ] },
        ],
      },
      {
        id: "signal",
        title: "Calling for help",
        blocks: [
          { list: [
            "**Phone:** try **112** even with no bars showing, since another network may carry the call. A text can get through when a call can't. Give your GPS position from the map app.",
            "**Whistle or torch:** six blasts or flashes in a minute, wait a minute, repeat. Three in a minute is the reply. Keep going after you hear it, so they can find you.",
            "**Helicopter:** hold both arms up in a Y for \"yes, I need help\". One arm up and one down, making an N, means \"no\". Stay well clear of the rotors, and tie down anything loose.",
            "**Save your phone:** airplane mode, screen dim, and keep it warm.",
          ] },
        ],
      },
      {
        id: "night",
        title: "Getting through a night out",
        blocks: [
          { steps: [
            "**Find shelter while there's light:** out of the wind, away from streams, gullies and steep slopes.",
            "**Put on everything warm and dry,** with your rain jacket on the outside, and cover your head.",
            "**Sit on your pack,** dry leaves or branches. The ground takes your heat faster than the air.",
            "**Huddle together,** with the coldest person in the middle.",
            "**Eat and sip.** Drink stream water if that's all there is: thirst is the nearer risk, and an upset stomach can be treated later.",
            "**Signal** every so often through the night, and again at first light.",
          ] },
          { p: "What makes this night bearable is what's in your day pack: a warm layer, rain jacket, headtorch, whistle, foil blanket, water and snacks. Carry them even on a short day: [Your day pack](/adventurepedia/what-to-pack#daypack)." },
        ],
      },
      {
        id: "someone-missing",
        title: "If someone in your group is missing",
        blocks: [
          { steps: [
            "Stop the whole group and note the time and place they were last seen.",
            "Whistle and call, then listen in silence.",
            "Send two capable people back along the trail with a set time to return. Never one alone.",
            "Keep everyone else together, warm and in one place.",
            "If you don't find them quickly, or if it's near dark, cold or dangerous, call 112 and the operator. Don't wait until morning.",
          ] },
        ],
      },
    ],
    related: ["offline-maps", "trail-craft", "insurance-and-emergencies"],
    appliesTo: ["Trekking", "Mountaineering"],
    sources: [
      { label: "If you get lost — US Forest Service", url: "https://www.fs.usda.gov/visit/know-before-you-go/if-you-get-lost" },
      { label: "Mountain safety and distress signals — Ordnance Survey", url: "https://getoutside.ordnancesurvey.co.uk/guides/mountain-safety" },
    ],
  },
];
