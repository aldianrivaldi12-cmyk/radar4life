import type { Head } from "./heads";
import "./headpic.css";

/** One picture of the guide: a cut-out that stands by itself, or a photo in a shape with a white edge. */
export function HeadPic({ head: h, lazy }: { head: Head; lazy?: boolean }) {
  const img = <img src={h.src} alt="" decoding="async" loading={lazy ? "lazy" : undefined} style={h.at ? { objectPosition: h.at } : undefined} />;
  return <span className={`hd ${h.shape ? `hdIn hd-${h.shape}` : `hdCut${h.lie ? ` hd-${h.lie}` : ""}`} hdI-${h.id}`} aria-hidden="true">{h.shape ? <i>{img}</i> : img}</span>;
}
