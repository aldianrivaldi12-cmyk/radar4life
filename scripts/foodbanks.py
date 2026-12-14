"""Turn Give Food's open list of UK food bank locations (CC BY 4.0) into small map tiles.

  git clone --depth 1 https://github.com/givefood/data /tmp/gf
  python3 -I scripts/foodbanks.py /tmp/gf/locations.geojson /tmp/gf/foodbanks.geojson   # writes public/layers/foodbanks/

Give Food: https://www.givefood.org.uk (credit with a link). Run again with a newer copy to refresh.
"""
import json, math, re, sys, shutil
from collections import defaultdict
from pathlib import Path

TILE = 0.5  # must match src/mapLayers.ts
POSTCODE = re.compile(r"[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}", re.I)

def main(paths):
    out = Path(__file__).resolve().parent.parent / "public" / "layers" / "foodbanks"
    tiles, seen = defaultdict(list), set()
    for path in paths:
        for f in json.loads(Path(path).read_text(encoding="utf-8"))["features"]:
            p = f["properties"]
            lng, lat = (round(float(v), 5) for v in f["geometry"]["coordinates"])
            url = str(p.get("url", ""))
            if not (49.8 < lat < 60.9 and -8.7 < lng < 1.8) or not url.startswith("https://www.givefood.org.uk/"): continue
            code = POSTCODE.search(p.get("address", ""))
            code = code.group(0).upper() if code else ""
            key = (code or (lat, lng), p.get("foodbank") or p.get("name"))
            if key in seen: continue
            seen.add(key)
            name = " ".join(str(p.get("full_name") or p.get("name") or "Food bank").split())
            if "foodbank" not in name.lower().replace(" ", ""): name += " (food bank)"
            tiles[f"{math.floor(lat / TILE)}_{math.floor(lng / TILE)}"].append([lat, lng, name[:90], code, url])
    total = sum(map(len, tiles.values()))
    if total < 1000: sys.exit(f"Only {total} food banks: the files look wrong, nothing written.")
    shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    for k, rows in tiles.items(): (out / f"{k}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    (out / "index.json").write_text(json.dumps({"count": total, "tiles": sorted(tiles)}))
    print(f"{total} food bank locations in {len(tiles)} tiles")

if __name__ == "__main__":
    main(sys.argv[1:])
