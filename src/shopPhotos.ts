// Pictures for shops, by the same rule as the offer cards: a real photo of the shop with a free licence and its credit,
// then the icon the shop itself publishes, then its initials. Never a stock photo. Photos are served by our own Worker.
type P = { file: string; by: string; lic: string };
const PHOTO: Record<string, P> = {
  "Mountain Warehouse": { file: "Newport High Street Mountain Warehouse branch.JPG", by: "Editor5807", lic: "CC BY 3.0" },
  Superdry: { file: "Superdry store, Petty Cury - geograph.org.uk - 6221778.jpg", by: "Hugh Venables", lic: "CC BY-SA 2.0" },
  Goldsmiths: { file: "Jewellers, St Nicholas Centre.JPG", by: "A P Monblat", lic: "CC BY-SA 4.0" },
  "Oliver Bonas": { file: "Oliver Bonas 26 Lordship Lane SE22 8HJ.jpg", by: "Ash TheFreecycler", lic: "CC BY 2.0" },
  Seasalt: { file: "Seasalt, Fore Street, St Ives, Cornwall - September 2021.jpg", by: "Mutney", lic: "CC BY-SA 4.0" },
  "White Stuff": { file: "White Stuff shop in Norwich - geograph.org.uk - 7678964.jpg", by: "TCExplorer", lic: "CC BY-SA 2.0" },
  "The Entertainer": { file: "The Entertainer, Southside Wandsworth.jpg", by: "Edward Hands", lic: "CC BY-SA 4.0" },
  "Sports Direct": { file: "SportsDirect.com Shirebrook Store.jpg", by: "Sdmvaradha", lic: "CC BY-SA 4.0" },
  "Dr. Martens": { file: "Pair of brown Dr Martens 1460 boots.jpg", by: "Nick-D", lic: "CC BY-SA 4.0" },
  "Space NK": { file: "Space NK South Molton Street Store.jpg", by: "Emid998909", lic: "CC BY-SA 4.0" },
  "Sephora UK": { file: "Sephora Store (14606936859).jpg", by: "Mike Mozart", lic: "CC BY 2.0" },
  "TM Lewin": { file: "T.M.Lewin Bow Lane shop.jpg", by: "T.M.Lewin", lic: "CC0" },
  "Crew Clothing": { file: "Salisbury, Queen Street, Crew Clothing Company and Loake Shoes - geograph.org.uk - 7047883.jpg", by: "Michael Garlick", lic: "CC BY-SA 2.0" },
  Mango: { file: "Mango store in Barcelona.jpg", by: "Kevin Krejci", lic: "CC BY 2.0" },
  Dyson: { file: "Dyson Demo Store, London.jpg", by: "Tristan Surtel", lic: "CC BY-SA 4.0" },
  "Heal's": { file: "Heals, Tottenham Court Rd - geograph.org.uk - 6003051.jpg", by: "N Chadwick", lic: "CC BY-SA 2.0" },
  Harrods: { file: "Harrods of Knightsbridge, London, SW1 - geograph.org.uk - 3262298.jpg", by: "Christine Matthews", lic: "CC BY-SA 2.0" },
  Boots: { file: "Boots the chemist, High Street, Guildford - geograph.org.uk - 2791673.jpg", by: "Stacey Harris", lic: "CC BY-SA 2.0" },
  Hobbs: { file: "Hobbs, Hampstead, NW3.jpg", by: "Ewan-M", lic: "CC BY-SA 2.0" },
  "Ralph Lauren": { file: "Ralph Lauren Classic Factory Store.jpg", by: "Deerpeter", lic: "CC BY-SA 4.0" },
  Homebase: { file: "Salisbury , Homebase Store - geograph.org.uk - 3106503.jpg", by: "Lewis Clarke", lic: "CC BY-SA 2.0" },
  "New Look": { file: "New Look store, Whitefriargate, Hull - geograph.org.uk - 5717351.jpg", by: "Ian S", lic: "CC BY-SA 2.0" },
  "Michael Kors": { file: "Michael Kors store in Toronto.jpg", by: "Bargainmoose", lic: "CC BY 2.0" },
  "John Lewis": { file: "John Lewis, Oxford Street, London W1 - geograph.org.uk - 3261032.jpg", by: "Christine Matthews", lic: "CC BY-SA 2.0" },
  Whistles: { file: "Whistles Stonegate York.jpg", by: "Malcolmxl5", lic: "CC BY-SA 4.0" },
  Dunelm: { file: "Dunelm store, Newquay Road, Truro, Cornwall - October 2023.jpg", by: "Mutney", lic: "CC BY-SA 4.0" },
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
