import "./promo.css";

/** One picture for every kind, like the opening of a campaign: its own idea, its own ground, never used twice.
 *  Made with AI in our Google Flow (25 December 2026); the footer says so. No product you can buy, no brand, no real person. */
const LOOK: Record<string, { ground: string; dark: boolean }> = {
  all: { ground: "#ede6d9", dark: false }, fashion: { ground: "#1d3b31", dark: true }, home: { ground: "#9e583b", dark: true }, beauty: { ground: "#d3a5a3", dark: false }, tech: { ground: "#122537", dark: true },
  gifts: { ground: "#511e29", dark: true }, more: { ground: "#dca945", dark: false }, food: { ground: "#d47e3e", dark: false }, tickets: { ground: "#071f2a", dark: true }, sessions: { ground: "#34284e", dark: true },
  places: { ground: "#bfccbb", dark: false }, money: { ground: "#aac8d3", dark: false }, students: { ground: "#c33f38", dark: true }, shops: { ground: "#ede6d9", dark: false },
};
export function PromoHead({ id, title, n }: { id: string; title: string; n?: number }) {
  const l = LOOK[id] ?? LOOK.all, pic = `/promo/${id === "shops" || !LOOK[id] ? "all" : id}.webp`;
  return (
    <header className={"prHead" + (l.dark ? " dk" : "")} style={{ "--pg": l.ground } as React.CSSProperties}>
      <img key={pic} src={pic} alt="" width={1200} height={675} decoding="async" fetchPriority="high" />
      <div><h1>{title}</h1>{n != null && <p><b>{n}</b> live</p>}</div>
    </header>
  );
}
