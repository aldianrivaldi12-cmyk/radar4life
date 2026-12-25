import "./say.css";

/** The 3D word that opens a page (Blender, scripts/words3d/pages.py): one word a page, one colour with at most one accent, and the word does what the page is for:
 *  "sales" shrinks, "near" comes closer, "hidden" sinks into the sofa, "psst" gets quieter. The page's real title stands under it as text, so the picture needs no words of its own. */
export const WORDS = { about: 396, alerts: 377, best: 449, contact: 380, explore: 200, feed: 279, freeday: 287, fuel: 321, help: 262, ideas: 296, january: 321, kids: 246, learn: 391, money: 425, near: 350, newsletter: 362, sales: 221, saved: 310, savings: 372, season: 280, submit: 304, tariffs: 185, venues: 213 } as const;
export type WordId = keyof typeof WORDS;
export const Word = ({ id }: { id: WordId }) => <img className={`pgWord wd-${id}`} src={`/words/p-${id}.webp`} alt="" width={1080} height={WORDS[id]} decoding="async" fetchPriority="high" />;
