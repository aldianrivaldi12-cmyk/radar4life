import { type CSSProperties, useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { Go } from "./Go";
import { shopOf } from "./hunt";
import { type Item, navigate } from "./lib";
import { MARKS } from "./marks";
import { forSome } from "./priceTag";
import { gain } from "./Scene";
import { ShopMark } from "./ShopRow";
import { ADULT, QUIET, face, pull, stale, what } from "./steals";
import { cat6Of } from "./categories";
import { threadPath } from "./talk";
import "./promo.css";

/** The opening of a kind of offer (25 December 2026, owner: "no frame, show what is great about it and perhaps the brands, a picture that tells a story, more promotion, no animals").
 *  One campaign on one ivory studio ground: a person acts the gain out, the picture dissolves into the page. Below the headline the best offer that runs right now, and the real marks of the shops with offers on.
 *  The large word is a raised 3D word (Blender, scripts/words3d/soft.py), straight letters in one clear middle tone.
 *  Pictures made with AI in our Google Flow; the footer says so. No product you can buy, no brand and no real person in them. */
type Look = { ground: string; /** the headline in three beats: small, the word that carries it very large, small */ says: [string, string, string]; /** height of the 3D word for a width of 1080 */ h: number; /** width of the picture on a phone, % */ z?: number; /** sideways, % of the width */ x?: number; /** how far the picture is pulled up under the words, px */ up?: number };
const LOOK: Record<string, Look> = {
  all: { ground: "#e7e1d4", says: ["The", "high street", "comes to you"], h: 248, z: 116, up: 18 }, fashion: { ground: "#cec9b6", says: ["", "Unbox", "your new look"], h: 303, z: 122, x: -3, up: 2 }, home: { ground: "#e9e6da", says: ["", "A new room", "straight from the box"], h: 199, z: 112, up: 20 },
  beauty: { ground: "#ccbab1", says: ["Soak in the", "good stuff", ""], h: 250, z: 126, x: -8, up: 6 }, tech: { ground: "#e2dfd2", says: ["Run home with a", "better price", ""], h: 227, z: 138, x: 14, up: 14 }, gifts: { ground: "#e4dfd3", says: ["More presents", "less spent", ""], h: 257, z: 108, up: 8 },
  more: { ground: "#dfdace", says: ["Treats for them", "savings", "for you"], h: 318, z: 124, up: 24 }, food: { ground: "#dfdace", says: ["", "Dress up", "the weekly shop"], h: 286, z: 126, x: -8, up: 24 }, tickets: { ground: "#ebe8dc", says: ["Carry the whole", "family away", ""], h: 229, z: 118, up: 40 },
  sessions: { ground: "#dedbca", says: ["Take a", "big dive", "off the sofa"], h: 309, z: 114, up: 34 }, places: { ground: "#ddd7cd", says: ["See what is", "out there", ""], h: 238, z: 118, x: -2, up: 2 }, money: { ground: "#d6d1c4", says: ["Bills", "cut to fit", ""], h: 249, z: 138, x: 2, up: 16 }, students: { ground: "#dfdace", says: ["Carry more", "pay less", ""], h: 307, z: 136, x: 6, up: 16 },
  /* no picture: who opens the codes stands at a till and wants the code */ codes: { ground: "#dfe6dc", says: ["Copy a code, paste it,", "pay less", ""], h: 307 },
};
export function PromoHead({ id, title, items, now, onShop }: { id: string; title: string; items: Item[] | null; now: number; onShop: (shop: string) => void }) {
  const key = LOOK[id] ? id : "all", l = LOOK[key], hour = Math.floor(now / 3600);
  // The best offer everybody can use, with a short figure of its own; and the shops with a mark that have something on here.
  const { star, shops } = useMemo(() => {
    const on = (items ?? []).filter(i => i.endAt > now && !stale(i, now)), fit = on.filter(i => (id === "students" || !forSome(i)) && !ADULT.test(i.title) && (id === "more" || !QUIET.test(`${i.title} ${i.placeName}`)) && (key === "food" || id === "shops" || cat6Of(i) !== "food") && (key === "money" || cat6Of(i) !== "money") && what(i).length <= 70 && !!gain(face(i).tag).big);
    const m = new Map<string, number>(); for (const i of on) { const s = shopOf(i); if (MARKS[s]) m.set(s, (m.get(s) ?? 0) + 1); }
    return { star: fit.sort((a, b) => Number(!!MARKS[shopOf(b)]) * 6 - Number(!!MARKS[shopOf(a)]) * 6 + pull(b) - pull(a))[0], shops: Object.keys(MARKS).filter(s => m.has(s)) };
  }, [items, hour, id]); // eslint-disable-line react-hooks/exhaustive-deps
  const g = star ? gain(face(star).tag) : null, n = items?.length;
  return (
    <header className={`prHead pr-${key}`} style={{ "--pg": l.ground, "--z": l.z ?? 116, "--x": l.x ?? 0, "--up": l.up ?? 20 } as CSSProperties}>
      <span className="prSky" aria-hidden="true" />
      <div className="prTxt">
        <h1>{title}{n != null && n > 0 && <span> {n} live</span>}</h1>
        <p className="prSays" key={key} >{l.says[0] && <i>{l.says[0]} </i>}<b className={"prW w-" + key}><img src={`/words/${key}.webp`} alt={l.says[1]} width={1080} height={l.h} decoding="async" fetchPriority="high" /></b>{l.says[2] && <i> {l.says[2]}</i>}</p>
        {key === "codes" && <p className="prHow">The price drops only when you type the code at the checkout.</p>}
        {key !== "codes" && star && g?.big && <Go to={threadPath(`item:${star.id}`)} go={navigate} className="prStar"><span>{g.pre && <i>{g.pre} </i>}<b>{g.big}</b>{g.unit && <i> {g.unit}</i>}</span><em>{shopOf(star)}</em><ArrowRight size={18} aria-hidden="true" /><small>{what(star)}</small></Go>}
      </div>
      {key !== "codes" && <div className="prPic"><img key={key} src={`/story/${key}.webp`} alt="" width={1456} height={817} decoding="async" fetchPriority="high" /></div>}
      {key !== "codes" && shops.length >= 3 && <div className="prShops"><p>Offers on now from</p><ul>{shops.slice(0, 12).map(s => <li key={s}><button type="button" aria-label={`Show ${s}`} onClick={() => onShop(s)}><ShopMark name={s} /></button></li>)}</ul></div>}
    </header>
  );
}
