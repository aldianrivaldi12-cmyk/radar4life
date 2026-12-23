import { ChevronRight, X } from "lucide-react";
import { Go } from "./Go";
import { Anim, type AnimName, useTurns } from "./Anim";
import { navigate } from "./lib";
import "./guide.css";

/*
  The guide at the top of Home (owner, 23 Dec 2026: professional animations, hardly any words, tidy).
  One line says what this is, three moving pictures say how it works. Everything longer lives on /how-it-works.
*/
const STEPS: [AnimName, string][] = [["house", "Say where"], ["look", "We look"], ["gift", "You save"]];
export function Story() {
  const { row, on, done, play } = useTurns(STEPS.length);
  return <ul className="gdStory" ref={row}>{STEPS.map(([a, t], k) => <li key={a} className={k === on ? "on" : ""} onPointerEnter={() => play(k)}><Anim name={a} play={k === on} onDone={done} /><b>{t}</b></li>)}</ul>;
}
const FINDS: [string, AnimName, string][] = [["/radar", "wheel", "Days out"], ["/online", "trolley", "Shops"], ["/kids", "balloon", "Kids"], ["/fuel", "fuel", "Petrol"]];
/** What you can find here: four doors. */
export function Finds() {
  const { row, on, done, play } = useTurns(FINDS.length);
  return <ul className="gdFinds" ref={row}>{FINDS.map(([to, a, t], k) => <li key={to} onPointerEnter={() => play(k)}><Go to={to} go={navigate}><Anim name={a} play={k === on} onDone={done} /><b>{t}</b></Go></li>)}</ul>;
}

export function Guide({ onClose }: { onClose: () => void }) {
  return (
    <section className="gd" aria-labelledby="gdT">
      <div className="gdTop"><h2 id="gdT">We find what’s free or cheap near you.</h2>
        <button type="button" className="gdX" aria-label="Hide the guide" onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
      <Story />
      <Go to="/how-it-works" go={navigate} className="gdMore">How it works<ChevronRight size={18} aria-hidden="true" /></Go>
    </section>
  );
}
