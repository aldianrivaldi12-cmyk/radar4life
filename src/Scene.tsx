import type { ReactNode } from "react";
import "./scene.css";

/** The opening of a page (25 December 2026, owner: "do not make them the same, each one its own, premium and unique").
 *  Every id has its own picture AND its own way of standing on the page: see src/scene.css. Made with AI in our Google Flow; the footer says so. */
type Id = "explore" | "january" | "learn" | "venues" | "about" | "contact" | "newsletter" | "saved" | "best" | "savings" | "money" | "tariffs" | "alerts" | "ideas" | "help" | "post" | "submit";
const SIZE: Partial<Record<Id, [number, number]>> = { newsletter: [690, 505], tariffs: [604, 640], alerts: [570, 664], ideas: [320, 675], help: [545, 685], post: [745, 525], money: [841, 841], submit: [841, 841] };
export function Scene({ id, title, titleId, children }: { id: Id; title: ReactNode; titleId?: string; children?: ReactNode }) {
  const [w, h] = SIZE[id] ?? [1100, 1100], img = (n: string, c?: string) => <img className={c} src={`/scene/${n}.webp`} alt="" width={w} height={h} decoding="async" fetchPriority="high" />;
  return (
    <header className={`scn scn-${id}`}>
      <span className="scnPic" aria-hidden="true">{id === "money" || id === "submit" ? <>{img(id, "day")}{img(`${id}-night`, "night")}</> : img(id)}</span>
      <div className="scnTxt"><h1 id={titleId}>{title}</h1>{children}</div>
    </header>
  );
}
