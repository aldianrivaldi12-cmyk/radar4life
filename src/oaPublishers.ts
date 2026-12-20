// UK leisure operators and councils that publish their sessions as open data (OpenActive, CC BY 4.0) on the Legend platform.
// Each licence says: credit the publisher with a link to its dataset page. Checked 20 Dec 2026 on the dataset pages (SessionSeries feed at /api/sessions).
export const OA_LEGEND: { sub: string; name: string }[] = [
  { sub: "halo", name: "Halo" }, { sub: "gll", name: "GLL" }, { sub: "derbyactive", name: "Derby Active" },
  { sub: "angusalive", name: "ANGUSalive" }, { sub: "activenottingham", name: "Active Nottingham" },
  { sub: "blackburnwithdarwen", name: "Blackburn with Darwen" }, { sub: "lifeleisure", name: "Life Leisure" },
  { sub: "serco", name: "Serco Leisure" }, { sub: "tameside", name: "Tameside" }, { sub: "lancaster", name: "Lancaster" },
  { sub: "lincsinspire", name: "Lincs Inspire" }, { sub: "sllandinspireall", name: "SLL and Inspire All" },
  { sub: "hcandl", name: "HC and L" }, { sub: "tendringcouncil", name: "Tendring" }, { sub: "aliveleisure", name: "Alive Leisure" },
  { sub: "salfordcommunityleisure", name: "Salford Community Leisure" }, { sub: "leisurefocus", name: "Leisure Focus" },
  { sub: "bridportleisure", name: "Bridport Leisure" }, { sub: "horizonlc", name: "Horizon Leisure Centres" },
  { sub: "barrowcouncil", name: "Barrow" }, { sub: "boltonarena", name: "Bolton Arena" }, { sub: "activeluton", name: "Active Luton" },
  { sub: "strouddistrictcouncil", name: "Stroud" }, { sub: "celticleisure", name: "Celtic Leisure" }, { sub: "teignbridge", name: "Teignbridge" },
];
export const legendFeedUrl = (sub: string) => `https://${sub}-openactive.legendonlineservices.co.uk/api/sessions`;
export const legendPage = (sub: string) => `https://${sub}-openactive.legendonlineservices.co.uk/openactive/`;
