import { ArrowRight } from "lucide-react";
import { Go } from "./Go";
import { navigate } from "./lib";
import type { Parsed } from "./smart";

/** Under a question: a slip that was put right (always said, never silent), and the page of ours that answers it better than a list. */
export function Asked({ p, more }: { p: Parsed; more?: ({ to: string; text: string } | false)[] }) {
  const doors = [...p.doors, ...(more ?? []).filter(m => m !== false)];
  if (!p.fixed.length && !doors.length) return null;
  return (
    <div className="asked" aria-live="polite">
      {p.fixed.length > 0 && <p>{p.fixed.map(([a, b]) => `Read “${a}” as ${b}`).join(", ")}.</p>}
      {doors.map(d => <Go key={d.to + d.text} to={d.to} go={navigate}>{d.text}<ArrowRight size={17} aria-hidden="true" /></Go>)}
    </div>
  );
}
