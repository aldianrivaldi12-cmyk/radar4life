import "./say.css";

/** The raised word that opens a page (Blender, scripts/words3d/soft.py): one word a page, straight equal letters with a soft edge, in one fresh clear tone with a thin shine on the edges. Never a dark colour: the depth cannot be seen on it (owner, 26 December 2026).
 *  The page's real title stands under it as text, so the picture needs no words of its own. */
export const WORDS = { about: 369, alerts: 425, best: 545, contact: 394, explore: 227, feed: 351, freeday: 341, fuel: 325, help: 299, ideas: 282, january: 465, kids: 425, learn: 345, money: 446, near: 389, newsletter: 259, sales: 353, saved: 334, savings: 285, season: 365, submit: 348, tariffs: 209, venues: 266 } as const;
export type WordId = keyof typeof WORDS;
export const Word = ({ id }: { id: WordId }) => <img className={`pgWord wd-${id}`} src={`/words/p-${id}.webp`} alt="" width={1080} height={WORDS[id]} decoding="async" fetchPriority="high" />;
