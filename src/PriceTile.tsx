import { useState } from "react";
import { type Item, effectiveType, isStanding } from "./lib";
import { priceTag, type Tag } from "./priceTag";
import { pinFor, pinSvg } from "./mapPins";
import { colorFor, kindOf } from "./topics";

export const TagText = ({ t }: { t: Tag }) => <>
  {t.pre && <i>{t.pre}</i>}
  <b data-len={t.big.length > 6 ? "l" : t.big.length > 4 ? "m" : "s"}>{t.big}</b>
  {t.post && <i>{t.post}</i>}
</>;

/** The left side of a card: what it costs, written like a price sticker. A real photo of the place carries the sticker on top. */
export function PriceTile({ item, onBad }: { item: Item; onBad?: () => void }) {
  const [bad, setBad] = useState(false);
  const url = !bad && (item.ogImageUrl || item.imageUrl);
  const [, , ca] = colorFor(kindOf(item), item.category);
  const t = priceTag(item.valueLabel, item.title);
  // A place that is always free shows what it is (museum, library, garden), so a list of them is not a wall of one word.
  const pin = !url && isStanding(item) ? <span className="ptIcon ocPin" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pinSvg(pinFor(kindOf(item), item)) }} /> : null;
  return (
    <span className={"pt k-" + effectiveType(item) + (url ? " pic" : "") + (pin ? " pin" : "")} style={{ ["--ca" as string]: ca }}>
      {url && <img src={url} alt="" loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => { setBad(true); onBad?.(); }} />}
      {pin}
      {t ? <span className="ptTag"><TagText t={t} /></span>
        : item.valueLabel ? <span className="ptTag"><em>{item.valueLabel}</em></span>
        : null}
    </span>
  );
}
