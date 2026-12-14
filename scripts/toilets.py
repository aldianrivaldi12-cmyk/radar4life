"""Turn the Toilet Map CSV export (CC BY 4.0, https://www.toiletmap.org.uk/dataset) into small map tiles.

  python3 scripts/toilets.py ~/Downloads/toilets.csv     # writes public/layers/toilets/

Only active toilets with a location are kept. Run again with a newer export to refresh.
"""
import csv, json, math, re, sys, shutil
from collections import defaultdict
from pathlib import Path

TILE = 0.5  # must match src/mapLayers.ts
yes = lambda v: str(v).strip().lower() == "true"

def hours(raw):
    """Monday to Sunday as "0900-1700", "x" for closed, "" for unknown, joined with "|"."""
    try: days = json.loads(raw)
    except ValueError: return ""
    if not isinstance(days, list) or len(days) != 7: return ""
    def one(d):
        if d == []: return "x"
        if isinstance(d, list) and len(d) == 2 and all(re.fullmatch(r"\d\d:\d\d", str(t)) for t in d):
            return "-".join(t.replace(":", "") for t in d)
        return ""
    return "|".join(map(one, days))

def main(path):
    out = Path(__file__).resolve().parent.parent / "public" / "layers" / "toilets"
    csv.field_size_limit(10_000_000)
    tiles = defaultdict(list)
    with open(path, encoding="utf-8-sig", newline="") as f:
        for r in csv.DictReader(f):
            try: lat, lng = round(float(r["latitude"]), 5), round(float(r["longitude"]), 5)
            except (ValueError, KeyError): continue
            if str(r.get("active", "true")).lower() == "false" or not (49.8 < lat < 60.9 and -8.7 < lng < 1.8): continue
            area = r.get("areas", "")
            try: area = json.loads(area).get("name", "") if area.startswith("{") else area
            except ValueError: area = ""
            flags = (1 if yes(r.get("accessible")) else 0) | (2 if yes(r.get("baby_change")) else 0) | (4 if yes(r.get("no_payment")) else 0) | (8 if yes(r.get("radar")) else 0)
            tiles[f"{math.floor(lat / TILE)}_{math.floor(lng / TILE)}"].append([lat, lng, (r.get("name") or "Public toilet").strip()[:80], area[:60], flags,
                hours(r.get("opening_times", "")), " ".join((r.get("payment_details") or "").split())[:60] if not flags & 4 else "",
                (r.get("verified_at") or r.get("updated_at") or "")[:4]])
    total = sum(map(len, tiles.values()))
    if total < 1: sys.exit("No UK toilets found: is this the CSV export?")
    shutil.rmtree(out, ignore_errors=True); out.mkdir(parents=True)
    for k, rows in tiles.items(): (out / f"{k}.json").write_text(json.dumps(rows, ensure_ascii=False, separators=(",", ":")))
    (out / "index.json").write_text(json.dumps({"count": total, "tiles": sorted(tiles)}))
    print(f"{total} toilets in {len(tiles)} tiles")

if __name__ == "__main__":
    main(sys.argv[1])
