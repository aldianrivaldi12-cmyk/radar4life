import { BookOpen, GraduationCap } from "lucide-react";
import { PageHome } from "./PageHome";
import { Tiles } from "./Tiles";
import { PIC } from "./pics";

const go = (id: string) => () => document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });

// Free courses and free books: links to the official services only, nothing copied, nothing paid.
export function LearnPage() {
  return (
    <div className="learn">
      <PageHome tone="learn" icon={BookOpen} eyebrow="Radar4Life · Learn and borrow" title="Learn and read for" accent="£0."
        sub="Free courses, and books to borrow with a library card.">
        <button type="button" className="main" onClick={go("courses")}>Free courses</button>
        <button type="button" onClick={go("books")}><GraduationCap size={15} aria-hidden="true" />Free books</button>
      </PageHome>
      <h3 className="phHead" id="courses">Learn something</h3>
      <Tiles wide tiles={[
        { href: "https://www.open.edu/openlearn/free-courses/full-catalogue", photo: PIC.ideas, name: "OpenLearn", line: "Free short courses from the Open University" },
        { href: "https://www.gov.uk/guidance/free-courses-for-jobs", photo: PIC.contact, name: "Free Courses for Jobs", line: "England, Level 3, eligible adults" },
        { href: "https://nationalcareers.service.gov.uk/find-a-course", photo: PIC.privacy, name: "Find a course", line: "National Careers Service" },
      ]} />
      <h3 className="phHead" id="books">Borrow or listen</h3>
      <Tiles wide tiles={[
        { href: "https://www.borrowbox.com/", photo: PIC.january, name: "BorrowBox", line: "eBooks and audiobooks with your library card" },
        { href: "https://libbyapp.com/", photo: PIC.broadband, name: "Libby", line: "Also needs a library card" },
        { href: "https://librivox.org/", photo: PIC.email2, name: "LibriVox", line: "Public domain audiobooks, no card needed" },
      ]} />
      <h3 className="phHead">No library card yet?</h3>
      <ol className="phSteps">
        {([["Find yours", "1532154066703-3973764c81fe"], ["Join", "1585336261022-680e295ce3fe"], ["Borrow", "1709158997589-c547225f86f3"]] as const).map(([t, p], k) => (
          <li key={t} style={{ backgroundImage: `url(/photos/${p}.jpg)` }}><i>{k + 1}</i><b>{t}</b></li>
        ))}
      </ol>
      <p><a className="save tfGo" href="https://www.gov.uk/join-library" target="_blank" rel="noopener noreferrer">Join a library on GOV.UK (England and Wales)</a></p>
      <p className="phNote">Scotland and Northern Ireland: ask your local council. Each service sets its own rules. We earn nothing from these links.</p>
    </div>
  );
}
