// Reads every public page the way a visitor's browser gets it and lists small slips: dead links and
// anchors, "1 operators", "0 km", "3,800m", doubled words, stray code or markdown in the text,
// missing titles, descriptions, headings and alt text, repeated ids.
// Run it against a running site: node scripts/audit-pages.mjs [http://localhost:3000]
// (no writes, a few requests at a time). Exits 1 when it finds something.
const B = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "");
const sitemap = await (await fetch(B + "/sitemap.xml")).text();
const urls=[...new Set([...[...sitemap.matchAll(/<loc>https?:\/\/[^/<]+([^<]*)/g)].map((m) => m[1] || "/"),"/auth/login","/auth/signup","/auth/forgot-password","/auth/operator-signup","/map","/bot","/stories/submit","/adventurepedia/offline-maps"])];
const issues={},links=new Map(),titles={},descs={};const add=(k,u,x)=>((issues[k]??={})[x]??=new Set()).add(u);
const pages={};
const dec=t=>t.replace(/&#x27;|&#39;/g,"'").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&nbsp;/g," ").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/<!-- -->/g,"");
const q=[...urls];await Promise.all(Array.from({length:6},async()=>{while(q.length){const u=q.shift();const r=await fetch(B+u,{redirect:"manual"});const h=await r.text();pages[u]=h;if(r.status!==200){add("status",u,r.status+" "+(r.headers.get("location")||""));if(r.status!==404)continue}
 const body=h.slice(h.indexOf("<body")).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<template[\s\S]*?<\/template>/g,"");
 const t=dec(h.match(/<title>(.*?)<\/title>/)?.[1]??"");(titles[t]??=[]).push(u);if(t.length>70)add("long title",u,t.length+": "+t);if((t.match(/Trail to Tides/g)||[]).length>1)add("title twice",u,t);
 const d=dec(h.match(/<meta name="description" content="(.*?)"/)?.[1]??"");(descs[d]??=[]).push(u);if(!d)add("no description",u,"");if(d.length>200)add("long description",u,d.length+"");
 if(!u.startsWith("/auth/")&&!/rel="canonical"/.test(h))add("no canonical",u,"");
 const h1=(body.match(/<h1/g)||[]).length;if(h1!==1)add("h1 count",u,h1);
 const hs=[...body.matchAll(/<h([1-6])/g)].map(m=>+m[1]);for(let i=1;i<hs.length;i++)if(hs[i]>hs[i-1]+1){add("heading jump",u,`h${hs[i-1]}→h${hs[i]}`);break}
 const ids=[...body.matchAll(/\sid="([^"]+)"/g)].map(m=>m[1]);for(const x of new Set(ids.filter((x,i)=>ids.indexOf(x)!==i)))add("dup id",u,x);
 for(const m of body.matchAll(/<img(?![^>]*\salt=)[^>]*>/g))add("img no alt",u,m[0].slice(0,100));
 for(const m of body.matchAll(/<a\s[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g)){const href=dec(m[1]);(links.get(href)??links.set(href,new Set()).get(href)).add(u);const tx=m[2].replace(/<[^>]+>/g,"").trim();if(!tx&&!/aria-label|title=|alt="[^"]+"/.test(m[0]))add("empty link",u,m[0].slice(0,120))}
 for(const m of body.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)){if(!m[2].replace(/<[^>]+>/g,"").trim()&&!/aria-label|title=/.test(m[1]+m[2]))add("unnamed button",u,m[0].slice(0,140))}
 // block text
 const text=dec(body.replace(/<\/(p|div|li|h\d|dd|dt|td|th|section|button|a|summary|label|option|tr|ul)>/g,"\n").replace(/<br\/?>/g,"\n").replace(/<[^>]+>/g,""));
 for(const line of text.split("\n").map(s=>s.trim()).filter(Boolean)){
  for(const [k,re] of [["undefined/NaN",/\b(undefined|NaN|null|\[object|Infinity|Invalid Date)\b/],["double word",/\b([a-z]{2,}) \1\b/i],["plural 1",/(?<![\d.,–-])\b1 (days|nights|adventures|treks|operators|reviews|stories|photos|guides|people|others|places|badges|weeks|months|hours|members|matches|departures|stops)\b/],["zero",/(?<![\d.,])\b0 (days|adventures|reviews|operators|treks|guides|km away)\b/],["dbl punct",/[,;:]\.|\.\.(?!\.)(?<!\.\.\.)|,,|\s[,.;:!?](\s|$)|\?\.|\(\)|\( | \)/],["a/an",/\ba (easy|overnight|extreme|advanced|adventure|open|8|11|18|hour)\b|\ban (hard|moderate|trek|day|weekend)\b/i],["lower start",/\.\s+[a-z]{3,}/],["US spelling",/\b(color|center|favorite|organize|traveler|meters|kilometers|gray)s?\b/i],["markdown",/\*\*|\]\(|__|`/],["placeholder",/lorem ipsum|\bTODO\b|\bTBD\b|FIXME/],["unit without space",/\d(m|km)\b(?!\/)/],["season dash",/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) – (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/],["template",/\$\{|\{\{|%s/],["straight dash",/\w - \w/],["double space",/\S {2,}\S/]]){const m=line.match(re);if(m){const i=m.index;add(k,u,line.slice(Math.max(0,i-35),i+45))}}}
}}));
for(const [t,u] of Object.entries(titles))if(u.length>1)add("same title",u.slice(0,4).join(" "),t);
for(const [t,u] of Object.entries(descs))if(u.length>1&&t)add("same description",u.slice(0,4).join(" "),t.slice(0,60));
// links
const inter=[...links.keys()].filter(x=>x.startsWith("/"));const lq=[...new Set(inter.map(x=>x.split("#")[0]).filter(Boolean))];const st={};
await Promise.all(Array.from({length:8},async()=>{while(lq.length){const u=lq.shift();if(u.startsWith("/_next")||u.startsWith("/api"))continue;const r=await fetch(B+u,{redirect:"manual"});st[u]=r.status;if(r.status>=300&&!(r.headers.get("location")??"").includes("/auth/login"))add("link "+r.status,[...inter.filter(x=>x.split("#")[0]===u).flatMap(x=>[...links.get(x)])].slice(0,3).join(" "),u+" → "+(r.headers.get("location")||""));if(!pages[u])pages[u]=await r.text()}}));
for(const [h,us] of links){const m=h.match(/^([^#]*)#(.+)$/);if(!m||/^http|^mailto|^tel/.test(h))continue;for(const u of m[1]?[m[1]]:[...us].slice(0,3)){const p=pages[u]??pages[u.split("?")[0]];if(p&&!p.includes(`id="${m[2]}"`)&&!p.includes(`"id":"${m[2]}"`)&&!p.includes(`\\"key\\":\\"${m[2]}\\"`))add("dead anchor",[...us].slice(0,2).join(" "),h)}}
for(const h of links.keys())if(!/^(\/|#|https?:|mailto:|tel:)/.test(h))add("odd href",[...links.get(h)][0],h);
for(const [k,v] of Object.entries(issues)){const e=Object.entries(v);console.log(`\n## ${k} (${e.length})`);for(const [x,us] of e.slice(0,k==="US spelling"||k==="double space"||k==="lower start"?12:14))console.log(" ",x,"|",[...us].slice(0,2).join(" "),us.size>2?"+"+(us.size-2):"")}
console.log(`\n${Object.keys(pages).length} pages read, ${Object.values(issues).reduce((n, v) => n + Object.keys(v).length, 0)} things to look at`);
process.exitCode = Object.keys(issues).length ? 1 : 0;
