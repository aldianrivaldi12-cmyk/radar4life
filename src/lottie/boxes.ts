/** The part of each drawing that is looked at: left, top, width, height. Read by the player and by scripts/lottie/stills.py. */
export const BOXES = { tag: "230 100 1330 920", cut: "22 84 664 520", gift: "1 -1 31 32", shop: "285 318 430 338" } as const;
export type Pic = keyof typeof BOXES;
/** The frame each one starts from: before it nothing is to be seen, and an empty button looks broken. */
export const FROM: Record<Pic, number> = { tag: 0, cut: 3, gift: 13, shop: 31 };
