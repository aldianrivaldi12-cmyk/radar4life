import { navigate } from "./lib";
import { bg } from "./pics";
import { TILE_PHOTO } from "./tilePhotos";

export type Tile = { to?: string; href?: string; onClick?: () => void; photo: string; name: string; line?: string };

// Picture tiles: the photo does the talking, a few words sit on top.
export function Tiles({ tiles, wide }: { tiles: Tile[]; wide?: boolean }) {
  return (
    <div className={"tiles" + (wide ? " lead" : "")}>
      {tiles.map(t => {
        const inner = <><i className="tileImg" aria-hidden="true" style={{ backgroundImage: bg(TILE_PHOTO[t.name] ?? t.photo, 640) }} /><span><b>{t.name}</b>{t.line && <small>{t.line}</small>}</span></>;
        return t.href
          ? <a key={t.name} className="tile" href={t.href} target={t.href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer">{inner}</a>
          : <button key={t.name} type="button" className="tile" onClick={() => (t.onClick ? t.onClick() : navigate(t.to!))}>{inner}</button>;
      })}
    </div>
  );
}
