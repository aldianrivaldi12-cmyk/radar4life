import type { CSSProperties, ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { weekOf } from "./heads";
import { navigate } from "./lib";
import { Word } from "./Word";
import "./scene.css";

/** What an offer's own label gives for the large figure: nothing when it is too long to stand alone. */
export const gain = (t?: { pre: string; big: string; post: string } | null) => (t && t.big.length <= 6 && (t.pre + t.post).length <= 14 && !/code/i.test(t.big) ? { big: t.big, pre: t.pre || undefined, unit: t.post || undefined } : {});

/** The opening of a page is a promotion (25 December 2026, owner: "not only a picture, show what is good about it", "no card around it", "like the headers of the big apps in Indonesia, full of promotion").
 *  Three things: the gain, very large and always real; one funny picture that acts it out, without a frame; a seal with the second good reason.
 *  No live figure yet: words, never an invented number. Pictures made with AI in our Google Flow; the footer says so. Look: src/scene.css. */
type Id = "fuel" | "kids" | "freeday" | "explore" | "january" | "learn" | "venues" | "about" | "contact" | "newsletter" | "saved" | "best" | "savings" | "money" | "tariffs" | "alerts" | "ideas" | "help" | "post" | "submit" | "sales";
const SIZE: Record<Id, [number, number]> = { about: [1100, 541], alerts: [666, 765], best: [821, 760], contact: [1100, 543], explore: [1100, 508], freeday: [1100, 459], fuel: [1100, 409], help: [1100, 535], ideas: [966, 741], january: [1100, 502], kids: [1100, 476], learn: [1100, 465], money: [943, 708], newsletter: [1100, 475], post: [1100, 592], sales: [1100, 719], saved: [950, 745], savings: [1100, 598], submit: [509, 680], tariffs: [1100, 488], venues: [768, 723] };
export type Seal = { pre?: string; big: string; post?: string };
/** Pages with more than one picture: another one every Monday (Sales: she skis down the price tag, he cuts it in half). */
const MORE: Partial<Record<Id, { src: string; size: [number, number] }[]>> = { sales: [{ src: "sales2", size: [858, 900] }] };
export function Scene({ id, title, titleId, big, pre, unit, seal, go, children }: { id: Id; title: ReactNode; titleId?: string; big?: string | null; pre?: string; unit?: string; seal?: Seal | null; go?: { to: string; label: string } | null; children?: ReactNode }) {
  const set = [{ src: id as string, size: SIZE[id] }, ...(MORE[id] ?? [])], pic = set[Math.max(0, weekOf(new Date())) % set.length], [w, h] = pic.size, out = !!go && /^(https?|mailto):/.test(go.to);
  return (
    <header className={`scn scn-${id} at-${pic.src}${big ? " hasBig" : ""}`}>
      <span className="scnSky" aria-hidden="true" />
      <div className="scnTxt">
        {id !== "post" && <Word id={id} />}
        <h1 id={titleId}>{title}</h1>
        {big && <p className="scnBig" key={big}>{pre && <i>{pre}</i>}<b style={{ "--len": big.length } as CSSProperties}>{big}</b>{unit && <span>{unit}</span>}</p>}
        {children && <div className="scnLine">{children}</div>}
        {go && <a className="scnGo" href={go.to} {...(out && !go.to.startsWith("mailto:") ? { target: "_blank", rel: "noopener noreferrer" } : {})} onClick={out ? undefined : e => { e.preventDefault(); navigate(go.to); }}>{go.label}<ArrowRight size={18} aria-hidden="true" /></a>}
      </div>
      <div className="scnPic"><img src={`/top/${pic.src}.webp`} alt="" width={w} height={h} decoding="async" fetchPriority="high" /></div>
      {seal && <p className="scnSeal" key={seal.big}><span>{seal.pre && <small>{seal.pre}</small>}<b style={{ "--len": seal.big.length } as CSSProperties}>{seal.big}</b>{seal.post && <small>{seal.post}</small>}</span></p>}
    </header>
  );
}
