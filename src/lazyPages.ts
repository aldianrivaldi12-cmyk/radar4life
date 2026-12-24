import { lazy, type ComponentType } from "react";

// Pages people do not see first load in their own files, so the first visit downloads less.
// The map library alone is over 1 MB: it is fetched when someone heads for the Map, never in the background on other pages.
const game = () => import("./Game"), info = () => import("./Info"), post = () => import("./BusinessPost"), feed = () => import("./Feed"), kids = () => import("./Kids"), saver = () => import("./Saver"), tariffs = () => import("./Tariffs"), january = () => import("./January"), freeDay = () => import("./FreeDay"), learn = () => import("./Learn"), money = () => import("./Money"), fuel = () => import("./Fuel"), explore = () => import("./Explore"), ideas = () => import("./Ideas"), map = () => import("./MapPage");

const page = <P,>(load: () => Promise<P>, pick: (m: P) => unknown) => lazy(async () => ({ default: pick(await load()) as ComponentType<any> })); // eslint-disable-line @typescript-eslint/no-explicit-any

export const GamePage = page(game, m => m.GamePage), FeedPage = page(feed, m => m.FeedPage), ThreadPage = page(feed, m => m.ThreadPage), KidsPage = page(kids, m => m.KidsPage), SaverPage = page(saver, m => m.SaverPage), TariffsPage = page(tariffs, m => m.TariffsPage), JanuaryPage = page(january, m => m.JanuaryPage), FreeDayPage = page(freeDay, m => m.FreeDayPage), LearnPage = page(learn, m => m.LearnPage), MoneyPage = page(money, m => m.MoneyPage), FuelPage = page(fuel, m => m.FuelPage), ExplorePage = page(explore, m => m.ExplorePage), IdeasPage = page(ideas, m => m.IdeasPage), MapPage = page(map, m => m.MapPage);
export const BusinessPostPage = page(post, m => m.BusinessPostPage), ModerationQueuePage = page(post, m => m.ModerationQueuePage);
export const AboutPage = page(info, m => m.AboutPage), ContactPage = page(info, m => m.ContactPage), HowPaidPage = page(info, m => m.HowPaidPage), InsightsPage = page(info, m => m.InsightsPage), NewsletterPage = page(info, m => m.NewsletterPage), PrivacyPage = page(info, m => m.PrivacyPage), RightsPage = page(info, m => m.RightsPage), SubmitPage = page(info, m => m.SubmitPage), TermsPage = page(info, m => m.TermsPage), VenuesPage = page(info, m => m.VenuesPage);

const sales = () => import("./SaleRadar");
export const SalesPage = page(sales, m => m.SalesPage);
const season = () => import("./SeasonPage");
export const SeasonPage = page(season, m => m.SeasonPage);

const how = () => import("./HowPage");
const zero = () => import("./ZeroSaturday");
export const ZeroSaturdayPage = page(zero, m => m.ZeroSaturdayPage);
export const HowPage = page(how, m => m.HowPage);

const LOADERS: Record<string, () => Promise<unknown>> = {
  "/map": map, "/sales": sales, "/zero-saturday": () => import("./ZeroSaturday"), "/how-it-works": how, "/season": () => import("./SeasonPage"), "/game": game, "/feed": feed, "/kids": kids, "/savings": saver, "/social-tariffs": tariffs, "/january": january, "/free-day": freeDay, "/learn": learn, "/money": money, "/fuel": fuel, "/explore": explore, "/ideas": ideas, "/post": post,
  "/about": info, "/contact": info, "/how-we-are-paid": info, "/newsletter": info, "/privacy": info, "/free-help": info, "/submit": info, "/terms": info, "/venues": info,
};
// Start fetching a page the moment someone points at or touches its link.
export function warm(to: string) { LOADERS[to.split("?")[0]]?.().catch(() => { /* the page loads it again when opened */ }); }
export function prefetchFeed(lat: number, lng: number) { feed().then(m => m.prefetchFeed(lat, lng)).catch(() => { /* same */ }); }
