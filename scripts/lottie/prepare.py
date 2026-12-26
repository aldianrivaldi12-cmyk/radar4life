"""The four small animations on /online, made ours: colours of the logo, nothing that floats around them, no text that needs a font.
Run: python3 -I scripts/lottie/prepare.py <folder with tag.json cut.json gift.json shop.json as downloaded from lottiefiles.com>
Credit and licence (Lottie Simple License, a changed file stays under it): src/lottie/LICENCE.txt"""
import json, sys, pathlib
SRC, OUT = pathlib.Path(sys.argv[1]), pathlib.Path(__file__).resolve().parents[2] / "src/lottie"
INK, GREEN, DEEP, GOLD, DARKGOLD, WHITE = "#0b1626", "#1d8a66", "#0d5c45", "#dfa93f", "#c18a26", "#ffffff"
rgb = lambda h: [round(int(h[i:i + 2], 16) / 255, 3) for i in (1, 3, 5)] + [1]
MAP = {  # colour in the file -> ours
  "tag": {(1, .761, .294): GOLD, (.137, .122, .125): "#5d6b7c"},
  "cut": {(.282, .816, .522): GREEN, (.224, .569, .49): "#0f6a50", (.004, .369, .369): "#0a4937", (1, .753, .224): GOLD},
  "gift": {(.984, .694, .133): GREEN, (1, .792, .247): "#26a079", (.996, .408, .024): GOLD, (1, .545, .129): "#efc263", (.91, .278, .082): DARKGOLD, (.729, .032, 0): "#063d2d", (1, .899, .638): "#efc263"},
  "shop": {(.071, .863, .863): GREEN, (.072, .862, .861): GREEN, (.078, .643, .643): DEEP, (.077, .641, .641): DEEP, (.04, .489, .489): DEEP, (.024, .204, .204): "#063d2d",
           (.961, .902, .776): "#efdcae", (.959, .902, .777): "#efdcae", (.62, .843, .851): "#b9dfe0", (.439, .435, .494): "#77869a", (.733, .733, .733): "#c3ccd5", (.976, .976, .976): "#eef3f2", (.996, .996, .957): WHITE},
}
def paint(x, m, seen):
    if isinstance(x, list): return [paint(i, m, seen) for i in x]
    if not isinstance(x, dict): return round(x, 2) if isinstance(x, float) else x
    if x.get("ty") in ("fl", "st"):
        k = tuple(x["c"]["k"][:3]); seen.add(k)
        if k in m: x["c"]["k"] = rgb(m[k])
        c = x["c"]; r = {a: (b if a == "c" else paint(b, m, seen)) for a, b in x.items()}; r["c"] = c; return r
    return {a: paint(b, m, seen) for a, b in x.items() if a not in ("hd", "ef", "meta", "markers", "props", "l", "ct")}
def walk(x, f):
    if isinstance(x, dict):
        f(x)
        for v in x.values(): walk(v, f)
    elif isinstance(x, list):
        for v in x: walk(v, f)
for name in MAP:
    o = json.loads((SRC / f"{name}.json").read_text()); seen = set()
    if name == "tag":
        o["op"] = 80  # two swings, then it hangs still
        for l in o["layers"]:
            if l["ty"] == 5:
                l["t"]["d"]["k"][0]["s"]["fc"] = rgb(INK)[:3]
                l["t"]["d"]["k"][0]["s"].update(sc=rgb(INK)[:3], sw=5, of=False)  # a little bolder: it stands 50 pixels wide
            for g in l.get("shapes", []):
                g["it"] = [i for i in g["it"] if i["ty"] != "mm"]
        body = next(l for l in o["layers"] if l["ind"] == 3)
        body["shapes"] = [g for g in body["shapes"] if not any(i["ty"] == "st" for i in g["it"])]  # the hairline around it
        def thick(d):
            if d.get("ty") == "st": d["w"]["k"] = 15
        walk(o["layers"], thick)
    if name == "cut": o["layers"] = [l for l in o["layers"] if l["ind"] <= 5]  # without the circle and the flying pieces
    if name == "shop":
        o["op"] = 84
        o["layers"] = [l for l in o["layers"] if l["ind"] not in {17, 18, 19, 20, 21, 22, 23, 27, 32}]  # soft shades that need a mask
    o = paint(o, MAP[name], seen)
    print(name, "colours left as they were:", [s for s in seen if s not in MAP[name]])
    (OUT / f"{name}.json").write_text(json.dumps(o, separators=(",", ":")))
print("next: python3 scripts/lottie/stills.py")
