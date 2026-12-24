import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { OfficeFloor, OfficeTower, Portrait, STATE_WORD, TRIM, type FloorId, type Fun, type Sky, type State, type Worker } from "./OfficeFloor";
import { isWet, skyAt, type SkyHour } from "./engine";
import { lightAt, vibeFor } from "./season";
import { landed, landedTitle, morning, single, special, starOf } from "./air";
import { asFile, drawDay, drawFive, drawStar } from "./airCard";
import { dayPostByKey } from "./dayPosts";
import { answersOf, askOf, weekKey } from "./talk";
import { WHATSAPP } from "./channel";
import type { Item } from "./lib";
import { play, type Tune } from "./officeFun";
import "./office.css";

// The Office: one building, five floors. The lift is the menu: each floor shows its room, and under it the real work of that room.
// Written in Indonesian for the owner. Nothing here is invented: people move only when their machine really ran.
type Row = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
type Machine = { id: string; name: string; everyMinutes: number; lastRunAt: number | null; nextRunAt: number; paused: boolean; state: State };
type AirPost = { id: number; kind: "new" | "day"; key: string; items: Item[]; at: number; tgAt: number | null; waAt: number | null };
type Step = { id: string; dept: string; title: string; why: string; score: number; go?: string; ask?: string };
type Report = { at: number; level: "ok" | "warn" | "bad"; line: string; facts: [string, string][]; list?: { t: string; s?: string }[]; listName?: string; steps: Step[] };
type Data = {
  depts?: Record<string, Report>; steps?: Step[]; off?: string[]; week?: { monday: string; views: number; before: number; clicks: number; best: string | null; busiest: string | null; mail: number } | null;
  at: number; admin: boolean; machines: Machine[];
  health: { source: string; live: number; lastCleanRunAgoHours: number | null }[];
  history?: Record<string, { source: string; ranAt: number; fetched: number; saved: number; error: string | null }[]>;
  priorities: { key: string; level: string; text: string }[]; log: { ts: number; dept: string; level: string; text: string }[];
  runs: { source: string; ran_at: number; error: string | null }[];
  fuel: { stations: number; withE10: number; withB7: number; loading: boolean; lastError: string | null };
  research: { curatedLive: number; curatedExpiringIn3Days: number };
  jobs?: { id: string; text: string; due?: string; done: boolean }[]; visits?: { day: string; n: number }[]; from?: { src: string; n: number }[];
  feed?: { waiting: number; shown: number; likes: number; question: string; answers: { a: string; n: number }[] };
  autoEdit?: boolean; edited?: CallRow[]; finds?: { id: number; shop: string; url: string; line: string; figure: string }[]; air?: { items: Item[]; tgAt: number | null; waAt: number | null; made: boolean; posts: AirPost[]; friday?: { day: string; subject: string } | null; film?: { day: boolean; posts: number[] }; telegram: { bot: boolean; channel: { name: string; user: string | null } | null } };
  shopsWaiting?: number; checks?: { n: number; seen: number; blind: number; other: number; at: number | null }; look?: { id: number; title: string; place: string; url: string; hidden: number; verdict: string; note: string | null }[]; expiring?: { id: number; title: string; place: string; end: number }[]; misses?: { q: string; n: number }[]; confirmsLast7Days?: number;
  pushDevices?: number; pushReady?: boolean; errors?: { ts: number; text: string }[]; community?: { pendingSubmissions: number; reportsLast7Days: number };
  growth?: { subscribers: number; pushSubscribers: number; topPages: { path: string; n: number }[] }; revenue?: { outboundClicksLast7Days: { source: string; n: number }[] };
};
const FLOORS: { id: FloorId; name: string; tab: string }[] = [
  { id: "4", name: "Ruang bisnis", tab: "Bisnis" }, { id: "3", name: "Ruang kamu", tab: "Kamu" }, { id: "2", name: "Pengunjung dan Feed", tab: "Pengunjung" },
  { id: "1", name: "Ruang radar", tab: "Radar" }, { id: "G", name: "Ruang mesin", tab: "Mesin" },
];
const WHO: Record<string, { name: string; does: string; floor: FloorId }> = {
  brain: { name: "Otak", does: "Memeriksa semuanya tiap 15 menit, menulis catatan, dan memberi tahu HP-mu kalau ada masalah baru.", floor: "3" },
  alerts: { name: "Pengirim", does: "Mengirim alert ke pengunjung yang memintanya.", floor: "2" },
  collector: { name: "Pengumpul", does: "Mengambil penawaran dan kegiatan baru dari sumber resmi.", floor: "1" },
  mapper: { name: "Pembaca peta", does: "Membaca tempat gratis dari OpenStreetMap dan daftar yang sudah kita cek.", floor: "1" },
  pump: { name: "Pompa BBM", does: "Mengambil harga bensin dan diesel seluruh UK.", floor: "1" },
  checker: { name: "Pemeriksa", does: "Membuka halaman resmi toko dan melihat apakah penawaran kita masih benar. Yang masih benar dapat tanggal cek baru. Yang dua kali terbukti hilang disimpan dulu.", floor: "1" },
  sniffer: { name: "Pengendus", does: "Mencari penawaran baru di halaman yang sedang dibuka Pemeriksa, lalu menyerahkannya ke Penyunting.", floor: "3" },
  speaker: { name: "Penyiar", does: "Tiap pagi jam 07.00 memilih 5 penawaran. Ke Telegram ia kirim sendiri. Untuk WhatsApp, gambar dan teksnya siap di lantai 3.", floor: "2" },
  watch: { name: "Penjaga", does: "Berteriak kalau ada sumber data yang diam.", floor: "G" },
  janitor: { name: "Pembersih", does: "Membuang penawaran yang habis atau dilaporkan.", floor: "G" },
};
Object.assign(WHO, {
  guide: { name: "Pemandu", does: "Membaca semua halaman kita seperti mesin pencari: judul, deskripsi, alamat resmi, dan data di dalamnya. Halaman yang isinya berubah ia kabarkan sendiri ke Bing, Yandex, dan lainnya. Google tidak ikut cara ini dan membaca sitemap kita sendiri.", floor: "4" },
  analyst: { name: "Analis", does: "Membandingkan 7 hari ini dengan 7 hari sebelumnya, melihat channel mana yang membawa tamu, dan mengirim Rapat Senin ke HP-mu.", floor: "4" },
  planner: { name: "Perencana", does: "Melihat 40 hari ke depan: hari besar apa yang datang, isinya sudah cukup atau belum, dan penawaran mana yang sudah lama tidak dilihat.", floor: "4" },
  partner: { name: "Mitra", does: "Menghitung klik ke toko dan menyiapkan jalan ke affiliate dan iklan.", floor: "4" },
  clerk: { name: "Sekretaris", does: "Menjaga tenggat di daftar tugasmu. HP-mu berbunyi tiga hari sebelumnya dan di harinya.", floor: "4" },
  host: { name: "Resepsionis", does: "Menghitung berapa lama pengunjung menunggu jawaban. Lewat 24 jam, lampunya merah.", floor: "2" },
  engineer: { name: "Insinyur", does: "Tiap jam membuka halaman penting kita, mengukur kecepatannya di server, memeriksa apakah pintu admin terkunci dan tidak ada kunci yang bocor, dan mencari sumber data atau mesin yang sering gagal.", floor: "G" },
  editor: { name: "Penyunting", does: "Membaca tiap temuan untuk kedua kali di halaman tokonya, lalu memutuskan sendiri: tayang atau tidak. Kalau ragu, tidak tayang. Istirahatkan dia kalau kamu mau memilih sendiri lagi.", floor: "3" },
  explorer: { name: "Penjelajah", does: "Mendatangi toko yang belum ada di radar: membuka halaman depannya, mencari link ke penawaran, lalu menyerahkan yang paling kuat ke Penyunting. Toko yang menutup pintu untuk robot ia hormati.", floor: "1" },
  designer: { name: "Desainer", does: "Mengukur apa yang membuat kartu kita berantakan: judul dan label kepanjangan, atau foto yang sama di banyak kartu. Ia hanya melapor, tidak mengubah sendiri.", floor: "3" },
} satisfies typeof WHO);
/** The whole team, the owner first. Only those who really exist. */
const TEAM: [string, string, string][] = [
  ["Kamu", "Pemilik", "Memutuskan, menyetujui yang tayang, dan mengirim ke WhatsApp"],
  ["Claude", "Insinyur utama, desainer, dan editor", "Bekerja saat kamu mengirim pesan di chat"],
  ["Muse", "Peneliti", "Mengumpulkan data dalam jumlah besar, dengan jatah mingguan"],
  ["Google Flow", "Studio video", "Membuat adegan reel, dengan kredit bulanan"],
];
/** Every department, who runs it, and one true line about it. */
type Dept = { name: string; crew: string[]; line: (d: Data) => string };
const DEPARTMENTS: Dept[] = [
  { name: "Direksi", crew: ["brain"], line: d => (d.priorities.some(p => p.level === "bad") ? "Ada masalah yang perlu dilihat" : "Semua mesin diawasi, tidak ada masalah") },
  { name: "Teknik", crew: ["engineer"], line: () => "" }, { name: "Desain", crew: ["designer"], line: () => "" },
  { name: "Layanan pengunjung", crew: ["host"], line: () => "" }, { name: "Pencarian (SEO)", crew: ["guide"], line: () => "" }, { name: "Analisis", crew: ["analyst"], line: () => "" },
  { name: "Perencanaan", crew: ["planner"], line: () => "" }, { name: "Mitra dan pendapatan", crew: ["partner"], line: () => "" }, { name: "Administrasi dan tenggat", crew: ["clerk"], line: () => "" },
  { name: "Media dan channel", crew: ["speaker", "alerts"], line: d => { const p = d.air?.posts ?? [], n = p.length + (d.air?.made ? 1 : 0), w = p.filter(x => !x.waAt).length + (d.air?.made && !d.air.waAt ? 1 : 0); return n ? `${n} posting hari ini${w ? `, ${w} belum ke WhatsApp` : ", semua sudah ke WhatsApp"}` : "Posting pertama siap jam 07.00"; } },
  { name: "Riset dan pengecekan", crew: ["checker", "sniffer", "explorer", "editor"], line: d => (d.checks?.n ? `${num(d.checks.seen ?? 0)} penawaran terbukti masih benar, ${num(d.checks.blind ?? 0)} tidak terbaca mesin` : "Belum ada hasil") },
  { name: "Sumber data", crew: ["collector", "mapper", "pump"], line: d => `${num(d.health.reduce((a, h) => a + h.live, 0))} penawaran dan ${num(d.fuel.stations)} pom bensin` },
  { name: "Kualitas", crew: ["janitor"], line: d => (d.expiring?.length ? `${d.expiring.length} penawaran habis dalam 3 hari` : "Yang habis sudah dibersihkan") },
  { name: "Keamanan", crew: ["watch"], line: d => { const q = d.health.filter(h => h.source !== "manual" && (h.lastCleanRunAgoHours === null || h.lastCleanRunAgoHours > 3)).length; return q ? `${q} sumber data diam` : "Semua sumber data menjawab"; } },
];
const DEPT_OWN = new Set(["engineer", "designer", "guide", "analyst", "planner", "partner", "clerk", "host"]);
const span = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)} j ${Math.floor((s % 3600) / 60)} m` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`);
const SOURCE: Record<string, string> = { osm: "Tempat gratis (peta)", openactive: "Olahraga dan kegiatan", curated: "Penawaran yang dicek tangan", manual: "Ditambah sendiri", chains: "Toko dan restoran besar", fuel: "Harga BBM" };
const PATHS: Record<string, string> = { "/": "Halaman depan", other: "Halaman lain", "/radar": "Near you", "/online": "Online", "/map": "Peta", "/explore": "Explore", "/feed": "Feed", "/kids": "Kids", "/fuel": "BBM", "/money": "Uang", "/season": "Musim" };
const OUTS: Record<string, string> = { "kids-nearest": "Makan anak terdekat", "radar-go": "Tombol Take me there", chain: "Toko dan restoran besar" };
const CHANNEL: Record<string, string> = { "social-instagram": "Instagram", "social-tiktok": "TikTok", "social-facebook": "Facebook", "social-pinterest": "Pinterest", "social-whatsapp": "WhatsApp", "social-telegram": "Telegram", google: "Google", bing: "Bing", direct: "Langsung", other: "Lainnya", newsletter: "Email" };
const nice = (s: string, map: Record<string, string>) => map[s] ?? s.replace(/^social-/, "").replace(/-/g, " ").replace(/^./, c => c.toUpperCase());
const num = (n: number) => n.toLocaleString("id-ID");
const ago = (s: number) => (s < 90 ? "baru saja" : s < 5400 ? `${Math.round(s / 60)} menit lalu` : s < 129600 ? `${Math.round(s / 3600)} jam lalu` : `${Math.round(s / 86400)} hari lalu`);
const dayName = (d: string, long = false) => new Date(d + "T12:00:00Z").toLocaleDateString("id-ID", long ? { weekday: "long", day: "numeric", month: "long" } : { day: "numeric", month: "short" });
// The brain writes short English lines (the log is public). Here they are put into the owner's words; an unknown line stays as it is.
const MACHINE_EN: Record<string, string> = { Collector: "collector", "Map Reader": "mapper", "Fuel Pump": "pump", Janitor: "janitor", "Alert Sender": "alerts", Watchtower: "watch", Checker: "checker", Sniffer: "sniffer", Speaker: "speaker", "Office Brain": "brain", "Page Guide": "guide", Analyst: "analyst", Planner: "planner", "Partner Desk": "partner", Secretary: "clerk", Reception: "host", Engineer: "engineer", Designer: "designer", Explorer: "explorer", Editor: "editor" };
const say = (t: string): string => {
  const R: [RegExp, (m: RegExpExecArray) => string][] = [
    [/^(\S+) failed: (.*)$/, m => `${nice(m[1], SOURCE)} gagal: ${m[2]}`], [/^(\S+) is running cleanly again$/, m => `${nice(m[1], SOURCE)} normal lagi`],
    [/^Quiet sources: (.*)$/, m => `Sumber yang diam: ${m[1].split(", ").map(x => nice(x, SOURCE)).join(", ")}`], [/^All sources are reporting again$/, () => "Semua sumber data aktif lagi"],
    [/^(\d+) curated offers expire/, m => `${m[1]} penawaran habis dalam 3 hari dan perlu dicek ulang`], [/^Curated offers are freshly checked$/, () => "Penawaran cek tangan sudah segar"],
    [/^(\d+) submissions are waiting/, m => `${m[1]} kiriman menunggu persetujuanmu`], [/^No submissions waiting$/, () => "Tidak ada kiriman yang menunggu"],
    [/^Fuel load in progress: over ([\d,]+)/, m => `Harga BBM sedang dimuat: sudah lebih dari ${m[1].replace(",", ".")} pom bensin`], [/^Fuel load starting$/, () => "Harga BBM mulai dimuat"], [/^Fuel prices are live for over ([\d,]+)/, m => `Harga BBM aktif untuk lebih dari ${m[1].replace(",", ".")} pom bensin`],
    [/^Live offers dropped from about (\d+) to (\d+)$/, m => `Penawaran aktif turun dari sekitar ${m[1]} ke ${m[2]}`], [/^Live offer count is stable again$/, () => "Jumlah penawaran stabil lagi"],
    [/^(.+) (paused|resumed) by/, m => `${WHO[MACHINE_EN[m[1]]]?.name ?? m[1]} ${m[2] === "paused" ? "dijeda" : "dijalankan lagi"} olehmu`], [/^(.+) crashed: (.*)$/, m => `${WHO[MACHINE_EN[m[1]]]?.name ?? m[1]} berhenti karena error: ${m[2]}`],
  ];
  for (const [re, f] of R) { const m = re.exec(t); if (m) return f(m); }
  return t;
};

