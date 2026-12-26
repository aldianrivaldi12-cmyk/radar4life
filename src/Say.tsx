import { type ReactNode, createElement as h } from "react";
import "./say.css";

/** A title inside a page: calm and straight, the reading typeface of the site in the one colour of its part (owner, 25 December 2026, 23:59: "the titles more professional", and different from the header).
 *  An element of our own (s-title): the old styles speak to every span, i and b inside a heading, and would paint over it. The raised letters belong to the headers: src/Word.tsx, src/Leap.tsx. */
export function Say({ children }: { children: ReactNode }) { return h("s-title", { class: "say" }, children); }
