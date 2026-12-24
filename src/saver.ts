/* "Hemat Saya": answers stay on this device. Every figure below was read on the official page on 10 Dec 2026.
   Where the official page gives no fixed amount we show no amount and never add it to the total. */
export type Nation = "eng" | "sco" | "wal" | "ni";
export type Kid = "preg" | "u4" | "s4_7" | "s8_11" | "t12_16";
export type Ben = "uc" | "pc" | "other";
export type Extra = "work" | "disab" | "banded";
export type Ans = { nation?: Nation; home?: "alone" | "couple" | "family"; kids: Kid[]; age?: "u26" | "a26_30" | "a31_59" | "a60_65" | "a66"; ben: Ben[]; none: boolean; extra: Extra[] };
export const EMPTY: Ans = { kids: [], ben: [], none: false, extra: [] };

export type Match = { id: string; title: string; value: string; why: string; how: string; url: string; src: string; sure: boolean; count?: number; upTo?: number };
const has = <T,>(a: T[], x: T) => a.includes(x);

/** Has anybody answered anything here? An empty or broken memory counts as no. */
export const touched = (a: Ans) => !!(a.nation || a.home || a.age || a.none || a.kids?.length || a.ben?.length || a.extra?.length);
/** What the browser remembers, made safe: only real answers, never a default. */
export function remembered(text: string | null): Ans | null { try { const a: Ans = { ...EMPTY, ...(JSON.parse(text || "{}") as Partial<Ans>) }; for (const k of ["kids", "ben", "extra"] as const) if (!Array.isArray(a[k])) return null; return touched(a) ? a : null; } catch { return null; } }
export function answered(a: Ans) { return !!(a.nation && a.home && a.age); }

