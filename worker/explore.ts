import type { Env } from "./index";
import { MAX_WAITING, get, mayRead } from "./checker.ts";
import { abroad, quietPage, sniff, strength, type Find } from "./sniff.ts";
import { pageText } from "./sweep.ts";
import type { Report } from "./departments";

/*
  The explorer (24 December 2026, owner: "a bigger sweep"). The checker only opens pages we already know; the explorer goes to the front door of shops,
  looks for the link to their offers, reads that page as well, and puts what it finds on the owner's desk. Nothing goes live without his yes.
  Manners: our own name (Radar4LifeBot), robots.txt first, two pages per shop, once in three days (once a day in the sale weeks), and a shop that says no is left alone for two weeks.
*/
export const SHOPS: [name: string, host: string, category: string][] = ([
  ["fashion", `Crew Clothing=www.crewclothing.co.uk|FatFace=www.fatface.com|Joules=www.joules.com|White Stuff=www.whitestuff.com|Superdry=www.superdry.com|Barbour=www.barbour.com|Hobbs=www.hobbs.com|Phase Eight=www.phase-eight.com|Monsoon=www.monsoon.co.uk|Accessorize=www.accessorize.com|Reiss=www.reiss.com|Ted Baker=www.tedbaker.com|Jigsaw=www.jigsaw-online.com|Mint Velvet=www.mintvelvet.com|Sweaty Betty=www.sweatybetty.com|Lucy & Yak=lucyandyak.com|Thought=www.wearethought.com|Passenger=www.passenger-clothing.com|Finisterre=finisterre.com|Blacks=www.blacks.co.uk|Millets=www.millets.co.uk|GO Outdoors=www.gooutdoors.co.uk|Cotswold Outdoor=www.cotswoldoutdoor.com|Ellis Brigham=www.ellis-brigham.com|Craghoppers=www.craghoppers.com|Regatta=www.regatta.com|Trespass=www.trespass.com|Moss=www.moss.co.uk|Charles Tyrwhitt=www.charlestyrwhitt.com|TM Lewin=www.tmlewin.co.uk|Hawes & Curtis=www.hawesandcurtis.co.uk|Suit Direct=www.suitdirect.co.uk|Debenhams=www.debenhams.com|Roman=www.roman.co.uk|Bonmarche=www.bonmarche.co.uk|Peacocks=www.peacocks.co.uk|Matalan=www.matalan.co.uk|Clarks=www.clarks.com|Hotter=www.hotter.com|Pavers=www.pavers.co.uk|Shoe Zone=www.shoezone.com|Vivobarefoot=www.vivobarefoot.com|Skechers=www.skechers.co.uk|Footasylum=www.footasylum.com|Wynsors=www.wynsors.com|Deichmann=www.deichmann.com|Bravissimo=www.bravissimo.com|Boux Avenue=www.bouxavenue.com|Radley=www.radley.co.uk|Osprey London=www.ospreylondon.com|Ernest Jones=www.ernestjones.co.uk|H.Samuel=www.hsamuel.co.uk|Beaverbrooks=www.beaverbrooks.co.uk|Abbott Lyon=www.abbottlyon.com|Monica Vinader=www.monicavinader.com|Evans Cycles=www.evanscycles.com|SportsShoes=www.sportsshoes.com|Start Fitness=www.startfitness.co.uk|Next=www.next.co.uk|River Island=www.riverisland.com|Office=www.office.co.uk|JD Sports=www.jdsports.co.uk`],
  ["home", `Dreams=www.dreams.co.uk|Bensons for Beds=www.bensonsforbeds.co.uk|Silentnight=www.silentnight.co.uk|Simba=simbasleep.com|Panda London=mypandalife.com|Soak & Sleep=www.soakandsleep.com|Furniture Village=www.furniturevillage.co.uk|DFS=www.dfs.co.uk|ScS=www.scs.co.uk|Oak Furnitureland=www.oakfurnitureland.co.uk|Loaf=loaf.com|Swoon=www.swooneditions.com|Cox & Cox=www.coxandcox.co.uk|Garden Trading=www.gardentrading.co.uk|Graham & Green=www.grahamandgreen.co.uk|Rockett St George=www.rockettstgeorge.co.uk|Dusk=dusk.com|Christy=www.christy.co.uk|Julian Charles=www.juliancharles.co.uk|Le Creuset=www.lecreuset.co.uk|ProCook=www.procook.co.uk|Lakeland=www.lakeland.co.uk|Denby=www.denbypottery.com|Emma Bridgewater=www.emmabridgewater.co.uk|Portmeirion=www.portmeirion.co.uk|Victoria Plum=victoriaplum.com|Victorian Plumbing=www.victorianplumbing.co.uk|Toolstation=www.toolstation.com|Screwfix=www.screwfix.com|Crocus=www.crocus.co.uk|Thompson & Morgan=www.thompson-morgan.com|Suttons=www.suttons.co.uk|Dobbies=www.dobbies.com|Yankee Candle=www.yankeecandle.co.uk|The Range=www.therange.co.uk|Wickes=www.wickes.co.uk|Habitat=www.habitat.co.uk|The White Company=www.thewhitecompany.com`],
  ["beauty", `Elemis=uk.elemis.com|Liz Earle=uk.lizearle.com|L'Occitane=uk.loccitane.com|Rituals=www.rituals.com|Beauty Bay=www.beautybay.com|Revolution=www.revolutionbeauty.com|Trinny London=trinnylondon.com|NEOM=www.neomorganics.com|The Fragrance Shop=www.thefragranceshop.co.uk|The Perfume Shop=www.theperfumeshop.com|Perfume Direct=www.perfumedirect.com|Escentual=www.escentual.com|Savers=www.savers.co.uk|Superdrug=www.superdrug.com|Lush=www.lush.com|Myprotein=www.myprotein.com|Bulk=www.bulk.com`],
  ["tech", `Laptops Direct=www.laptopsdirect.co.uk|Appliances Direct=www.appliancesdirect.co.uk|Box=box.co.uk|Ebuyer=www.ebuyer.com|Scan=www.scan.co.uk|Overclockers=www.overclockers.co.uk|Richer Sounds=www.richersounds.com|Sevenoaks=www.sevenoakssoundandvision.co.uk|Wex=www.wexphotovideo.com|Park Cameras=www.parkcameras.com|Shark=sharkclean.co.uk|Ninja=ninjakitchen.co.uk|Hughes=www.hughes.co.uk|Marks Electrical=markselectrical.co.uk|Back Market=www.backmarket.co.uk|musicMagpie=www.musicmagpie.co.uk|AO=ao.com|Argos=www.argos.co.uk|Very=www.very.co.uk`],
  ["shopping", `Hamleys=www.hamleys.com|Build-A-Bear=www.buildabear.co.uk|JoJo Maman Bebe=www.jojomamanbebe.co.uk|Mamas & Papas=www.mamasandpapas.com|Frugi=www.welovefrugi.com|BargainMax=www.bargainmax.co.uk|Smyths Toys=www.smythstoys.com|The Entertainer=www.thetoyshop.com|Blackwell's=blackwells.co.uk|Foyles=www.foyles.co.uk|World of Books=www.worldofbooks.com|Moonpig=www.moonpig.com|Funky Pigeon=www.funkypigeon.com|thortful=www.thortful.com|Scribbler=www.scribbler.com|Cass Art=www.cassart.co.uk|Hobbycraft=www.hobbycraft.co.uk|Photobox=www.photobox.co.uk|Snapfish=www.snapfish.co.uk|Menkind=www.menkind.co.uk|IWOOT=www.iwantoneofthose.com|Zavvi=www.zavvi.com|Forbidden Planet=forbiddenplanet.com|Bloom & Wild=www.bloomandwild.com|Interflora=www.interflora.co.uk|Serenata Flowers=www.serenataflowers.com`],
  ["food", `Hotel Chocolat=www.hotelchocolat.com|Whittard=www.whittard.co.uk|Thorntons=www.thorntons.com|Graze=www.graze.com`],
  ["travel", `National Express=www.nationalexpress.com|Haven=www.haven.com|Butlin's=www.butlins.com|Hoseasons=www.hoseasons.co.uk|Parkdean Resorts=www.parkdeanresorts.co.uk|Travelodge=www.travelodge.co.uk|YHA=www.yha.org.uk`],
] as const).flatMap(([cat, list]) => list.split("|").map(s => { const [n, h] = s.split("="); return [n, h, cat] as [string, string, string]; }));

