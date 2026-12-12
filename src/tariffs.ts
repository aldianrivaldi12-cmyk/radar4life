/* Social tariffs: cheaper broadband and mobile plans for people on certain benefits.
   Facts copied accurately from Ofcom's page "Social tariffs" (page updated 2 December 2026, 37 packages), checked 12 December 2026.
   Ofcom copyright terms: free to reproduce if accurate, not misleading, and acknowledged as Ofcom copyright with the page title.
   No commission, no tracked links. Prices change, so the page always points back to Ofcom and the provider. */
export type Nation = "England" | "Scotland" | "Wales" | "Northern Ireland";
export type Tariff = {
  provider: string;
  plan: string;
  price: number;              // pounds per month
  speed: string;              // as Ofcom shows it
  mbps: number | null;        // for sorting; null when Ofcom gives no figure
  where: string;              // as Ofcom shows it
  nations: Nation[];          // where it can be offered
  everywhere: boolean;        // Ofcom lists it as UK-wide
  mobile: boolean;
  note?: string;
};

export const TARIFF_SOURCE = {
  url: "https://www.ofcom.org.uk/phones-and-broadband/saving-money/social-tariffs",
  title: "Social tariffs",
  updated: "2 December 2026",
  checked: "12 December 2026",
};

const E: Nation[] = ["England"], S: Nation[] = ["Scotland"], W: Nation[] = ["Wales"], ALL: Nation[] = ["England", "Scotland", "Wales", "Northern Ireland"];
const t = (provider: string, plan: string, price: number, speed: string, mbps: number | null, where: string, nations: Nation[], everywhere = false, mobile = false, note?: string): Tariff =>
  ({ provider, plan, price, speed, mbps, where, nations, everywhere, mobile, note });

export const TARIFFS: Tariff[] = [
  t("4th Utility", "Social Tariff", 13.99, "30 Mbit/s", 30, "England", E),
  t("BT", "Home Essentials No Income", 16.5, "36 Mbit/s", 36, "UK", ALL, true, false, "Only for Universal Credit recipients with zero income."),
  t("BT", "Home Essentials Unlimited 36 Mbit/s", 22, "36 Mbit/s", 36, "UK", ALL, true),
  t("BT", "Home Essentials Unlimited 67 Mbit/s", 25, "67 Mbit/s", 67, "UK", ALL, true),
  t("Community Fibre", "Essential", 12.5, "35 Mbit/s", 35, "England (London)", E),
  t("Connect Fibre", "Essentials", 20, "150 Mbit/s", 150, "England (Cambridgeshire, Essex, Nottinghamshire, Yorkshire and Derbyshire)", E),
  t("Country Connect", "Social Tariff", 20, "50 Mbit/s", 50, "Wales (Newport)", W),
  t("County Broadband", "Essential Broadband Tariff", 15, "15 Mbit/s", 15, "England (East of England)", E),
  t("EE", "Basics", 12, "Up to 25 Mbit/s", 25, "UK", ALL, true),
  t("FibreNest", "Social Tariff", 14.5, "36 Mbit/s", 36, "England, Wales and Scotland", ["England", "Wales", "Scotland"]),
  t("Fibrus", "Full Fibre Essential", 14.99, "50 Mbit/s", 50, "Northern Ireland and Cumbria", ["Northern Ireland", "England"]),
  t("G.Network", "Essential Fibre Broadband", 15, "50 Mbit/s", 50, "England (London)", E),
  t("Gigabit IQ", "Connect", 22.99, "100 Mbit/s", 100, "England", E),
  t("Hey!Broadband", "Everyday Fibre", 19, "100 Mbit/s", 100, "England (South East England)", E),
  t("Highland Broadband", "Social Tariff", 23.99, "100 Mbit/s", 100, "Scotland", S),
  t("Hyperoptic", "Fair Fibre Fast", 12, "50 Mbit/s", 50, "England, Scotland, Wales", ["England", "Scotland", "Wales"]),
  t("Hyperoptic", "Fair Fibre Superfast", 13, "150 Mbit/s", 150, "England, Scotland, Wales", ["England", "Scotland", "Wales"]),
  t("Hyperoptic", "Fair Fibre Ultrafast", 17, "500 Mbit/s", 500, "England, Scotland, Wales", ["England", "Scotland", "Wales"]),
  t("Hyperoptic", "Fair Fibre Hyperfast", 20, "1 Gbit/s", 1000, "England, Scotland, Wales", ["England", "Scotland", "Wales"]),
  t("KCOM", "Full Fibre Flex", 14.99, "30 Mbit/s", 30, "England (Hull)", E),
  t("KCOM", "Full Fibre Flex +", 19.99, "50 Mbit/s", 50, "England (Hull)", E),
  t("Lightning Fibre", "Social Tariff", 15, "50 Mbit/s", 50, "England (East Sussex and Kent)", E),
  t("NOW Broadband", "Basics", 20, "36 Mbit/s", 36, "UK", ALL, true),
  t("O2", "Essential Plan", 10, "5G where available", null, "UK", ALL, true, true),
  t("Quickline", "Social Tariff", 16.5, "100 Mbit/s", 100, "England (Yorkshire and Lincolnshire)", E),
  t("Sky", "Full Fibre 75", 24, "75 Mbit/s", 75, "UK", ALL, true),
  t("Sky", "Superfast 35", 20, "35 Mbit/s", 35, "UK", ALL, true),
  t("SMARTY", "Social Tariff", 12, "5G where available", null, "UK", ALL, true, true),
  t("toob", "Essentials", 15, "50 Mbit/s", 50, "Hampshire, Southampton and Surrey", E),
  t("Truespeed", "Basic", 20, "30 Mbit/s", 30, "England (South West)", E),
  t("Virgin Media", "Essential Broadband", 12.5, "54 Mbit/s", 54, "UK", ALL, true),
  t("Virgin Media", "Essential Broadband Plus", 20, "132 Mbit/s", 132, "UK", ALL, true),
  t("Vodafone", "Fibre 2 Essentials", 20, "80 Mbit/s", 80, "UK", ALL, true),
  t("VOXI", "For Now", 10, "5G where available", null, "UK", ALL, true, true),
  t("Wildanet", "Helping Hand Social Tariff", 20, "50 Mbit/s", 50, "England (Cornwall and Devon)", E),
  t("WightFibre", "Essential Broadband", 19.95, "100 Mbit/s", 100, "England (Isle of Wight)", E),
  t("YouFibre", "Social Tariff", 16.99, "50 Mbit/s", 50, "UK (various locations)", ALL),
];

export const gbp2 = (n: number) => "£" + (Number.isInteger(n) ? String(n) : n.toFixed(2));
