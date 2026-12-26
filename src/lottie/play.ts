import lottie, { type AnimationItem } from "lottie-web/build/player/lottie_light";
import { BOXES, type Pic } from "./boxes";
import tag from "./tag.json"; import cut from "./cut.json"; import gift from "./gift.json"; import shop from "./shop.json";
const DATA: Record<Pic, unknown> = { tag, cut, gift, shop };
/** Puts one animation in `el`, ready to play. Loaded only when the buttons come into sight and motion is welcome. */
export function mount(el: HTMLElement, pic: Pic): AnimationItem {
  const a = lottie.loadAnimation({ container: el, renderer: "svg", loop: false, autoplay: false, animationData: structuredClone(DATA[pic]), rendererSettings: { preserveAspectRatio: "xMidYMid meet" } });
  el.querySelector("svg")?.setAttribute("viewBox", BOXES[pic]); a.setSubframe(true); return a;
}
