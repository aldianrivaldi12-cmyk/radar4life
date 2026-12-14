import { MoneyTools, PiggyArt } from "./Doors";

// One door to the four money pages, so people do not have to know their names.
export function MoneyPage() {
  return (
    <>
      <header className="drHero">
        <PiggyArt />
        <h2>Money help</h2>
        <p>Four free tools. Pick the one you need.</p>
      </header>
      <MoneyTools />
    </>
  );
}
