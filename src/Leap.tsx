import { ArrowRight, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Go } from "./Go";
import { navigate } from "./lib";
import "./leap.css";

/** The header of Home, style A (chosen by the owner, 25 December 2026, 22:40): "go", and somebody leaps through the "o", which is our radar ring.
 *  The letters are real 3D (Blender, scripts/words3d): the ring stands once behind her and once, its lower half, in front of her. The guide itself lives on /how-it-works. */
export function Leap({ onClose }: { onClose: () => void }) {
  const root = useRef<HTMLElement>(null), [seen, setSeen] = useState(true);
  useEffect(() => { const e = root.current; if (!e || !("IntersectionObserver" in window)) return; const o = new IntersectionObserver(x => setSeen(x[0].isIntersecting), { threshold: 0.1 }); o.observe(e); return () => o.disconnect(); }, []);
  return (
    <section className={"lpHead" + (seen ? "" : " lpRest")} ref={root} aria-label="Welcome">
      <span className="lpSky" aria-hidden="true" />
      <div className="lpStage" aria-hidden="true">
        <img className="lpG" src="/leap/g.webp" alt="" width={1180} height={1000} decoding="async" fetchPriority="high" />
        <span className="lpO"><i /><i /><img src="/leap/ring.webp" alt="" width={1000} height={1000} decoding="async" fetchPriority="high" /></span>
        <span className="lpShe"><img src="/leap/she.webp" alt="" width={792} height={816} decoding="async" fetchPriority="high" /></span>
        <span className="lpO lpFront"><img src="/leap/ring-front.webp" alt="" width={1000} height={1000} decoding="async" /></span>
      </div>
      <div className="lpTxt">
        <h2><span className="srOnly">Go </span>somewhere free.</h2>
        <p>Days out, deals and help near you.</p>
        <div><Go to="/radar" go={navigate} className="lpGo">Find it near me<ArrowRight size={18} aria-hidden="true" /></Go><Go to="/how-it-works" go={navigate} className="lpHow">How it works</Go></div>
      </div>
      <button type="button" className="lpX" aria-label="Hide this" onClick={onClose}><X size={18} aria-hidden="true" /></button>
    </section>
  );
}