const DAY = 86400, secs = () => Math.floor(Date.now() / 1000);
export const PER_RUN = 6, ROOM = MAX_WAITING - 4; // the last four places on the desk stay free for the sniffer
/** Once a day from Christmas Eve to 3 January, when everything changes; otherwise once in three days. */
export const again = (t: number) => { const md = new Date(t * 1000).toISOString().slice(5, 10); return md >= "12-24" || md <= "01-03" ? 22 * 3600 : 3 * DAY; };
type Seen = { at: number; n: number; note: string; page?: string };
type State = { next: number; seen: Record<string, Seen> };

const LINK: [RegExp, number][] = [[/boxing-?day|winter-?sale|january-?sale|new-?year|christmas-?sale/i, 5], [/\b(special-)?offers?\b|promotions?\b/i, 4], [/\bsale\b/i, 3], [/\bdeals?\b|clearance|outlet/i, 2]];
/** The link on a front page that leads to the offers, on the same shop only. */
export function offerLink(html: string, home: string): string | null {
  const host = new URL(home).host.replace(/^www\./, ""); let best: [number, string] = [0, ""];
  for (const m of html.matchAll(/<a\b[^>]*\bhref\s*=\s*["']([^"'#]+)["']/gi)) {
    let u: URL; try { u = new URL(m[1].replace(/&amp;/g, "&"), home); } catch { continue; }
    if (u.protocol !== "https:" || u.host.replace(/^www\./, "") !== host || u.pathname.length < 2 || quietPage(u.pathname) || abroad(u.href) || /\/(blogs?|news|polic|help|stores?|products?|p)\b|gift-?card|\.(pdf|jpe?g|png)$/i.test(u.pathname)) continue;
    const path = u.pathname.replace(/[/_]/g, " "), s = LINK.reduce((a, [re, n]) => Math.max(a, re.test(path) || re.test(u.pathname) ? n : 0), 0) - u.pathname.split("/").length * 0.2;
    if (s > best[0]) { u.search = ""; best = [s, u.href]; }
  }
  return best[1] || null;
}
/** A sale for the whole shop, in the shop's own words: "Winter Sale: up to 50% off". The sniffer leaves these out, because on an offer page they say nothing new. */
export function saleLine(html: string): Find | null {
  for (const raw of html.replace(/<(script|style|noscript|template|svg|footer)\b[\s\S]*?<\/\1>/gi, " ").replace(/<\/?(?:p|div|li|ul|h[1-6]|section|article|br|a|button)\b[^>]*>/gi, "\n").split("\n")) {
    const line = pageText(raw).replace(/\b(?:shop|buy|discover) (?:now|the sale|sale)\b\.?|\p{Extended_Pictographic}|\uFE0F/giu, "").replace(/\s*[|•·]\s*/g, ": ").replace(/\s+/g, " ").replace(/^[:\s]+|[:.!\s]+$/g, "");
    if (line.length < 14 || line.length > 80 || !/\b(sale|clearance)\b/i.test(line) || /black friday|cyber|student|member|\bapp\b|sign ?up|newsletter|terms|appl(y|ies)|ends?\b|until|extra .* code|student|\?/i.test(line)) continue;
    const m = /\b(?:up to )?(\d{2})% off\b/i.exec(line); if (!m || Number(m[1]) < 20 || Number(m[1]) > 80) continue;
    const loud = line.replace(/[^A-Z]/g, "").length > line.replace(/[^a-z]/gi, "").length * 0.6, said = loud ? line.toLowerCase().replace(/^./, c => c.toUpperCase()) : line;
    return { line: said, figure: m[0].replace(/^./, c => c.toUpperCase()).toLowerCase().replace(/^./, c => c.toUpperCase()) };
  }
  return null;
}
const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[^a-z0-9]/g, "");
/** A web address can change hands. Only a page that carries the shop's own name counts. */
export const isShop = (html: string, name: string) => { const t = plain((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "") + (/property="og:site_name" content="([^"]*)"/i.exec(html)?.[1] ?? "")); return t.includes(plain(name)) || t.includes(plain(name.split(/ (?:&|for|of) | /)[0]).slice(0, 12)) && plain(name.split(" ")[0]).length > 4; };

export async function explore(env: Env, n = PER_RUN): Promise<{ read: number; found: number }> {
  const t = secs(), s: State = JSON.parse((await env.DB.prepare("SELECT v FROM office_state WHERE k='explore'").first<{ v: string }>())?.v ?? '{"next":0,"seen":{}}'), wait = again(t);
  const due: typeof SHOPS = [];
  for (let k = 0; k < SHOPS.length && due.length < n; k++) { const x = SHOPS[(s.next + k) % SHOPS.length], was = s.seen[x[1]]; if (was && t - was.at < (was.n < 0 ? 14 * DAY : wait)) continue; due.push(x); }
  if (!due.length) { await report(env, s, t); return { read: 0, found: 0 }; }
  s.next = (SHOPS.indexOf(due[due.length - 1]) + 1) % SHOPS.length;
  const out: { shop: string; cat: string; url: string; f: Find }[] = []; let read = 0;
  await Promise.all(due.map(async ([name, host, cat]) => {
    const home = `https://${host}/`, no = (note: string) => { s.seen[host] = { at: t, n: -1, note }; };
    const open = await mayRead(env, new URL(home)); if (open === null) return no("no answer"); if (!open) return no("closed to robots");
    const front = await get(home, 1500000); if (front.status !== 200) return no(`answer ${front.status || "none"}`);
    if (!isShop(front.text, name)) return no("not the shop's page");
    read++;
    const mine = (await env.DB.prepare("SELECT title, value_label label FROM items WHERE hidden=0 AND end_at>? AND lower(place_name)=lower(?)").bind(t, name).all<{ title: string; label: string }>()).results ?? [];
    const link = offerLink(front.text, front.url), page = link && (await mayRead(env, new URL(link))) ? await get(link, 1500000) : null, got: { url: string; f: Find }[] = [];
    const sale = saleLine(front.text) ?? (page?.status === 200 ? saleLine(page.text) : null);
    if (sale && !mine.some(m => /\bsale\b|clearance/i.test(m.title))) got.push({ url: link ?? home, f: sale });
    if (page?.status === 200 && !abroad(page.url, page.text)) for (const f of sniff(page.text, [...mine, ...got.map(g => ({ title: g.f.line, label: g.f.figure }))], 2)) got.push({ url: page.url, f });
    if (got.length < 2) for (const f of sniff(front.text, [...mine, ...got.map(g => ({ title: g.f.line, label: g.f.figure }))], 1)) got.push({ url: home, f });
    const good = got.filter(g => strength(g.f) >= 20).slice(0, 2);
    s.seen[host] = { at: t, n: good.length, note: "", page: link ?? undefined };
    for (const g of good) out.push({ shop: name, cat, url: g.url, f: g.f });
  }));
  // The desk is small. A strong find takes the place of the weakest one that is still waiting; the rest is met again on the next round.
  const waiting = ((await env.DB.prepare("SELECT id, line, figure FROM finds WHERE status='new'").all<{ id: number } & Find>()).results ?? []).map(f => ({ id: f.id, s: strength(f) })).sort((a, b) => a.s - b.s);
  let room = ROOM - waiting.length, found = 0; const todo: D1PreparedStatement[] = [];
  for (const o of out.sort((a, b) => strength(b.f) - strength(a.f))) {
    if (room <= 0) { const weak = waiting[0]; if (!weak || weak.s + 10 > strength(o.f)) break; waiting.shift(); todo.push(env.DB.prepare("UPDATE finds SET status='no', at=? WHERE id=? AND status='new'").bind(t, weak.id)); } else room--;
    todo.push(env.DB.prepare("INSERT OR IGNORE INTO finds (shop,url,line,figure,category,at) VALUES (?,?,?,?,?,?)").bind(o.shop, o.url, o.f.line, o.f.figure, o.cat, t)); found++;
  }
  todo.push(env.DB.prepare("INSERT INTO office_state (k,v) VALUES ('explore',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(s)));
  await env.DB.batch(todo); await report(env, s, t);
  return { read, found };
}
/** What stands on its card in the Office. */
async function report(env: Env, s: State, t: number) {
  const all = Object.entries(s.seen), ok = all.filter(([, x]) => x.n >= 0), no = all.filter(([, x]) => x.n < 0), hit = ok.filter(([, x]) => x.n > 0), name = (h: string) => SHOPS.find(x => x[1] === h)?.[0] ?? h, num = (n: number) => n.toLocaleString("id-ID");
  const WHY: Record<string, string> = { "no answer": "Tidak menjawab robot kita", "closed to robots": "Menutup pintu untuk robot", "not the shop's page": "Alamatnya bukan toko itu lagi" };
  const r: Report = { at: t, level: "ok", line: `${num(all.length)} dari ${num(SHOPS.length)} toko baru sudah didatangi, ${num(hit.length)} punya temuan`, steps: [],
    facts: [["Toko di daftar jelajah", num(SHOPS.length)], ["Bisa dibaca", num(ok.length)], ["Menolak robot", num(no.length)], ["Toko dengan temuan", num(hit.length)]],
    listName: no.length ? "Menolak robot, cocok untuk Muse" : undefined, list: no.slice(0, 40).map(([h, x]) => ({ t: name(h), s: WHY[x.note] ?? `Menjawab ${x.note.replace("answer ", "")}` })) };
  await env.DB.prepare("INSERT INTO office_state (k,v) VALUES ('dept:explorer',?) ON CONFLICT(k) DO UPDATE SET v=excluded.v").bind(JSON.stringify(r)).run();
}
