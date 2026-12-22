// Pictures for shops, by the same rule as the offer cards: a real photo of the shop with a free licence and its credit,
// then the icon the shop itself publishes, then its initials. Never a stock photo. Photos are served by our own Worker.
type P = { file: string; by: string; lic: string };
const PHOTO: Record<string, P> = {
  "John Lewis": { file: "John Lewis Store, Oxford Street, London W1 during COVID lock down.jpg", by: "Kwh1050", lic: "CC BY-SA 4.0" },
  Whistles: { file: "Whistles Stonegate York.jpg", by: "Malcolmxl5", lic: "CC BY-SA 4.0" },
  Dunelm: { file: "Reading , Dunelm Store - geograph.org.uk - 5058872.jpg", by: "Lewis Clarke", lic: "CC BY-SA 2.0" },
  IKEA: { file: "The IKEA Store Croft Road Coventry - geograph.org.uk - 2805604.jpg", by: "John Evans", lic: "CC BY-SA 2.0" },
  "M&S": { file: "Marks & Spencer store, Newborough - geograph.org.uk - 3752866.jpg", by: "Christopher Hall", lic: "CC BY-SA 2.0" },
  Next: { file: "Next Store Canterbury England UK 2004 LTT.jpg", by: "Wars", lic: "CC BY-SA 3.0" },
  Tesco: { file: "Tesco Burscough store.JPG", by: "Rept0n1x", lic: "CC BY-SA 3.0" },
  Morrisons: { file: "Morrisons, Kilmarnock.jpg", by: "Ian Rainey", lic: "CC BY-SA 2.0" },
  "Sainsbury's": { file: "Sainsbury's store at Alphinton - geograph.org.uk - 2468897.jpg", by: "Steve Daniels", lic: "CC BY-SA 2.0" },
  Aldi: { file: "Aldi store, Berwick - geograph.org.uk - 3322529.jpg", by: "Barbara Carr", lic: "CC BY-SA 2.0" },
  Lidl: { file: "Lidl Store, Blackpole, Worcester - geograph.org.uk - 4991619.jpg", by: "Jeff Gogarty", lic: "CC BY-SA 2.0" },
  Waitrose: { file: "Waitrose store, High Street, Marlborough - geograph.org.uk - 5444713.jpg", by: "David Smith", lic: "CC BY-SA 2.0" },
};
const LOGO: Record<string, string> = {
  AllSaints: "allsaints.com", Seasalt: "seasaltcornwall.com", "Sephora UK": "sephora.co.uk", Boden: "boden.co.uk", "Oliver Bonas": "oliverbonas.com", Boots: "boots.com", Currys: "currys.co.uk", Asda: "corporate.asda.com",
};
export const photoOf = (shop: string) => (PHOTO[shop] ? "/api/photo?f=" + encodeURIComponent(PHOTO[shop].file) : null);
export const logoOf = (shop: string) => (LOGO[shop] ? "/api/brand/" + LOGO[shop] : null);
export const initials = (shop: string) => { const w = shop.replace(/['.]/g, "").split(/[^A-Za-z0-9]+/).filter(Boolean); return /^[A-Z]{2,4}$/.test(shop) ? shop : ((w.length > 1 ? w[0][0] + w[1][0] : (w[0] ?? "?").slice(0, 2)).toUpperCase()); };
export const creditsFor = (shops: string[]) => [...new Set(shops)].filter(s => PHOTO[s]).map(s => ({ shop: s, by: PHOTO[s].by, lic: PHOTO[s].lic, page: "https://commons.wikimedia.org/wiki/File:" + encodeURIComponent(PHOTO[s].file.replace(/ /g, "_")) }));