// What a robot says. The numbers are the real ones; only the tone is a joke.
function lines(id: string, d: Data, now: number, inbox: number): string[] {
  const m = d.machines.find(x => x.id === id), n = (s: string) => d.health.find(h => h.source === s)?.live ?? 0, left = m ? Math.ceil((m.nextRunAt - now) / 60) : 0;
  if (m?.paused) return ["Zzz... bangunkan aku nanti", "Mimpi diskon 90 persen..."];
  if (m?.state === "late") return ["Aduh, aku terlambat!", "Tolong, aku macet!"];
  const turn = left > 0 ? [`${left} menit lagi giliranku!`] : [];
  const own: Record<string, string[]> = {
    brain: [inbox ? `Bos, ada ${inbox} di mejamu!` : "Mejamu bersih, bos!", d.priorities.some(p => p.level === "bad") ? "Ada masalah, cek lantai 1!" : "Semua aman terkendali", "Aku mikir, jadi aku ada"],
    alerts: ["Ting! Siap kirim kabar", "Aku cuma ganggu yang mau"], collector: [`${num(n("openactive"))} kegiatan kukumpulkan`, "Kardus lagi, kardus lagi..."],
    mapper: [`${num(n("osm"))} tempat di petaku`, "Nyasar? Tidak pernah."], pump: [`${num(d.fuel.stations)} pom bensin kupantau`, "Aku minumnya diesel"],
    checker: [d.checks?.n ? `${num(d.checks.seen ?? 0)} masih benar, bos!` : "Kaca pembesarku siap", "Hmm, coba kulihat lagi..."],
    sniffer: [d.finds?.length ? d.autoEdit ? `${d.finds.length} temuan untuk Penyunting` : `${d.finds.length} temuan di mejamu!` : "Snif, snif... belum ada", "Aku cium bau diskon!"],
    speaker: [d.air?.tgAt ? "5 pilihan sudah mengudara!" : d.air?.made ? "5 pilihan siap, bos!" : "Mic test, satu, dua...", "Halo, halo, Inggris Raya!"],
    watch: [d.runs.some(r => r.error && !r.error.includes("429") && r.ran_at > now - 10800) ? "Hmm, ada yang gagal tadi" : "Tidak ada yang mencurigakan", "Aku tidak pernah berkedip"], janitor: ["Yang habis, kusapu!", "Jangan injak, baru dipel!"],
    guide: [d.depts?.guide ? `${d.depts.guide.facts[0][1]} halaman kubaca` : "Google, lihat sini dong!", "Judul rapi, hati senang"], analyst: [d.depts?.analyst ? `${d.depts.analyst.facts[0][1]} kali dilihat minggu ini` : "Aku suka angka", "Grafik naik, kopi naik"],
    planner: [d.depts?.planner?.list?.[0] ? d.depts.planner.list[0].t : "Kalender adalah hidupku", "Besok? Aku sudah di Februari"], partner: [d.depts?.partner ? `${d.depts.partner.facts[0][1]} klik ke toko` : "Salam kenal, toko-toko!", "Dasi baru, semangat baru"],
    editor: [d.depts?.editor ? d.depts.editor.line : "Pensil merah siap", "Ragu? Coret!"],
    explorer: [d.depts?.explorer ? `${d.depts.explorer.facts[1][1]} toko sudah kubaca` : "Ransel siap, jalan!", "Ketuk pintu dulu, baru masuk"],
    engineer: [d.depts?.engineer?.level === "ok" ? "Semua mesin sehat!" : "Kunci inggris, mana kunci inggris?", "Aku dengar bunyi klik aneh"], designer: [d.depts?.designer ? `${d.depts.designer.facts.find(f => f[0] === "Punya foto")?.[1] ?? "Banyak"} kartu punya foto` : "Rapi itu indah", "Geser dua piksel ke kiri..."],
    clerk: [d.jobs ? `${d.jobs.filter(j => !j.done).length} tugasmu masih terbuka` : "Berkas rapi, bos", "Tanggal tidak pernah bohong"], host: [d.depts?.host?.level === "ok" ? "Tidak ada yang antre!" : "Ada tamu menunggu, bos!", "Selamat datang di Radar4Life!"], claude: ["Kirim pesan, kukerjakan", "Kopi? Aku pakai listrik"],
  };
  return [...(own[id] ?? []), ...turn];
}
type Cup = { id: string; name: string; have: number; need: number };
/** Milestones that really happened. A cup once won stays on this phone, also when the busy day leaves the 14-day window. */
const cupsOf = (d: Data, live: number): Cup[] => {
  const best = Math.max(0, ...(d.visits ?? []).map(v => v.n)), jobs = d.jobs ?? [];
  return [
    { id: "live5", name: "5.000 penawaran di radar", have: live, need: 5000 }, { id: "phone", name: "HP tersambung ke kantor", have: d.pushDevices ?? 0, need: 1 },
    { id: "day200", name: "200 dilihat dalam sehari", have: best, need: 200 }, { id: "insta", name: "Tamu pertama dari Instagram", have: d.from?.find(f => f.src === "social-instagram")?.n ?? 0, need: 1 },
    { id: "like", name: "Suka pertama di Feed", have: d.feed?.likes ?? 0, need: 1 }, { id: "talk", name: "Komentar pertama", have: d.feed?.shown ?? 0, need: 1 }, { id: "mail", name: "Pelanggan email pertama", have: d.growth?.subscribers ?? 0, need: 1 },
    { id: "day500", name: "500 dilihat dalam sehari", have: best, need: 500 }, { id: "jobs", name: "Semua tugasmu selesai", have: jobs.filter(j => j.done).length, need: Math.max(1, jobs.length) }, { id: "live10", name: "10.000 penawaran di radar", have: live, need: 10000 },
  ];
};
/** What goes to the channels today: every post the speaker made, each with its picture and its text. Telegram sends by itself; WhatsApp has no door for programs, so that one press stays with the owner. */
type Tab = { id: string; name: string; sent: boolean | null; post?: AirPost };
type Api = (path: string, body?: unknown) => Promise<unknown>;
function Broadcast({ air, api, now, onDone, onTest, onReload, say }: { air: NonNullable<Data["air"]>; api: Api; now: number; onDone: (post: AirPost | null, done: boolean) => void; onTest: () => void; onReload: () => void; say: (t: string) => void }) {
  const cv = useRef<HTMLCanvasElement>(null), [tall, setTall] = useState(false), [at, setAt] = useState(0), [mine, setMine] = useState<Record<string, string>>({}), day = useMemo(() => new Date(now * 1000).toLocaleDateString("en-CA", { timeZone: "Europe/London" }), [now]);
  const plan = (p?: AirPost) => (p?.kind === "day" ? dayPostByKey(p.key) : undefined), five = air.made && air.items.length > 0, week = weekKey(now);
  const items = useMemo(() => { const s = starOf(air.items); return s ? [s, ...air.items.filter(i => i !== s)] : []; }, [air.items]), star = items[at % Math.max(1, items.length)];
  const tabs: Tab[] = [...air.posts.map(p => ({ id: `p${p.id}`, name: plan(p) ? `${plan(p)!.emoji} Hari spesial` : p.items.length > 1 ? `📡 ${p.items.length} temuan baru` : `📡 ${p.items[0].placeName.split(",")[0]}`, sent: !!p.waAt, post: p })), ...(five ? [{ id: "five", name: "5 pilihan", sent: !!air.waAt }, { id: "star", name: "Bintang", sent: null }] : []), { id: "poll", name: "Polling", sent: null }];
  const [want, setWant] = useState(""), tab = tabs.find(t => t.id === want) ?? tabs.find(t => t.sent === false) ?? tabs[0], p = tab.post, sp = plan(p), key = `${day}:${tab.id}:${tab.id === "star" ? star?.id : ""}`, shown = (p?.items ?? air.items).map(i => i.id).join();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { const c = cv.current; if (!c || tab.id === "poll") return; void (sp ? drawDay(c, sp, p!.items, now, tall) : p && p.items.length > 1 ? drawFive(c, p.items, day, now, tall, landedTitle(p.items.length)) : p ? drawStar(c, p.items[0], day, now, tall) : tab.id === "five" ? drawFive(c, air.items, day, now, tall) : drawStar(c, star, day, now, tall)); }, [shown, day, tall, tab.id, star?.id]);
  const ready = tab.id === "poll" ? "" : sp ? special(sp, p!.items, day, "wa", now, `post-${p!.id}`) : p ? landed(p.items, day, "wa", now, `post-${p.id}`) : tab.id === "five" ? morning(air.items, day, "wa", now) : single(star, day, "wa", now), text = mine[key] ?? ready;
  const [gone, setGone] = useState("");
  // The page falls asleep the moment WhatsApp opens, so the text is copied at once, inside the tap itself.
  const grab = (s: string) => { const t = document.createElement("textarea"); t.value = s; t.style.cssText = "position:fixed;top:0;left:0;opacity:0;font-size:16px"; document.body.append(t); t.focus(); t.setSelectionRange(0, s.length); let ok = false; try { ok = document.execCommand("copy"); } catch { /* not here */ } t.remove(); if (!ok) navigator.clipboard?.writeText(s).catch(() => say("Teks belum tersalin. Pakai tombol Salin teks.")); };
  const copy = (s: string) => navigator.clipboard.writeText(s), told = (s: string, what: string) => copy(s).then(() => say(`${what} tersalin.`), () => say("Tidak bisa menyalin di sini."));
  // The same picture Telegram gets, made by our server. The star and the tall size are still drawn here on the phone.
  // Most posts move: a silent film of under six seconds. When it cannot be made, the still picture takes its place.
  const [flat, setFlat] = useState(""), still = tall || tab.id === "star" || tab.id === "poll" ? "" : `/api/card/${p ? `post-${p.id}` : `day-${day}`}.png`, moving = !!still && flat !== still && (p ? !!air.film?.posts.includes(p.id) : !!air.film?.day), shot = moving ? still.replace(/png$/, "mp4") : still, noun = moving ? "video" : "foto";
  // Fetched ahead, because an iPhone only opens its share sheet straight after a tap, not after a wait.
  const [pic, setPic] = useState<{ of: string; file: File | null } | null>(null), photo = shot && pic?.of === shot ? pic.file : null, dead = !!shot && pic?.of === shot && !pic.file;
  useEffect(() => { if (!shot) return; let on = true; fetch(shot).then(async r => { if (!r.ok) throw new Error(); return new File([await r.blob()], `${shot.split("/").pop()}`, { type: moving ? "video/mp4" : "image/png" }); }).then(f => on && setPic({ of: shot, file: f }), () => { if (!on) return; if (moving) setFlat(still); else setPic({ of: shot, file: null }); }); return () => { on = false; }; }, [shot, moving, still]);
  const reel = useMemo(() => (moving && photo ? URL.createObjectURL(photo) : ""), [moving, photo]); useEffect(() => () => { if (reel) URL.revokeObjectURL(reel); }, [reel]);
  const keep = async () => {
    if (!photo) return;
    try { if (navigator.canShare?.({ files: [photo] })) await navigator.share({ files: [photo] }); else { const a = document.createElement("a"); a.href = URL.createObjectURL(photo); a.download = photo.name; a.click(); } say(`Kalau ${noun}nya sudah disimpan, lanjut ke langkah 2.`); } catch { /* the share sheet was closed */ }
  };
  const send = async () => {
    const f = shot ? photo : cv.current && await asFile(cv.current, `radar4life-${day}-${tab.id}.png`); if (!f) { say("Gambar belum siap. Coba lagi."); return; }
    try { await copy(text); } catch { /* the text can be copied with its own button */ }
    try { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], text }); say("Teks juga sudah tersalin. Kalau belum ikut, tinggal tempel."); } else { const a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); say("Gambar tersimpan dan teks tersalin."); } } catch { /* the share sheet was closed */ }
  };
  const left = tabs.filter(t => t.sent === false).length, sentTg = p ? p.tgAt : air.tgAt;
  return <>
    {!five && <p className="ofSmall">Penyiar memilih 5 penawaran setiap pagi jam 07.00. Posting temuan baru dan hari spesial muncul di sini juga.</p>}
    <div className="ofTabs" role="group" aria-label="Posting hari ini">{tabs.map(t => <button key={t.id} type="button" aria-pressed={t.id === tab.id} onClick={() => setWant(t.id)}>{t.name}{t.sent && <span aria-label="sudah dikirim"> ✓</span>}</button>)}</div>
    {tab.id === "poll" ? <div className="ofPoll">
      <p className="ofSmall">Pertanyaan minggu ini. Di channel: tekan +, pilih Poll, lalu tempel satu per satu.</p>
      {[askOf(week), ...answersOf(week)].map((s, n) => <button key={s} type="button" onClick={() => told(s, n ? "Jawaban" : "Pertanyaan")}><small>{n ? n : "?"}</small><span>{s}</span><em>Salin</em></button>)}
    </div> : <>
      {tab.sent ? <p className="ofWaOk">Sudah terkirim ke WhatsApp. <button type="button" className="ofLinkB" onClick={() => { setWant(tab.id); setGone(""); onDone(p ?? null, false); }}>Belum? Batalkan</button></p> : <div className="ofWa">
        {shot && !dead && <>{reel ? <video className="ofAir ofShot" src={reel} poster={still} autoPlay muted loop playsInline aria-label={`Video posting: ${tab.name}`} width={832} height={1040} /> : <img className="ofAir ofShot" src={still} alt={`Gambar posting: ${tab.name}`} width={1080} height={1350} />}
          <button type="button" className={"ofBtn ofBig" + (gone === key ? "" : " go")} disabled={!photo} onClick={keep}>{photo ? `1. Simpan ${noun}` : moving ? "Video disiapkan..." : "Foto disiapkan..."}</button><p className="ofSmall">Pilih <b>{moving ? "Save Video" : "Save Image"}</b>.</p></>}
        <a className={"ofBtn ofBig" + (gone === key ? "" : " go")} href={WHATSAPP} rel="noreferrer" onClick={() => { grab(text); setGone(key); }}>{gone === key ? "Buka channel lagi" : `${shot && !dead ? "2. " : ""}Salin teks dan buka channel`}</a>
        <p className="ofSmall">{shot && !dead ? <>Di channel: tekan <b>+</b>, pilih <b>Photos</b>, pilih {noun} tadi. Tahan kolom teks di bawahnya, tekan <b>Paste</b>, lalu kirim.</> : <>Di channel: tahan kolom tulis, tekan <b>Paste</b>, lalu kirim.</>}</p>
        {gone === key && (tab.sent === null ? <button type="button" className="ofBtn go ofBig" onClick={() => setGone("")}>Selesai</button> : <button type="button" className="ofBtn go ofBig" onClick={() => { setGone(""); setWant(""); onDone(p ?? null, true); say(left > 1 ? `Tercatat. Masih ada ${left - 1} posting.` : "Tercatat. Semua posting hari ini sudah terkirim."); }}>{left > 1 ? "Sudah terkirim, lanjut berikutnya" : "Sudah terkirim"}</button>)}
      </div>}
      {tab.id === "star" && <div className="ofRow"><button type="button" className="ofBtn" onClick={() => setAt(at + 1)}>Ganti penawaran</button></div>}
      <textarea className="ofPost" aria-label="Teks kiriman, boleh diubah" rows={9} value={text} onChange={e => setMine({ ...mine, [key]: e.target.value })} />
      <div className="ofRow"><button type="button" className="ofBtn" onClick={() => told(text, "Teks")}>Salin teks</button>{mine[key] != null && mine[key] !== ready && <button type="button" className="ofBtn" onClick={() => setMine(({ [key]: _, ...rest }) => rest)}>Teks awal</button>}</div>
      <details className="ofMore"><summary>{shot ? "Bagikan ke tempat lain" : "Pakai gambar besar"}</summary>
        <canvas ref={cv} hidden={!!shot} className="ofAir" role="img" aria-label={`Gambar posting: ${tab.name}`} />
        <div className="ofRow"><button type="button" className="ofBtn" onClick={send}>Bagikan gambar</button><button type="button" className="ofBtn" aria-pressed={tall} onClick={() => setTall(!tall)}>{tall ? "Ukuran biasa" : "Ukuran Story"}</button></div>
        <p className="ofSmall">Pilih Save Image, lalu di channel tekan + dan pilih fotonya. Teksnya sudah tersalin untuk ditempel di bawah foto.</p></details>
    </>}
    <Telegram api={api} state={air.telegram} sent={tab.sent === null ? null : !!sentTg} onTest={onTest} onReload={onReload} say={say} />
  </>;
}
/** Telegram goes by itself once the bot knows its channel. The bot finds it; the owner says it is ours. */
function Telegram({ api, state, sent, onTest, onReload, say }: { api: Api; state: NonNullable<Data["air"]>["telegram"]; sent: boolean | null; onTest: () => void; onReload: () => void; say: (t: string) => void }) {
  const [look, setLook] = useState<{ bot: string; found: { id: string; name: string; user?: string }[] } | null>(null), [busy, setBusy] = useState(false);
  if (state.channel) return <p className="ofSmall">Telegram: tersambung ke <b>{state.channel.name}</b>, semua posting terkirim sendiri.{sent ? " Yang ini sudah terkirim." : ""} <button type="button" className="ofLinkB" onClick={onTest}>Cek sambungan</button></p>;
  if (!state.bot) return <p className="ofSmall">Telegram: belum tersambung.</p>;
  const find = async () => { setBusy(true); try { setLook((await api("/api/admin/office/telegram-find", {})) as NonNullable<typeof look>); } catch (e) { say(e instanceof Error ? e.message : "Gagal mencari."); } setBusy(false); };
  const use = async (id: string) => { try { await api("/api/admin/office/telegram-use", { id }); say("Telegram tersambung. Mulai sekarang terkirim sendiri."); onReload(); } catch (e) { say(e instanceof Error ? e.message : "Gagal menyimpan."); } };
  return <div className="ofTg"><b>Sambungkan Telegram</b>
    {!look ? <p className="ofSmall">Bot sudah ada. Jadikan bot admin di channel Telegram-mu, lalu tekan tombol ini.</p>
      : look.found.length ? <><p className="ofSmall">Yang mana channel kita?</p>{look.found.map(c => <button key={c.id} type="button" className="ofBtn go" onClick={() => use(c.id)}>Pakai {c.name}{c.user ? ` (@${c.user})` : ""}</button>)}</>
      : <p className="ofSmall">Belum ketemu. Di Telegram: buka channel, Administrators, Add Admin, pilih <b>@{look.bot}</b>, izinkan Post Messages. Lalu cari lagi.</p>}
    <button type="button" className="ofBtn" disabled={busy} onClick={find}>{busy ? "Mencari..." : look ? "Cari lagi" : "Cari channel"}</button></div>;
}
/** New finds, answered together: tick what may go live, change the words where needed, the rest leaves the desk. */
type FindRow = NonNullable<Data["finds"]>[number];
function Finds({ rows, onAnswer }: { rows: FindRow[]; onAnswer: (use: { id: number; title: string }[], drop: number[]) => Promise<void> }) {
  const [on, setOn] = useState<Set<number>>(new Set()), [words, setWords] = useState<Record<number, string>>({}), [edit, setEdit] = useState<number | null>(null), [busy, setBusy] = useState(false), [sure, setSure] = useState(false);
  const use = rows.filter(f => on.has(f.id)), rest = rows.filter(f => !on.has(f.id)), flip = (id: number) => { setSure(false); setOn(s => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; }); };
  const go = async (u: FindRow[], d: FindRow[]) => { setBusy(true); await onAnswer(u.map(f => ({ id: f.id, title: (words[f.id] ?? f.line).trim() || f.line })), d.map(f => f.id)); setBusy(false); setSure(false); };
  return <div className="ofFinds"><h4>{rows.length} temuan baru</h4><p className="ofSmall">Centang yang bagus. Yang paling kuat ada di atas.</p>
    {rows.map(f => <article key={f.id}><label><input type="checkbox" checked={on.has(f.id)} onChange={() => flip(f.id)} /><span><b>{f.shop}</b>{words[f.id] ?? f.line}</span></label>
      {edit === f.id && <textarea aria-label="Judul penawaran" rows={2} maxLength={140} value={words[f.id] ?? f.line} onChange={e => setWords({ ...words, [f.id]: e.target.value })} />}
      <div><a href={f.url} target="_blank" rel="noreferrer">Lihat di tokonya</a><button type="button" onClick={() => setEdit(edit === f.id ? null : f.id)}>{edit === f.id ? "Selesai mengubah" : "Ubah kalimat"}</button></div></article>)}
    <div className="ofRow"><button type="button" className="ofBtn go" disabled={busy || !use.length} onClick={() => go(use, [])}>{use.length ? `Tayangkan ${use.length} yang dicentang` : "Centang dulu"}</button>
      {!!rest.length && <button type="button" className="ofBtn no" disabled={busy} onClick={() => (sure ? go([], rest) : setSure(true))}>{sure ? "Tekan lagi untuk membuang" : `Buang ${rest.length} ${use.length ? "sisanya" : "semuanya"}`}</button>}</div></div>;
}
/** What the editor decided by itself. Nothing to do here: it is only there to look, and to take something back. */
type CallRow = { id: number; item: number | null; shop: string; line: string; yes: boolean; why: string; at: number };
function Edited({ rows, now, onPull }: { rows: CallRow[]; now: number; onPull: (item: number) => Promise<void> }) {
  const [sure, setSure] = useState<number | null>(null), up = rows.filter(r => r.yes && r.item).slice(0, 8), no = rows.filter(r => !r.yes).slice(0, 12), ago = (t: number) => { const m = Math.max(1, Math.round((now - t) / 60)); return m < 60 ? `${m} menit lalu` : m < 1440 ? `${Math.round(m / 60)} jam lalu` : `${Math.round(m / 1440)} hari lalu`; };
  return <div className="ofEdit"><p className="ofSmall">Kamu tidak perlu berbuat apa-apa. Mesin membaca tiap temuan dua kali sebelum tayang.</p>
    {!up.length && <p>Belum ada yang ditayangkan otomatis.</p>}
    {up.map(r => <article key={r.id}><b>{r.shop}</b><p>{r.line}</p><div><small>Tayang {ago(r.at)}</small><a href={`/feed/item-${r.item}`} target="_blank" rel="noreferrer">Lihat</a><button type="button" onClick={() => (sure === r.id ? void onPull(r.item!) : setSure(r.id))}>{sure === r.id ? "Tekan lagi" : "Tarik"}</button></div></article>)}
    {!!no.length && <details><summary>{no.length} yang tidak ditayangkan</summary><ul>{no.map(r => <li key={r.id + r.why}><b>{r.shop}</b> {r.line}<small>{r.why}</small></li>)}</ul></details>}</div>;
}
const Confetti = () => <div className="ofConf" aria-hidden="true">{Array.from({ length: 46 }, (_, k) => <i key={k} style={{ left: `${(k * 37) % 100}%`, animationDelay: `${(k % 9) * 0.07}s`, animationDuration: `${1.9 + (k % 5) * 0.28}s`, background: ["#e2b558", "#2fc890", "#ff8d85", "#b9a5f2", "#fff"][k % 5], ["--r" as string]: `${(k % 2 ? 1 : -1) * (300 + k * 13)}deg` }} />)}</div>;

