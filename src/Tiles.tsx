import { navigate } from "./lib";
import { bg } from "./pics";

export type Tile = { to?: string; href?: string; onClick?: () => void; photo: string; name: string; line?: string };

// Picture tiles: the photo does the talking, a few words sit on top.
export function Tiles({ tiles, wide }: { tiles: Tile[]; wide?: boolean }) {
  return (
    <div className={"tiles" + (wide ? " lead" : "")}>
      {tiles.map(t => {
        const inner = <span><b>{t.name}</b>{t.line && <small>{t.line}</small>}</span>;
        const style = { backgroundImage: bg(t.photo, 640) };
        return t.href
          ? <a key={t.name} className="tile" style={style} href={t.href} target={t.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{inner}</a>
          : <button key={t.name} type="button" className="tile" style={style} onClick={() => (t.onClick ? t.onClick() : navigate(t.to!))}>{inner}</button>;
      })}
    </div>
  );
}