export function match(a: Ans): Match[] {
  const out: Match[] = [];
  const eng = a.nation === "eng", benefits = a.ben.length > 0, uc = has(a.ben, "uc"), pc = has(a.ben, "pc");
  const kidsSchool = a.kids.some(k => k === "s4_7" || k === "s8_11" || k === "t12_16");
  const kidsUnder12 = a.kids.some(k => k === "u4" || k === "s4_7" || k === "s8_11");
  const old = a.age === "a66";

  if (eng && a.extra.includes("banded")) out.push({ id: "hep", title: "£100 Household Energy Payment", value: "£100, one time", sure: true, count: 100,
    why: "Your home is in council tax band A to D in England.", how: "Paid by your council from 4 January 2027, mostly automatic. Add your bank details by 1 March 2027 if they ask. Never reply to texts or emails offering it.",
    url: "https://www.gov.uk/government/news/100-household-energy-payment-factsheet", src: "GOV.UK factsheet" });
  else if (eng) out.push({ id: "hep", title: "£100 Household Energy Payment", value: "£100, one time", sure: false,
    why: "In England it goes to homes in council tax band A to D that are the main home on 4 January 2027. Check your band on your council tax bill.", how: "Paid by your council from 4 January 2027. Second homes and empty homes do not qualify.",
    url: "https://www.gov.uk/government/news/100-household-energy-payment-factsheet", src: "GOV.UK factsheet" });

  if (old && a.nation !== "sco") out.push({ id: "wfp", title: "Winter Fuel Payment", value: "£100 to £300 this winter", sure: true, count: 100,
    why: "You are old enough (born on or before 27 June 1960) and do not live in Scotland.", how: "Most people get it automatically and a letter in October or November states the amount. If your income is over £35,000, HMRC takes it back.",
    url: "https://www.gov.uk/winter-fuel-payment", src: "GOV.UK" });
  if (old && a.nation === "sco") out.push({ id: "pawhp", title: "Pension Age Winter Heating Payment (Scotland)", value: "£105.55 to £316.70", sure: true, count: 105,
    why: "Scotland has its own winter payment instead of the UK Winter Fuel Payment.", how: "Check the Scottish Government page for who qualifies and how to claim.", url: "https://www.mygov.scot/pension-age-winter-heating-payment", src: "mygov.scot" });

  if (a.nation !== "ni" && (pc || uc || has(a.ben, "other"))) out.push({ id: "whd", title: "Warm Home Discount", value: "£150 off your electricity bill", sure: pc, count: pc ? 150 : undefined,
    why: pc ? "You get the Guarantee Credit part of Pension Credit." : "Low income households can qualify. The rules depend on your benefits and energy costs.", how: "Your supplier applies it, usually without you asking. Look for a letter. Prepayment meter users may get a top-up voucher.",
    url: "https://www.gov.uk/the-warm-home-discount-scheme", src: "GOV.UK" });

  if (a.extra.includes("work") && kidsUnder12) out.push({ id: "tfc", title: "Tax-Free Childcare", value: "Up to £2,000 per child a year", sure: true, upTo: 2000,
    why: "You work and have a child aged 11 or under. The government adds £2 for every £8 you pay in.", how: "Open an account on GOV.UK and pay your approved childcare provider from it. You must confirm every 3 months or it stops.",
    url: "https://www.gov.uk/tax-free-childcare", src: "GOV.UK" });
  if (eng && a.kids.includes("u4")) out.push({ id: "fch", title: "Free childcare hours", value: "15 free hours for 3 and 4 year olds", sure: true,
    why: "You have a child under 4 in England. 2 year olds may qualify if you get certain benefits.", how: "Ask a nursery or childminder, or your council. Check the official page for your child's age.",
    url: "https://www.gov.uk/free-childcare-if-working", src: "GOV.UK" });

  if ((a.kids.includes("preg") || a.kids.includes("u4")) && a.nation !== "sco") out.push({ id: "hs", title: "Healthy Start", value: "A card for milk, fruit, veg and pulses", sure: benefits,
    why: benefits ? "Pregnant or with a child under 4, and you get a qualifying benefit." : "Pregnant (over 10 weeks) or with a child under 4. You need certain benefits, or be under 18 and pregnant.", how: "Apply on the NHS Healthy Start website. The amount is added to the card every 4 weeks. Check healthystart.nhs.uk for current rates.",
    url: "https://www.healthystart.nhs.uk/", src: "NHS / GOV.UK" });
  if ((a.kids.includes("preg") || a.kids.includes("u4")) && a.nation === "sco") out.push({ id: "bsf", title: "Best Start Foods (Scotland)", value: "£22.40 every 4 weeks in pregnancy, £44.80 for a baby under 1, £22.40 for ages 1 to 3", sure: benefits,
    why: "Scotland uses Best Start Foods instead of Healthy Start. It is paid on a prepaid card.", how: "Apply on the Scottish Government site.", url: "https://www.mygov.scot/best-start-grant-best-start-foods", src: "mygov.scot" });

  if (eng && a.kids.includes("s4_7")) out.push({ id: "uifsm", title: "Universal infant free school meals", value: "Free lunch in Reception, Year 1 and Year 2", sure: true,
    why: "Every child in those years at a government-funded school gets it, whatever the income.", how: "The school offers it automatically. If you also get a benefit, tell your council so the school gets extra funding.",
    url: "https://www.gov.uk/apply-free-school-meals", src: "GOV.UK" });
  if (eng && kidsSchool && (uc || pc || has(a.ben, "other"))) out.push({ id: "fsm", title: "Free school meals", value: "Free lunches at school", sure: true,
    why: uc ? "From the 2026 to 2027 school year, children qualify if you get Universal Credit, whatever your household income." : "You get a qualifying benefit.", how: "Apply on your council's website. Children who qualify may also get the Holiday Activity and Food programme.",
    url: "https://www.gov.uk/apply-free-school-meals", src: "GOV.UK" });

  if (old && !pc) out.push({ id: "pc", title: "Pension Credit", value: "Extra weekly money, and it opens other help", sure: false,
    why: "Many pensioners on a low income never claim it. It can unlock a free TV licence at 75 and over, Warm Home Discount, Housing Benefit, and NHS help with dental, glasses and hospital travel.", how: "Check on GOV.UK. Savings and owning your home do not rule you out.",
    url: "https://www.gov.uk/pension-credit", src: "GOV.UK" });
  if (old && eng) out.push({ id: "bus", title: "Free bus pass for older people", value: "Free off-peak bus travel", sure: true,
    why: "You are at or near State Pension age in England.", how: "Apply through your local council.", url: "https://www.gov.uk/apply-for-elderly-person-bus-pass", src: "GOV.UK" });

  if (benefits) out.push({ id: "ctr", title: "Council Tax Reduction", value: "Up to 100% off your bill", sure: true,
    why: "You get a benefit. Each council runs its own scheme, so the exact rules depend on where you live.", how: "Apply on your local council's website.", url: "https://www.gov.uk/apply-council-tax-reduction", src: "GOV.UK" });
  if (benefits) out.push({ id: "bb", title: "Social tariff for broadband or mobile", value: "From about £12 a month", sure: true,
    why: "Providers offer cheaper plans to people on Universal Credit, Pension Credit and some other benefits. Only a small share of those who qualify have signed up.", how: "Ofcom keeps the list of providers and prices. Ask the provider for the social tariff by name, it is often not advertised.",
    url: "https://www.ofcom.org.uk/phones-and-broadband/saving-money/social-tariffs", src: "Ofcom" });
  if (benefits) out.push({ id: "nhs", title: "Help with NHS costs", value: "Free prescriptions, dental, eye tests for some", sure: false,
    why: "Some benefits give free prescriptions, dental treatment and eye tests. The NHS Low Income Scheme covers people just above the line.", how: "Check each service on the NHS pages.",
    url: "https://www.nhsbsa.nhs.uk/nhs-low-income-scheme", src: "NHS" });

  if (eng) out.push({ id: "fcfj", title: "Free courses for jobs", value: "Free course fees, 400+ qualifications", sure: false,
    why: "Adults aged 19 or over without a level 3 qualification (A level standard) can take a funded level 3 course. Income and benefit rules apply, and Universal Credit claimants have their own rules.", how: "Check the official page, then search for a course and a college near you. Scotland, Wales and Northern Ireland run their own schemes.",
    url: "https://www.gov.uk/guidance/free-courses-for-jobs", src: "GOV.UK" });
  if (eng) out.push({ id: "enma", title: "Free English, maths and digital skills", value: "Free up to level 2 (English, maths) and level 1 (digital)", sure: true,
    why: "Adults aged 19 or over without a GCSE grade 4 (or equivalent) in English or maths have a legal right to fully funded study. ESOL is free too if English is not your first language.", how: "Search for courses on the National Careers Service site, or ask a local college or adult learning service.",
    url: "https://nationalcareers.service.gov.uk/find-a-course", src: "National Careers Service / DfE" });
  if (benefits) out.push({ id: "leis", title: "Council leisure card", value: "Around 40% off swimming and gym, where offered", sure: false,
    why: "A few councils give people on certain benefits a discount card for leisure centres. Brighton and Hove does, at about 40% off. Check yours.", how: "Search your council's website for 'leisure card', or ask at your local leisure centre. Bring proof of your benefit and ID.",
    url: "https://www.gov.uk/find-local-council", src: "GOV.UK (find your council) / Brighton & Hove City Council" });

  // Railcards: the saving is a third off, so it pays back after three times its price in fares.
  const rails: Match[] = [];
  const rc = (id: string, t: string, who: string, price: number, extra = "1/3 off most train tickets") => rails.push({ id, title: t, value: `${extra}. Costs £${price} a year, so it pays back after about £${price * 3} of fares`, sure: true, why: who, how: "Buy online or in the Railcard app. Check the rules for times and routes.", url: "https://www.railcard.co.uk/", src: "railcard.co.uk" });
  if (a.age === "u26") rc("rc1625", "16-25 Railcard", "You are aged 16 to 25 (mature students can have it too).", 35);
  if (a.age === "a26_30") rc("rc2630", "26-30 Railcard", "You are aged 26 to 30. Digital only.", 35);
  if (a.age === "a60_65" || a.age === "a66") rc("rcsen", "Senior Railcard", "You are 60 or over.", 35);
  if (a.home === "couple") rc("rc2t", "Two Together Railcard", "Two people who travel together. Valid after 09:30 on weekdays, any time at weekends.", 35);
  if (a.home === "family" && a.kids.length) rc("rcff", "Family & Friends Railcard", "Adults get a third off and children aged 5 to 15 get 60% off, for up to 4 adults and 4 children.", 35, "1/3 off adults, 60% off children");
  if (a.extra.includes("disab")) rc("rcdis", "Disabled Persons Railcard", "A third off for you and one adult companion.", 20);
  out.push(...rails);

  out.push({ id: "check", title: "Full benefits check", value: "Free, about 10 minutes", sure: false,
    why: "A calculator shows what you could claim. Many people miss money they are owed.", how: "Use an official or charity calculator. Never pay anyone to check or claim for you.", url: "https://www.gov.uk/benefits-calculators", src: "GOV.UK" });
  return out;
}

