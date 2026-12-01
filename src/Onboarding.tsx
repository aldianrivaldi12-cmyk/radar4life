import { useState } from "react";
import { charSvg } from "./chars";

const KEY = "r4l_onboarded";
const STEPS = [
  { t: "free", c: "#1fc98b", h: "Free and cheap, around you", p: "The radar shows what is free or cheap near you right now. Tap a character to see the offer." },
  { t: "clearance", c: "#ff8a3d", h: "Spot it, share it", p: "Seen a yellow sticker or a free event? Add it in a minute. Good finds earn you points." },
  { t: "events", c: "#c08cff", h: "Never miss one", p: "Save offers and turn on alerts. We tell you when something new lands near you." },
];

export function Onboarding() {
  const seen = (() => { try { return localStorage.getItem(KEY) === "1"; } catch { return true; } })();
  const [open, setOpen] = useState(!seen);
  const [i, setI] = useState(0);
  if (!open) return null;
  const s = STEPS[i], last = i === STEPS.length - 1;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
  const done = () => { try { localStorage.setItem(KEY, "1"); } catch { /* storage blocked */ } setOpen(false); };
  return (
    <div className="onb" role="dialog" aria-modal="true" aria-label="Welcome to Radar4Life">
      <div className="onbCard">
        <div className="onbArt" style={{ color: s.c }} dangerouslySetInnerHTML={{ __html: charSvg(s.t, 96) }} />
        <h2>{s.h}</h2>
        <p>{s.p}</p>
        {last && ios && !standalone && <p className="onbHint">Tip: tap Share in Safari, then Add to Home Screen, to get alerts and open it like an app.</p>}
        <div className="onbDots" aria-hidden="true">{STEPS.map((_, n) => <i key={n} className={n === i ? "on" : ""} />)}</div>
        <div className="onbRow">
          <button className="ghost" onClick={done}>Skip</button>
          <button className="save" onClick={() => (last ? done() : setI(i + 1))}>{last ? "Start the radar" : "Next"}</button>
        </div>
      </div>
    </div>
  );
}