/** Fourteen days of visits. Tap a bar to read that day; the last one is today and still growing. */
function Visits({ days }: { days: { day: string; n: number }[] }) {
  const [at, setAt] = useState(days.length - 1), top = Math.max(1, ...days.map(d => d.n)), d = days[Math.min(at, days.length - 1)];
  const a = days.slice(0, 7).reduce((s, x) => s + x.n, 0), b = days.slice(7).reduce((s, x) => s + x.n, 0);
  return (
    <div className="ofChart">
      <p className="ofRead"><b>{num(d.n)}</b> dilihat, {at === days.length - 1 ? "hari ini sampai sekarang" : dayName(d.day, true)}</p>
      <div className="ofBars" role="group" aria-label="Halaman dilihat per hari, 14 hari">{days.map((x, k) => <button key={x.day} type="button" className={k === at ? "on" : ""} aria-label={`${dayName(x.day, true)}: ${x.n}`} aria-pressed={k === at} onClick={() => setAt(k)} onMouseEnter={() => setAt(k)}><i style={{ height: `${Math.max(2, (x.n / top) * 100)}%` }} /></button>)}</div>
      <div className="ofAxis"><span>{dayName(days[0].day)}</span><span>{dayName(days[7].day)}</span><span>Hari ini</span></div>
      <p className="ofSmall">7 hari ini {num(b)}, 7 hari sebelumnya {num(a)}. Browser yang masuk Office tidak ikut dihitung sejak 24 Desember.</p>
    </div>
  );
}
/** A ranked list with a thin bar behind the number: easier to read than a pie. */
const Rank = ({ rows, none }: { rows: { k: string; n: number }[]; none: string }) => {
  const top = Math.max(1, ...rows.map(r => r.n));
  return rows.length ? <ul className="ofRank">{rows.map(r => <li key={r.k}><span>{r.k}</span><b>{num(r.n)}</b>{r.n > 0 && <i style={{ width: `${(r.n / top) * 100}%` }} />}</li>)}</ul> : <p className="ofSmall">{none}</p>;
};
/** What to do next. Every step has one button that really gets it done: open the right card, or copy a ready message for Claude. */
function Steps({ steps, onGo, onAsk, onAside }: { steps: Step[]; onGo: (s: Step) => void; onAsk: (s: Step) => void; onAside: (s: Step, days: number) => void }) {
  const [all, setAll] = useState(false), show = all ? steps : steps.slice(0, 3);
  return <>{!steps.length && <p className="ofSmall">Semua beres. Kantor memberi tahu kalau ada langkah baru.</p>}
    <ol className="ofSteps">{show.map(s => <li key={s.id}><small>{WHO[s.dept]?.name}</small><b>{s.title}</b><p>{s.why}.</p><div>
      {s.ask ? <button type="button" className="ofBtn go" onClick={() => onAsk(s)}>Minta Claude</button> : <button type="button" className="ofBtn go" onClick={() => onGo(s)}>Buka</button>}
      {s.ask && <button type="button" className="ofBtn" onClick={() => onAside(s, 7)}>Selesai</button>}<button type="button" className="ofBtn" onClick={() => onAside(s, 1)}>Besok</button></div></li>)}</ol>
    {steps.length > 3 && <button type="button" className="ofLinkB" onClick={() => setAll(!all)}>{all ? "Tampilkan tiga teratas" : `Lihat ${steps.length - 3} langkah lagi`}</button>}</>;
}
const Facts = ({ rows }: { rows: [string, string][] }) => <dl className="ofFacts">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
const Part = ({ t, side, children }: { t: string; side?: ReactNode; children: ReactNode }) => <section className="ofPart"><header><h3>{t}</h3>{side}</header>{children}</section>;

