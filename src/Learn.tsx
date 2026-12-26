import { Say } from "./Say";
import { Scene } from "./Scene";
import { type CSSProperties } from "react";
import { ArrowUpRight } from "lucide-react";
import { stand } from "./tilt";
import "./depth.css";

/* Free courses and free books, stacked like the books they are. Links to the official services only: nothing copied, nothing paid. */
type Book = [href: string, name: string, line: string, c: string, on: string, w: number];
const COURSES: Book[] = [
  ["https://www.open.edu/openlearn/free-courses/full-catalogue", "OpenLearn", "Free short courses from the Open University", "#0b1626", "#fff", 100],
  ["https://www.gov.uk/guidance/free-courses-for-jobs", "Free Courses for Jobs", "England, Level 3, eligible adults", "#ffffff", "#0b1626", 91],
  ["https://nationalcareers.service.gov.uk/find-a-course", "Find a course", "National Careers Service", "#006c4d", "#fff", 96],
];
const BOOKS: Book[] = [
  ["https://www.borrowbox.com/", "BorrowBox", "eBooks and audiobooks with your library card", "#006c4d", "#fff", 95],
  ["https://libbyapp.com/", "Libby", "Also needs a library card", "#0b1626", "#fff", 100],
  ["https://librivox.org/", "LibriVox", "Public domain audiobooks, no card needed", "#ffffff", "#0b1626", 89],
];
const Pile = ({ list, id, name }: { list: Book[]; id: string; name: string }) => <section className="bk" aria-labelledby={id}><h2 id={id}><Say>{name}</Say></h2><ul ref={stand}>{list.map(([href, t, line, c, on, w]) => <li key={t} style={{ "--c": c, "--on": on, "--w": `${w}%` } as CSSProperties}><a href={href} target="_blank" rel="noopener noreferrer"><b>{t}</b><small>{line}</small><ArrowUpRight size={20} aria-hidden="true" /><i className="bkTop" aria-hidden="true" /><i className="bkSide" aria-hidden="true" /></a></li>)}</ul></section>;
export function LearnPage() {
  return (
    <div className="bkPage">
      <Scene id="learn" title="Free courses, free books" big="£0" unit="to learn" seal={{ big: String(COURSES.length + BOOKS.length), post: "places" }}><p>Official places. A library card is all you need for some.</p></Scene>
      <Pile id="courses" name="Learn something" list={COURSES} />
      <Pile id="books" name="Borrow or listen" list={BOOKS} />
      <section className="bkCard" aria-labelledby="bkCard"><header><h2 id="bkCard"><Say>No library card yet?</Say></h2><span>£0</span></header><ol><li>Find your library</li><li>Join online or at the desk</li><li>Borrow, listen, read</li></ol><a href="https://www.gov.uk/join-library" target="_blank" rel="noopener noreferrer">Join on GOV.UK</a><p>England and Wales. In Scotland and Northern Ireland, ask your local council.</p></section>
      <p className="rmFoot">Each service sets its own rules. We earn nothing from these links.</p>
    </div>
  );
}