export function totals(m: Match[]) {
  const sure = m.reduce((n, x) => n + (x.sure ? x.count ?? 0 : 0), 0);
  const upTo = m.reduce((n, x) => n + (x.sure ? x.upTo ?? 0 : 0), 0);
  return { sure, upTo };
}

/* £1 days out: each line was read on the attraction's own page on 10 Dec 2026. Proof of the benefit is needed on arrival. */
export type DayOut = { id: string; title: string; where: string; ben: Ben[]; note: string; url: string; src: string };
export const DAYS_OUT: DayOut[] = [
  { id: "hrp", title: "Tower of London, Hampton Court, Kensington Palace", where: "London", ben: ["uc", "pc", "other"], note: "£1 tickets for Universal Credit, Working Tax Credit, Pension Credit, ESA, Income Support and Jobseeker's Allowance. Up to four tickets per household, booked online. Under 5s do not need a ticket. Hillsborough Castle and Banqueting House take part too.", url: "https://www.hrp.org.uk/one-pound-tickets/frequently-asked-questions/", src: "Historic Royal Palaces" },
  { id: "rct", title: "Windsor Castle, Buckingham Palace, Holyroodhouse, Royal Mews, King's Galleries", where: "Windsor, London, Edinburgh", ben: ["uc", "pc", "other"], note: "£1 tickets for the same benefits. Show your Universal Credit statement (app or paper) or your DWP letter for Pension Credit.", url: "https://www.rct.uk/one-pound-tickets", src: "Royal Collection Trust" },
  { id: "kew", title: "Kew Gardens and Wakehurst", where: "London and West Sussex", ben: ["uc", "pc"], note: "£1 for Universal Credit or Pension Credit. Book online or pay £1 at the gate.", url: "https://www.kew.org/kew-gardens/visit-kew-gardens/ways-to-save", src: "Royal Botanic Gardens, Kew" },
  { id: "rhs", title: "RHS Gardens: Wisley, Hyde Hall, Rosemoor, Harlow Carr, Bridgewater", where: "Surrey, Essex, Devon, Yorkshire, Salford", ben: ["uc", "pc", "other"], note: "£1 for you and up to five people with you (6 in total) on Universal Credit, Pension Credit or ESA. Book ahead and show proof on arrival. Standard garden entry only, not separately ticketed events.", url: "https://www.rhs.org.uk/gardens/wisley/plan-your-visit", src: "RHS" },
];
export const daysOut = (a: Ans): DayOut[] => (a.ben.length === 0 ? [] : DAYS_OUT.filter(d => d.ben.some(b => a.ben.includes(b))));