export function OfficePage() {
  const [token, setToken] = useState(() => { try { return localStorage.getItem("r4l_admin") || ""; } catch { return ""; } });
  const [data, setData] = useState<Data | null>(null);
  const [err, setErr] = useState(""), [note, setNote] = useState(""), [pw, setPw] = useState("");
  const [floor, setFloor] = useState<FloorId>(() => { const h = location.hash.slice(1); return FLOORS.some(f => f.id === h) ? (h as FloorId) : "3"; });
  const sendCard = useRef<HTMLDivElement>(null), wantsSend = useRef(location.hash === "#kirim"), wantsStep = useRef(location.hash === "#langkah");
  const [tower, setTower] = useState(false);
  const [who, setWho] = useState<string | null>(null);
  const [subs, setSubs] = useState<Row[]>([]), [says, setSays] = useState<Row[]>([]), [bad, setBad] = useState<Row[]>([]);
  const [armed, setArmed] = useState<number | null>(null), [pushOn, setPushOn] = useState<boolean | null>(null);
  const [started, setStarted] = useState<Record<string, number>>({}); // machines started from here, until their own stamp is newer
  const [fall, setFall] = useState<Sky["fall"]>(null), [temp, setTemp] = useState<number | null>(null);
  const [clock, setClock] = useState(() => Math.floor(Date.now() / 1000));
  const [sound, setSound] = useState(() => { try { return localStorage.getItem("r4l_office_sound") !== "0"; } catch { return true; } });
  const [party, setParty] = useState(false), [conf, setConf] = useState(0), [lampOff, setLampOff] = useState(false), [love, setLove] = useState(0), [woke, setWoke] = useState(0), [hop, setHop] = useState<string | null>(null);
  const [turn, setTurn] = useState(0), [quip, setQuip] = useState(0);
  const [won, setWon] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem("r4l_office_cups") || "[]") as string[]; } catch { return []; } });
  const sheet = useRef<HTMLDivElement>(null), from = useRef<{ x: number; y: number } | null>(null);
  useEffect(() => { const i = setInterval(() => { if (!document.hidden) setClock(Math.floor(Date.now() / 1000)); }, 1000); return () => clearInterval(i); }, []);
  // The windows show the real sky over London.
  useEffect(() => { fetch("/api/sky?lat=51.5&lng=-0.1").then(r => (r.ok ? r.json() : null)).then((d: { hours?: SkyHour[] } | null) => { const h = skyAt(d?.hours, Math.floor(Date.now() / 1000)); if (!h) return; setTemp(Math.round(h.c)); setFall(isWet(h) ? (h.s ? "snow" : "rain") : null); }).catch(() => {}); }, []);
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(""), 6000); return () => clearTimeout(t); }, [note]);
  useEffect(() => { if (who) sheet.current?.focus(); }, [who]);
  // The bell on the phone ("Posting baru siap") opens the sending card itself, also when the Office was already open.
  useEffect(() => { const h = () => { if (location.hash === "#kirim" || location.hash === "#langkah") { wantsSend.current = location.hash === "#kirim"; wantsStep.current = !wantsSend.current; setTower(false); setFloor("3"); setData(d => (d ? { ...d } : d)); } }; window.addEventListener("hashchange", h); return () => window.removeEventListener("hashchange", h); }, []);
  useEffect(() => { if (wantsSend.current && sendCard.current) { wantsSend.current = false; sendCard.current.scrollIntoView({ block: "start" }); } if (wantsStep.current && data?.admin) { wantsStep.current = false; document.getElementById("ofLangkah")?.scrollIntoView({ block: "start" }); } }, [data, floor]);
  const sing = (t: Tune, p = 0) => { if (sound) play(t, p); };
  const cheer = () => { setConf(c => c + 1); sing("win"); };
  // Somebody on the floor says something every few seconds: speaks for four, then a pause.
  useEffect(() => { const i = setInterval(() => { if (!document.hidden) setTurn(t => t + 1); }, 3400); return () => clearInterval(i); }, []);
  useEffect(() => { if (!party) return; const t = setTimeout(() => setParty(false), 8200); return () => clearTimeout(t); }, [party]);
  useEffect(() => { if (!conf) return; const t = setTimeout(() => setConf(0), 3600); return () => clearTimeout(t); }, [conf]);

  const api = useCallback((path: string, body?: unknown) => fetch(path, {
    method: body === undefined ? "GET" : "POST", cache: "no-store",
    headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body),
  }).then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.error || "Gagal"); return d; }), [token]);
  const load = useCallback(() => fetch("/api/office", { headers: token ? { authorization: `Bearer ${token}` } : {}, cache: "no-store" })
    .then(async r => {
      const d = await r.json(); if (!r.ok) throw new Error(d.error || "Gagal"); setData(d); setErr("");
      if (d.admin) {
        api("/api/admin/submissions").then(x => setSubs(x.submissions ?? [])).catch(() => {});
        api("/api/moderation/feed-comments").then(x => setSays(x.comments ?? [])).catch(() => {});
        api("/api/admin/items").then(x => setBad((x.items ?? []).filter((i: Row) => i.reportCount > 0))).catch(() => {});
      }
    }).catch(() => setErr("Office tidak bisa dimuat. Cek internet, lalu tekan Muat ulang.")), [token, api]);
  useEffect(() => {
    load();
    const i = setInterval(() => { if (!document.hidden) load(); }, 60000), v = () => { if (!document.hidden) load(); };
    document.addEventListener("visibilitychange", v);
    return () => { clearInterval(i); document.removeEventListener("visibilitychange", v); };
  }, [load]);
  useEffect(() => { if ("serviceWorker" in navigator && "PushManager" in window) navigator.serviceWorker.getRegistration().then(r => r?.pushManager.getSubscription()).then(x => setPushOn(!!x)).catch(() => setPushOn(false)); else setPushOn(null); }, [data?.admin]);

  // A Home Screen app keeps its own storage, so the login has to happen here and not on another page.
  const login = async () => {
    try {
      const r = await fetch("/api/admin/check", { headers: { authorization: `Bearer ${pw.trim()}` } });
      if (!r.ok) { setNote(r.status === 429 ? "Terlalu banyak percobaan. Tunggu sebentar." : "Token salah. Cek lagi, lalu coba sekali lagi."); return; }
      try { localStorage.setItem("r4l_admin", pw.trim()); } catch { /* ignore */ }
      setToken(pw.trim()); setPw(""); setNote("Selamat datang di Office.");
    } catch { setNote("Server tidak terjangkau. Cek internet."); }
  };
  const logout = () => { try { localStorage.removeItem("r4l_admin"); } catch { /* ignore */ } setToken(""); setSubs([]); setBad([]); setSays([]); setWho(null); setNote("Sudah keluar dari perangkat ini."); };
  const act = async (path: string, body: unknown, msg: string, wait = 0) => { try { await api(path, body); setNote(msg); setTimeout(load, wait); return true; } catch (e) { setNote((e as Error).message); return false; } };
  const run = async (id: string) => { setStarted(s => ({ ...s, [id]: Math.floor(Date.now() / 1000) })); if (!(await act("/api/admin/office/run", { id }, `${WHO[id].name} mulai bekerja.`, 6000))) setStarted(s => ({ ...s, [id]: 0 })); };
  const pushToggle = async () => {
    try {
      // The question must follow the tap at once: iPhones refuse it when something was waited for first.
      const said = pushOn ? "granted" : await Notification.requestPermission();
      const reg = await navigator.serviceWorker.register("/sw.js"); await navigator.serviceWorker.ready;
      const cur = await reg.pushManager.getSubscription();
      if (cur) { await api("/api/admin/office/push", { off: true, endpoint: cur.endpoint }); await cur.unsubscribe(); setPushOn(false); setNote("Alert dimatikan di perangkat ini."); return; }
      if (said !== "granted") { setNote("Alert diblokir. Di iPhone: Settings, Notifications, R4L Office, Allow Notifications."); return; }
      const key = (await fetch("/api/push/key").then(r => r.json())).key as string;
      const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(key.length / 4) * 4, "="));
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: Uint8Array.from(raw, c => c.charCodeAt(0)) as BufferSource });
      await api("/api/admin/office/push", { subscription: sub.toJSON() }); setPushOn(true); setNote("Alert menyala di perangkat ini."); load();
    } catch (e) { setNote((e as Error).message); }
  };
  const tick = (id: string, done: boolean) => { if (done) cheer(); setData(d => (d ? { ...d, jobs: d.jobs?.map(j => (j.id === id ? { ...j, done } : j)) } : d)); api("/api/admin/office/job", { id, done }).catch(() => { setNote("Centang belum tersimpan. Coba lagi."); load(); }); };
  const go = (f: FloorId) => { setFloor(f); setTower(false); setWho(null); setNote(""); if (f !== floor) sing("lift"); window.scrollTo({ top: 0 }); try { history.replaceState(null, "", "#" + f); } catch { /* ignore */ } };
  const step = (n: number) => { const k = FLOORS.findIndex(f => f.id === floor) + n; if (FLOORS[k]) go(FLOORS[k].id); };

  const admin = !!data?.admin, live = data ? data.health.reduce((a, h) => a + h.live, 0) : null;
  const inbox = subs.length + says.length + bad.length + (data?.shopsWaiting ?? 0) + (data?.autoEdit ? 0 : data?.finds?.length ?? 0);
  const problems = data?.priorities.filter(p => p.level === "bad") ?? [];
  const stateOf = (m: Machine): State => (m.paused ? "paused" : (started[m.id] ?? 0) > (m.lastRunAt ?? 0) && clock - started[m.id] < 180 ? "working" : m.state);
  const workers: Worker[] = (data?.machines ?? []).map(m => ({ id: m.id, name: WHO[m.id]?.name ?? m.name, state: stateOf(m) }));
  const minute = Math.floor(clock / 60) * 60;
  const light = useMemo(() => lightAt(minute, 51.5, -0.1), [minute]), vibe = useMemo(() => vibeFor(minute), [minute]);
  const ldn = (o: Intl.DateTimeFormatOptions) => new Date(clock * 1000).toLocaleString("id-ID", { timeZone: "Europe/London", ...o });
  const hour = Number(ldn({ hour: "2-digit", hour12: false }));
  const lampOf = (f: FloorId) => (workers.some(w => WHO[w.id]?.floor === f && w.state === "late") || (f === "1" && problems.length) || (admin && Object.entries(data?.depts ?? {}).some(([k, r]) => r.level === "bad" && WHO[k]?.floor === f)) ? "bad" : f === "3" && inbox ? "ask" : "ok");
  useEffect(() => { document.title = (inbox ? `(${inbox}) ` : "") + "R4L Office"; }, [inbox]);
  // Steps from the departments, plus the two things this page knows sooner: what lies on the desk now, and what has not gone to WhatsApp.
  const unsent = (data?.air?.posts ?? []).filter(p => !p.waAt).length + (data?.air?.made && !data.air.waAt ? 1 : 0), people = subs.length + says.length + bad.length + (data?.shopsWaiting ?? 0);
  const steps: Step[] = !admin ? [] : [...(data?.steps ?? []).filter(s => (s.id !== "people" || people > 0) && (s.id !== "finds" || !!data?.finds?.length) && !data?.jobs?.some(j => j.done && s.id === `job-${j.id}`)),
    ...(unsent ? [{ id: "wa", dept: "speaker", title: `Kirim ${unsent} posting ke WhatsApp Channel`, why: "Gambar dan teksnya sudah siap, tinggal tempel", score: 75, go: "#kirim" }] : [])].filter(s => !data?.off?.includes(s.id)).sort((a, b) => b.score - a.score);
  const F = FLOORS.find(f => f.id === floor)!;
  const last = data?.log[0];
  const openJobs = data?.jobs?.filter(j => !j.done) ?? [];
  const brief: string[] = !data ? [] : [
    `${num(live ?? 0)} penawaran aktif dan ${num(data.fuel.stations)} pom bensin ada di radar.`,
    problems.length ? `${problems.length} masalah: ${problems.map(p => say(p.text)).join("; ")}.` : workers.some(w => w.state === "late") ? `Terlambat jalan: ${workers.filter(w => w.state === "late").map(w => w.name).join(", ")}.` : workers.some(w => w.state === "paused") ? `Kamu menjeda ${workers.filter(w => w.state === "paused").map(w => w.name).join(", ")}. Yang lain normal.` : "Semua mesin bekerja normal.",
    ...(admin ? [inbox ? `${inbox} hal menunggu keputusanmu di bawah.` : "Tidak ada yang menunggu keputusanmu."] : []),
  ];
  const cups = data && admin ? cupsOf(data, live ?? 0) : [], fresh = cups.filter(c => c.have >= c.need && !won.includes(c.id)).map(c => c.id).join(",");
  // A new cup: confetti once, then it stays on the shelf.
  useEffect(() => { if (!fresh) return; const t = setTimeout(() => { setWon(w => { const n = [...new Set([...w, ...fresh.split(",")])]; try { localStorage.setItem("r4l_office_cups", JSON.stringify(n)); } catch { /* ignore */ } return n; }); setConf(c => c + 1); setNote(fresh.includes(",") ? `${fresh.split(",").length} piala baru di rakmu!` : "Piala baru di rakmu!"); }, 900); return () => clearTimeout(t); }, [fresh]);
  const has = (c: Cup) => c.have >= c.need || won.includes(c.id);
  const crew = [...workers.filter(w => WHO[w.id]?.floor === floor).map(w => w.id), ...(floor === "G" ? ["claude"] : [])];
  const talker = turn % 2 === 0 && crew.length ? crew[(turn / 2) % crew.length] : null, words = talker && data ? lines(talker, data, minute, inbox) : [];
  const catOn = FLOORS[Math.floor(clock / 3600) % FLOORS.length].id, catAwake = light === "day" || party || clock - woke < 12;
  const fun: Fun = { talk: party ? (crew[0] ? { id: crew[0], text: "Goyang, bos!" } : null) : talker && words.length ? { id: talker, text: words[Math.floor(turn / 2 / crew.length) % words.length] } : null, hop, lampOff, party, catOn, catAwake, love,
    onLamp: () => { setLampOff(!lampOff); sing("click"); }, onCat: () => { setLove(n => n + 1); setWoke(clock); sing("cat"); setNote(love ? "Oyen suka dielus." : "Kamu menemukan Oyen! Tiap jam dia pindah lantai."); } };
  const scene = { workers, papers: inbox, visits: data?.visits ?? [], live, comments: data?.feed?.shown ?? 0, people: subs.length + says.length + bad.length + (data?.shopsWaiting ?? 0), dates: data?.depts?.planner?.list?.length ?? 0, logged: admin, cups: cups.filter(has).length };
  const lineOf = (f: FloorId) => { const crew = workers.filter(w => WHO[w.id]?.floor === f), late = crew.filter(w => w.state === "late").length; return late ? `${late} mesin terlambat` : f === "4" ? (admin ? (steps.length ? `${steps.length} langkah disarankan` : "Semua departemen tenang") : "Angka setelah masuk") : f === "3" ? (admin ? (inbox ? `${inbox} menunggu keputusanmu` : "Tidak ada yang menunggu") : "Masuk dulu") : f === "2" ? (admin && data?.visits ? `${num(data.visits[13].n)} dilihat hari ini` : "Angka setelah masuk") : f === "1" ? `${num(live ?? 0)} penawaran aktif` : `${workers.filter(w => w.state !== "late" && w.state !== "paused").length} dari ${workers.length} mesin normal`; };
  const selM = data?.machines.find(m => m.id === who), W = who ? WHO[who] : undefined;
  const PLACE: Record<string, string> = { "#kirim": "ofKirim", "#meja": "ofDesk", "#tugas": "ofTugas" };
  const goStep = (s: Step) => { setWho(null); if (floor !== "3" || tower) go("3"); setTimeout(() => document.getElementById(PLACE[s.go ?? ""] ?? "ofDesk")?.scrollIntoView({ behavior: "smooth", block: "start" }), 120); };
  const askStep = (s: Step) => navigator.clipboard.writeText(s.ask ?? "").then(() => setNote("Tersalin. Tempel di chat Claude."), () => setNote("Tidak bisa menyalin di sini."));
  const aside = (s: Step, days: number) => { if (days > 1) cheer(); setData(d => (d ? { ...d, off: [...(d.off ?? []), s.id] } : d)); api("/api/admin/office/step", { id: s.id, days }).then(() => setNote(days > 1 ? "Dicatat. Muncul lagi minggu depan kalau angkanya masih meminta." : "Muncul lagi besok."), () => { setNote("Belum tersimpan. Coba lagi."); load(); }); };
  const stepList = (list: Step[]) => <Steps steps={list} onGo={goStep} onAsk={askStep} onAside={aside} />;
  const open = (id: string) => { if (id === "desk") document.getElementById("ofDesk")?.scrollIntoView({ behavior: "smooth", block: "start" }); else if (id === "live" || id === "feed" || id === "server") document.getElementById("ofPanel")?.scrollIntoView({ behavior: "smooth", block: "start" }); else if (id === "cups") document.getElementById("ofCups")?.scrollIntoView({ behavior: "smooth", block: "start" }); else { setWho(id); setQuip(0); setHop(id); sing("hello", Object.keys(TRIM).indexOf(id)); setTimeout(() => setHop(null), 700); } };

  return (
    <div className={"ofc " + light}>
      <header className="ofTop">
        <div><h1>Radar4Life Office</h1><p>{ldn({ weekday: "long", day: "numeric", month: "long" })}</p></div>
        <div className="ofClock"><b>{ldn({ hour: "2-digit", minute: "2-digit" }).replace(".", ":")}</b><p>London{temp !== null ? `, ${temp}°` : ""}</p></div>
      </header>
      <div className="ofMain">
        <div className="ofStage">
          <div className="ofRoom" onPointerDown={e => { from.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={e => { const a = from.current; from.current = null; if (a && Math.abs(e.clientX - a.x) > 60 && Math.abs(e.clientY - a.y) < 40) step(e.clientX < a.x ? 1 : -1); }}>
            {tower ? <OfficeTower floors={FLOORS.map(f => ({ ...f, line: lineOf(f.id) }))} data={scene} sky={{ light, fall }} vibe={vibe} fun={fun} onPick={go} /> : <OfficeFloor key={floor} id={floor} sky={{ light, fall }} vibe={vibe} fun={fun} onOpen={open} data={scene} />}
          </div>
          <div className="ofPlay"><button type="button" aria-pressed={tower} onClick={() => setTower(!tower)}>{tower ? "Kembali" : "Seluruh gedung"}</button><button type="button" className="p" disabled={party} onClick={() => { setParty(true); setConf(c => c + 1); sing("party"); }}>{party ? "Pesta!" : "Mulai pesta"}</button><button type="button" aria-pressed={sound} onClick={() => { const n = !sound; setSound(n); if (n) play("hello"); try { localStorage.setItem("r4l_office_sound", n ? "1" : "0"); } catch { /* ignore */ } }}>{sound ? "Suara hidup" : "Suara mati"}</button></div>
          <nav className="ofLift" aria-label="Lift">{FLOORS.map(f => <button key={f.id} type="button" className={(f.id === floor && !tower ? "on " : "") + lampOf(f.id)} aria-current={f.id === floor ? "page" : undefined} aria-label={`Lantai ${f.id}: ${f.name}${f.id === "3" && inbox ? `, ${inbox} menunggu` : ""}`} onClick={() => go(f.id)}><b>{f.id}</b><span>{f.tab}</span><i>{f.id === "3" && inbox ? inbox : ""}</i></button>)}</nav>
          {last && !tower && <p className={"ofTicker " + last.level}><i />{say(last.text)}<time>{ago(Math.max(0, clock - last.ts))}</time></p>}
        </div>

        <main className={"ofPanel" + (tower ? " away" : "")} id="ofPanel" key={floor}>
          <h2>{F.name}</h2>
          {err && <div className="ofPart ofErr"><p>{err}</p><button type="button" className="ofBtn" onClick={load}>Muat ulang</button></div>}
          {!data && !err && <p className="ofSmall">Membuka pintu…</p>}

          {data && !admin && <form className="ofPart ofLogin" onSubmit={e => { e.preventDefault(); login(); }}>
            <h3>Masuk ke Office</h3><p>Ketik token admin-mu. Token disimpan di perangkat ini saja.</p>
            <div><input type="password" autoComplete="current-password" name="admintoken" placeholder="Token admin" aria-label="Token admin" value={pw} onChange={e => setPw(e.target.value)} /><button type="submit" className="ofBtn go" disabled={!pw.trim()}>Masuk</button></div>
          </form>}

          {data && floor === "3" && <>
            <div className="ofBrief"><p><b>{hour < 11 ? "Selamat pagi." : hour < 15 ? "Selamat siang." : hour < 18 ? "Selamat sore." : "Selamat malam."}</b> {brief.join(" ")}</p></div>
            {admin && <div id="ofLangkah"><Part t="Langkah hari ini" side={<span className="ofN">{steps.length ? `${steps.length} disarankan` : "Beres"}</span>}>{stepList(steps)}</Part></div>}
            {admin && <div id="ofDesk"><Part t="Di mejamu" side={<span className="ofN">{inbox || "Kosong"}</span>}>
              {!inbox && <p className="ofSmall">Komentar, kiriman, dan laporan pengunjung muncul di sini. HP-mu berbunyi saat ada komentar baru.</p>}
              {says.map(c => <article className="ofAsk" key={"c" + c.id}><small>Komentar di Feed{c.nick ? `, dari ${c.nick}` : ""}</small><p>{c.body}</p><div><button type="button" className="ofBtn go" onClick={async () => { if (await act("/api/moderation/feed-comments/review", { id: c.id, action: "approve" }, "Komentar sudah tampil.")) { cheer(); setSays(x => x.filter(y => y.id !== c.id)); } }}>Tampilkan</button><button type="button" className="ofBtn" onClick={async () => { if (await act("/api/moderation/feed-comments/review", { id: c.id, action: "reject" }, "Komentar ditolak.")) setSays(x => x.filter(y => y.id !== c.id)); }}>Tolak</button></div></article>)}
              {subs.map(s => <article className="ofAsk" key={"s" + s.id}><small>Kiriman pengunjung{s.postcode ? `, ${s.postcode}` : s.online ? ", online" : ""}</small><p>{s.title}</p><p className="ofSmall">{[s.place_name, s.value_label].filter(Boolean).join(", ")}{s.source_url && <> <a href={s.source_url} target="_blank" rel="noreferrer">Lihat sumber</a></>}</p><div><button type="button" className="ofBtn go" onClick={async () => { if (await act("/api/admin/submission", { id: s.id, action: "approve" }, "Sudah terbit di radar.")) { cheer(); setSubs(x => x.filter(y => y.id !== s.id)); } }}>Terbitkan</button><button type="button" className="ofBtn" onClick={async () => { if (await act("/api/admin/submission", { id: s.id, action: "reject" }, "Kiriman ditolak.")) setSubs(x => x.filter(y => y.id !== s.id)); }}>Tolak</button></div></article>)}
              {bad.map(i => <article className="ofAsk" key={"b" + i.id}><small>Dilaporkan {i.reportCount} kali</small><p>{i.title}</p><p className="ofSmall">{i.placeName}</p><div><button type="button" className="ofBtn go" onClick={async () => { if (await act("/api/admin/action", { id: i.id, action: "recheck" }, "Ditandai masih benar.")) setBad(x => x.filter(y => y.id !== i.id)); }}>Masih benar</button><button type="button" className="ofBtn no" onClick={async () => { if (armed !== i.id) { setArmed(i.id); return; } setArmed(null); if (await act("/api/admin/action", { id: i.id, action: "delete" }, "Penawaran dihapus.")) setBad(x => x.filter(y => y.id !== i.id)); }}>{armed === i.id ? "Tekan lagi untuk hapus" : "Hapus"}</button></div></article>)}
              {!data.autoEdit && !!data.finds?.length && <Finds rows={data.finds} onAnswer={async (use, drop) => { const gone = new Set([...use.map(f => f.id), ...drop]); if (await act("/api/admin/office/finds", { use, drop }, use.length ? `${use.length} sudah tayang di radar.` : `${drop.length} dibuang.`)) { if (use.length) cheer(); setData(d => (d ? { ...d, finds: d.finds?.filter(x => !gone.has(x.id)) } : d)); } }} />}
              {!!data.shopsWaiting && <article className="ofAsk"><small>Iklan dari toko</small><p>{data.shopsWaiting} kiriman toko perlu dicek</p><div><a className="ofBtn go" href="/moderation" target="_blank" rel="noreferrer">Buka dan cek</a></div></article>}
            </Part></div>}
            {admin && data.autoEdit && <Part t="Dikerjakan Penyunting" side={<span className="ofN">{data.finds?.length ? `${data.finds.length} dinilai` : "Beres"}</span>}><Edited rows={data.edited ?? []} now={clock} onPull={async id => { if (await act("/api/admin/office/pull", { id }, "Sudah ditarik dari radar.")) setData(d => (d ? { ...d, edited: d.edited?.map(c => (c.item === id ? { ...c, item: null, yes: false, why: "Ditarik olehmu" } : c)) } : d)); }} /></Part>}
            {admin && data.air && <div ref={sendCard} id="ofKirim"><Part t="Kiriman hari ini" side={<span className="ofN">{data.air.made || data.air.posts.length ? `${(data.air.made ? 1 : 0) + data.air.posts.length} posting` : "Jam 07.00"}</span>}><Broadcast air={data.air} api={api} now={minute} say={setNote} onReload={load} onTest={() => act("/api/admin/office/test-telegram", {}, "Telegram siap: bot boleh memposting. Tidak ada pesan yang dikirim.")} onDone={(post, done) => {
              if (done) cheer(); const at = done ? clock : null;
              setData(d => (d?.air ? { ...d, air: post ? { ...d.air, posts: d.air.posts.map(x => (x.id === post.id ? { ...x, waAt: at } : x)) } : { ...d.air, waAt: at } } : d)); api("/api/admin/office/aired", { id: post?.id ?? 0, done }).catch(() => load());
            }} /></Part></div>}
            {admin && data.air && <Part t="Radar Friday" side={<span className="ofN">{data.air.friday ? dayName(data.air.friday.day) : "Mulai 1 Januari"}</span>}>{data.air.friday ? <article className="ofAsk"><small>Edisi terbaru</small><p>{data.air.friday.subject}</p><div><a className="ofBtn go" href="/friday" target="_blank" rel="noreferrer">Lihat emailnya</a></div></article> : <p className="ofSmall">Tiap Jumat jam 07.00 edisi baru dibuat sendiri. Belum ada yang dikirim ke pelanggan.</p>}</Part>}
            {admin && data.jobs && <div id="ofTugas"><Part t="Daftar tugasmu" side={<span className="ofN">{openJobs.length} tersisa</span>}><div className="ofJobs">{data.jobs.map(j => <label key={j.id} className={j.done ? "done" : ""}><input type="checkbox" checked={j.done} onChange={e => tick(j.id, e.target.checked)} /><span>{j.text}{j.due && !j.done && <small>Tenggat {dayName(j.due)}</small>}</span></label>)}</div></Part></div>}
            {admin && <div id="ofCups"><Part t="Rak piala" side={<span className="ofN">{cups.filter(has).length} dari {cups.length}</span>}><ul className="ofCups">{cups.map(c => <li key={c.id} className={has(c) ? "won" : ""}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12v2h3v3a4 4 0 0 1-4 4 5 5 0 0 1-4 3v3h3v3H8v-3h3v-3a5 5 0 0 1-4-3 4 4 0 0 1-4-4V5h3zm0 4H5v1a2 2 0 0 0 1 1.700zm12 0v2.700A2 2 0 0 0 19 8V7z" /></svg><span>{c.name}<small>{has(c) ? "Sudah diraih" : `${num(Math.min(c.have, c.need))} dari ${num(c.need)}`}</small></span></li>)}</ul></Part></div>}
            {admin && <Part t="Alert di HP" side={<span className={"ofN" + (data.pushDevices ? " good" : "")}>{data.pushDevices ? `${data.pushDevices} perangkat` : "Mati"}</span>}>
              {pushOn === null ? <><p className="ofSmall">Ini dibuka di browser biasa. Di iPhone, alert hanya jalan dari ikon di Home Screen: tekan Share, Add to Home Screen, lalu buka R4L Office dari ikonnya.</p></>
                : !data.pushReady ? <p className="ofSmall">Kunci alert belum ada di server.</p>
                : <><p className="ofSmall">{pushOn ? "Perangkat ini berbunyi untuk komentar baru dan masalah baru, plus ringkasan setiap pagi setelah 07.00." : "Perangkat ini belum berbunyi. Nyalakan untuk komentar baru, masalah, dan ringkasan pagi."}</p><div className="ofRow"><button type="button" className={"ofBtn" + (pushOn ? "" : " go")} onClick={pushToggle}>{pushOn ? "Matikan" : "Nyalakan alert"}</button>{pushOn && <button type="button" className="ofBtn" onClick={() => act("/api/admin/office/test-push", {}, "Alert percobaan dikirim.")}>Kirim percobaan</button>}</div></>}
            </Part>}
          </>}

          {data && floor === "4" && admin && <>
            <Part t="Semua departemen" side={<span className="ofN">{DEPARTMENTS.length}</span>}><div className="ofDepts">{DEPARTMENTS.map(x => {
              const r = data.depts?.[x.crew[0]], crew = data.machines.filter(m => x.crew.includes(m.id)), lvl = crew.some(m => m.state === "late") || (x.crew[0] === "brain" && problems.length) ? "bad" : r?.level ?? "ok";
              return <button key={x.name} type="button" className={lvl} onClick={() => setWho(x.crew[0])}><i /><span><b>{x.name}</b><small>{(DEPT_OWN.has(x.crew[0]) ? r?.line ?? "Laporan pertama segera datang" : x.line(data))}</small></span><em>{x.crew.map(c => WHO[c].name).join(", ")}</em></button>; })}</div></Part>
            <Part t="Susunan tim" side={<span className="ofN">{TEAM.length} dan {data.machines.length} mesin</span>}><ul className="ofTeam">{TEAM.map(([n, r, w]) => <li key={n}><b>{n}</b><span>{r}</span><small>{w}</small></li>)}<li><b>{data.machines.length} mesin</b><span>Jalan sendiri siang dan malam</span><small>Membaca, memeriksa, mengingatkan, dan mengirim ke Telegram</small></li></ul></Part>
            {data.week && <Part t="Rapat Senin" side={<span className="ofN">{dayName(data.week.monday)}</span>}><Facts rows={[["Dilihat minggu lalu", num(data.week.views)], ["Minggu sebelumnya", num(data.week.before)], ["Klik keluar", num(data.week.clicks)], ["Tamu terbanyak dari", data.week.best ?? "belum jelas"], ["Hari paling ramai", data.week.busiest ? dayName(data.week.busiest, true) : "belum ada"]]} /></Part>}
            {!!data.depts?.planner?.list?.length && <Part t={data.depts.planner.listName ?? "Kalender"}><ul className="ofList">{data.depts.planner.list.map(l => <li key={l.t}><span>{l.t}<small>{l.s}</small></span></li>)}</ul></Part>}
          </>}
          {data && !admin && floor === "4" && <p className="ofSmall">Laporan departemen terlihat setelah kamu masuk.</p>}

          {data && floor === "2" && admin && <>
            {data.visits && <Part t="Halaman dilihat, 14 hari"><Visits days={data.visits} /></Part>}
            <Part t="Datang dari mana" side={<span className="ofN">14 hari</span>}><Rank rows={(data.from ?? []).map(r => ({ k: nice(r.src, CHANNEL), n: r.n }))} none="Belum ada kunjungan dari link kita yang tercatat." /></Part>
            <Part t="Halaman paling ramai" side={<span className="ofN">7 hari</span>}><Rank rows={(data.growth?.topPages ?? []).map(p => ({ k: PATHS[p.path] ?? p.path, n: p.n }))} none="Belum ada kunjungan minggu ini." /></Part>
            {data.feed && <Part t="Feed" side={<a href="/feed" target="_blank" rel="noreferrer">Buka Feed</a>}>
              <div className="ofTrio"><div><b>{num(data.feed.likes)}</b><span>suka</span></div><div><b>{num(data.feed.shown)}</b><span>komentar tampil</span></div><div><b>{num(data.feed.answers.reduce((a, x) => a + x.n, 0))}</b><span>jawaban minggu ini</span></div></div>
              <p className="ofQ">{data.feed.question}</p><Rank rows={data.feed.answers.map(a => ({ k: a.a, n: a.n }))} none="" />
            </Part>}
            <Part t="Dicari tapi tidak ketemu" side={<span className="ofN">7 hari</span>}><Rank rows={(data.misses ?? []).map(m => ({ k: m.q, n: m.n }))} none="Semua pencarian minggu ini menemukan hasil." /></Part>
            <Part t="Klik ke toko dan penyelenggara" side={<span className="ofN">7 hari</span>}><Rank rows={(data.revenue?.outboundClicksLast7Days ?? []).map(o => ({ k: nice(o.source, { ...SOURCE, ...OUTS }), n: o.n }))} none="Belum ada klik keluar minggu ini." /></Part>
            <Part t="Yang mengikuti kita"><div className="ofTrio"><div><b>{num(data.growth?.subscribers ?? 0)}</b><span>email</span></div><div><b>{num(data.growth?.pushSubscribers ?? 0)}</b><span>alert pengunjung</span></div><div><b>{num(data.confirmsLast7Days ?? 0)}</b><span>"masih benar"</span></div></div></Part>
          </>}

          {data && floor === "1" && <>
            {data.priorities.some(p => p.level !== "ok") && <Part t="Perlu perhatian">{data.priorities.filter(p => p.level !== "ok").map(p => <p key={p.key} className={"ofFlag " + p.level}><i />{say(p.text)}</p>)}</Part>}
            <Part t="Isi radar" side={<span className="ofN">{num(live ?? 0)} aktif</span>}><Rank rows={[...data.health].sort((a, b) => b.live - a.live).map(h => ({ k: nice(h.source, SOURCE), n: h.live }))} none="Radar kosong." /></Part>
            <Part t="Harga BBM" side={<a href="/fuel" target="_blank" rel="noreferrer">Buka</a>}><div className="ofTrio"><div><b>{num(data.fuel.stations)}</b><span>pom bensin</span></div><div><b>{num(data.fuel.withE10)}</b><span>harga bensin</span></div><div><b>{num(data.fuel.withB7)}</b><span>harga diesel</span></div></div></Part>
            {!!data.checks?.n && <Part t="Hasil Pemeriksa" side={<span className="ofN">{num(data.checks.n)} dibuka</span>}><div className="ofTrio"><div><b>{num(data.checks.seen ?? 0)}</b><span>masih benar</span></div><div><b>{num(data.checks.other ?? 0)}</b><span>berubah atau hilang</span></div><div><b>{num(data.checks.blind ?? 0)}</b><span>tidak terbaca mesin</span></div></div>
              {!!data.look?.length && <><p className="ofQ">Perlu dilihat</p><ul className="ofList">{data.look.map(l => <li key={l.id}><span><a href={l.url} target="_blank" rel="noreferrer">{l.title}</a><small>{l.place}. {l.verdict === "gone" ? "Halamannya sudah tidak ada atau berakhir" : `Tidak ketemu di halaman: ${l.note ?? "angkanya"}`}</small></span><time>{l.hidden ? "Disimpan" : "Masih tampil"}</time></li>)}</ul><p className="ofSmall">Minta Claude membetulkan yang berubah.</p></>}</Part>}
            {!!data.expiring?.length && <Part t="Habis dalam 3 hari" side={<span className="ofN">{data.expiring.length}</span>}><p className="ofSmall">Sebagian memang selesai di tanggal ini. Sisanya bisa kamu minta Claude cek ulang; yang tidak dicek hilang sendiri supaya radar tetap benar.</p><ul className="ofList">{data.expiring.map(e => <li key={e.id}><span>{e.title}<small>{e.place}</small></span><time>{new Date(e.end * 1000).toLocaleDateString("id-ID", { day: "numeric", month: "short", timeZone: "Europe/London" })}</time></li>)}</ul></Part>}
          </>}

          {data && floor === "G" && admin && <button type="button" className="ofBtn go ofWake" disabled={clock - (started.collector ?? 0) < 180} onClick={async () => { sing("win"); for (const id of ["collector", "mapper", "pump", "checker", "speaker", "janitor", "watch", "explorer", "editor", "engineer", "designer", "guide", "analyst", "planner", "partner", "clerk", "host", "brain"]) { setStarted(s => ({ ...s, [id]: Math.floor(Date.now() / 1000) })); await api("/api/admin/office/run", { id }).catch(() => {}); } setNote("Semua robot bekerja!"); setTimeout(load, 8000); }}>{clock - (started.collector ?? 0) < 180 ? "Semua sedang bekerja" : "Semua robot, kerja!"}</button>}
          {data && (floor === "G" || floor === "1") && <Part t={floor === "G" ? "Semua mesin" : "Mesin di lantai ini"}><div className="ofMachines">{data.machines.filter(m => floor === "G" || WHO[m.id]?.floor === floor).map(m => { const s = stateOf(m), left = Math.max(0, m.nextRunAt - clock); return <button key={m.id} type="button" className={"s-" + s} onClick={() => setWho(m.id)}><i /><span><b>{WHO[m.id]?.name ?? m.name}</b><small>{(started[m.id] ?? 0) > (m.lastRunAt ?? 0) && s === "working" ? "Sedang jalan" : STATE_WORD[s] + (m.lastRunAt && s !== "paused" ? `, ${ago(Math.max(0, clock - m.lastRunAt))}` : "")}</small></span><em>{m.paused ? "Berhenti" : span(left)}</em></button>; })}</div></Part>}
          {data && floor === "G" && <>
            <Part t="Catatan kantor"><ul className="ofList log">{data.log.slice(0, 12).map((l, k) => <li key={k} className={l.level}><span><i />{say(l.text)}</span><time>{ago(Math.max(0, clock - l.ts))}</time></li>)}</ul></Part>
            {admin && <Part t="Pintu keluar masuk"><div className="ofRow"><a className="ofBtn" href="https://dash.cloudflare.com" target="_blank" rel="noreferrer">Cloudflare</a><a className="ofBtn" href="https://github.com" target="_blank" rel="noreferrer">GitHub</a><a className="ofBtn" href="https://search.google.com/search-console" target="_blank" rel="noreferrer">Search Console</a><a className="ofBtn" href="https://mail.google.com/mail/u/0/#drafts" target="_blank" rel="noreferrer">Draft Gmail</a><button type="button" className="ofBtn no" onClick={logout}>Keluar dari perangkat ini</button></div></Part>}
          </>}
          {data && !admin && floor === "2" && <p className="ofSmall">Angka pengunjung terlihat setelah kamu masuk.</p>}
          <p className="ofFoot"><a href="/">Buka radar4life.com</a></p>
        </main>
      </div>

      {who && <div className="ofShade" onClick={() => setWho(null)} />}
      {who && <div className="ofSheet" role="dialog" aria-modal="true" aria-label={W?.name ?? "Claude"} tabIndex={-1} ref={sheet} onKeyDown={e => { if (e.key === "Escape") setWho(null); }}>
        <header><button type="button" className="ofPoke" aria-label="Ajak bicara" onClick={() => { setQuip(q => q + 1); sing("hello", quip); }}><Portrait key={quip} w={workers.find(w => w.id === who) ?? { id: "claude", name: "Claude", state: "idle" }} trim={(TRIM[who] ?? "mint") + " hop"} xmas={vibe === "christmas"} /></button><h3>{W?.name ?? "Claude"}</h3><button type="button" className="ofBtn" onClick={() => setWho(null)}>Tutup</button></header>
        {data && <p className="ofQuote">{(l => l[quip % l.length])(lines(who, data, clock, inbox))}</p>}
        {who === "claude" && <><p>Membangun dan memperbaiki website. Claude bekerja saat kamu mengirim pesan di chat, tidak berjalan sendiri di gedung ini.</p>{admin && <p className="ofSmall">{data?.errors?.length ? `Catatan teknis terakhir: ${say(data.errors[0].text)}, ${ago(Math.max(0, clock - data.errors[0].ts))}.` : "Tidak ada error mesin yang tercatat."}</p>}</>}
        {selM && W && <>
          <p>{W.does}</p>
          <p className="ofState"><i className={"s-" + stateOf(selM)} />{STATE_WORD[stateOf(selM)]}{selM.lastRunAt ? `. Terakhir ${ago(Math.max(0, clock - selM.lastRunAt))}` : ""}. Jalan tiap {selM.everyMinutes >= 60 ? `${selM.everyMinutes / 60} jam` : `${selM.everyMinutes} menit`}.</p>
          {admin ? <div className="ofRow">{who !== "alerts" && <button type="button" className="ofBtn go" onClick={() => run(who)}>Jalankan sekarang</button>}<button type="button" className="ofBtn" onClick={() => act("/api/admin/office/pause", { id: who, paused: !selM.paused }, selM.paused ? `${W.name} bekerja lagi.` : `${W.name} dijeda sampai kamu jalankan lagi.`)}>{selM.paused ? "Lanjutkan" : "Jeda"}</button></div> : <p className="ofSmall">Masuk dulu untuk menjalankan atau menjeda.</p>}
          {admin && data?.depts?.[who] && <><h4>{data.depts[who].line}</h4><Facts rows={data.depts[who].facts} />
            {steps.some(s => s.dept === who) && stepList(steps.filter(s => s.dept === who))}
            {!!data.depts[who].list?.length && <><h4>{data.depts[who].listName}</h4><ul className="ofList">{data.depts[who].list!.map((l, k) => <li key={k}><span>{l.t}<small>{l.s}</small></span></li>)}</ul></>}</>}
          {!!data?.history?.[who]?.length && <><h4>Hasil terakhir</h4><ul className="ofList">{data.history[who].map((h, k) => <li key={k}><span>{nice(h.source, SOURCE)}<small>{h.error ? (h.error.includes("429") ? "Server meminta jeda, lanjut di giliran berikutnya" : h.error) : `${num(h.fetched)} dibaca, ${num(h.saved)} disimpan`}</small></span><time>{ago(Math.max(0, clock - h.ranAt))}</time></li>)}</ul></>}
        </>}
      </div>}
      {conf > 0 && <Confetti key={conf} />}
      <p className={"ofSaid" + (note ? " on" : "")} role="status">{note}</p>
    </div>
  );
}
