export type City = { slug: string; name: string; lat: number; lng: number };
export const CITIES: City[] = [
  { slug: "brighton", name: "Brighton", lat: 50.8225, lng: -0.1372 },
  { slug: "london", name: "London", lat: 51.5072, lng: -0.1276 },
  { slug: "manchester", name: "Manchester", lat: 53.4808, lng: -2.2426 },
  { slug: "birmingham", name: "Birmingham", lat: 52.4862, lng: -1.8904 },
  { slug: "bristol", name: "Bristol", lat: 51.4545, lng: -2.5879 },
  { slug: "leeds", name: "Leeds", lat: 53.8008, lng: -1.5491 },
  { slug: "liverpool", name: "Liverpool", lat: 53.4084, lng: -2.9916 },
  { slug: "glasgow", name: "Glasgow", lat: 55.8642, lng: -4.2518 },
  { slug: "edinburgh", name: "Edinburgh", lat: 55.9533, lng: -3.1883 },
  { slug: "cardiff", name: "Cardiff", lat: 51.4816, lng: -3.1791 },
];
export const cityFor = (path: string) => CITIES.find(c => path.replace(/\/+$/, "") === "/" + c.slug) ?? null;
