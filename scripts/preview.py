"""See Radar4Life the way people do: iPhone, iPad and a computer, side by side.

  python3 scripts/preview.py                 # local build + demo data, home and radar
  python3 scripts/preview.py / /fuel /online # choose pages
  python3 scripts/preview.py --live          # the real radar4life.com (needs the domain allowed for this session)
  python3 scripts/preview.py --dark          # dark theme
  python3 scripts/preview.py --full /explore # whole page, one file per device (no sheet)
  python3 scripts/preview.py --prod-api      # this local build with the real data from radar4life.com (test before pushing)

Writes /tmp/preview/<page>-<device>.png and /tmp/preview/<page>-sheet.png (all three devices next to each other).
Local mode needs `npx vite build` first; it serves dist/ itself and answers /api/* with demo data, so numbers are not real.
Rendering is Chromium with each device's size, pixel density, touch and user agent. It is close to Safari, not identical.
"""
import sys, time, socket
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
OUT = Path("/tmp/preview"); OUT.mkdir(exist_ok=True)
SAFARI = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
IPAD = "Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1"
DEVICES = {
    "iphone": dict(viewport={"width": 393, "height": 852}, device_scale_factor=3, is_mobile=True, has_touch=True, user_agent=SAFARI),
    "ipad": dict(viewport={"width": 820, "height": 1180}, device_scale_factor=2, is_mobile=True, has_touch=True, user_agent=IPAD),
    "desktop": dict(viewport={"width": 1440, "height": 900}, device_scale_factor=1),
}

def demo(now):
    def it(i, t, cat, title, val, place, end_in, start_in=-600, online=False):
        return dict(id=i, type=t, category=cat, title=title, placeName=place, postcode="BN1", lat=50.82 + i / 900, lng=-0.14 + i / 700,
                    startAt=now + start_in, endAt=now + end_in, valueLabel=val, savingPence=0, source="demo", sourceUrl=None, website=None,
                    imageUrl=None, logoUrl=None, imagePage=None, hours=None, checkedAt=now - 900, sponsored=False,
                    distanceMiles=None if online else round(0.4 + i / 7, 1), more=0, sourceScore=90, online=online, affiliate=False, worked=0, failed=0)
    items = [it(1, "free", "freebies", "Free coffee for NHS staff", "Free", "Café Lumière", 3 * 3600 + 125),
             it(2, "coupons", "food", "20% off your first order", "Code FRESH20", "Gousto", 5 * 86400),
             it(3, "events", "community", "Christmas market on the Level", "Free entry", "The Level", 7 * 86400, 3 * 86400),
             it(4, "clearance", "fashion", "Winter coats, last sizes", "70% off", "Churchill Square", 40 * 60),
             it(5, "deals", "supermarket", "Meal deal 2 for £5", "£5", "Co-op North St", 20 * 3600),
             it(6, "free", "family", "Kids eat free with any adult main", "Free", "Bella Italia", 9 * 3600),
             it(7, "events", "entertainment", "Free comedy open mic", "Free", "The Caxton Arms", 2 * 86400, 86400)]
    online = [it(20 + k, x["type"], x["category"], x["title"], x["valueLabel"], x["placeName"], 4 * 86400, online=True) for k, x in enumerate(items[:4])]
    st = [dict(id=f"s{k}", name=n, brand=b, postcode=pc, city=c, lat=50.83, lng=-0.13, pence=p, updatedAt=now - 600 * (k + 1), miles=m, motorway=mw, supermarket=sm)
          for k, (n, b, pc, c, p, m, mw, sm) in enumerate([("Brighton Marina", "Tesco", "BN2 5UT", "Brighton", 138.9, 1.4, False, True),
                                                           ("Hollingbury", "Asda", "BN1 8NW", "Brighton", 139.7, 2.6, False, True),
                                                           ("A23 Pyecombe", "Shell", "BN45 7FJ", "Pyecombe", 142.3, 4.2, True, False)])]
    return {"items": items, "online": online, "fuel": {"enabled": True, "count": 3, "average": 140.3, "stations": st},
            "stats": {"total": 2712, "online": 75, "local": 2637, "sources": 14, "lastChecked": now - 540, "forecourts": 7312, "byCategory": {"family": {"local": 41, "online": 3}, "fuel": {"local": 96, "online": 0}}}}

def serve(root, port):
    """Serve dist/ in a thread; unknown paths get index.html, like the Worker does for app routes."""
    import threading, http.server, functools
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
        def send_head(self):
            path = Path(self.translate_path(self.path.split("?")[0]))
            if not path.exists() or path.is_dir() and not (path / "index.html").exists():
                self.path = "/index.html"
            return super().send_head()
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", port), functools.partial(H, directory=str(root)))
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    return httpd

def free_port():
    s = socket.socket(); s.bind(("127.0.0.1", 0)); p = s.getsockname()[1]; s.close(); return p

def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    live, dark, full, prod = "--live" in sys.argv, "--dark" in sys.argv, "--full" in sys.argv, "--prod-api" in sys.argv
    pages = args or ["/", "/radar"]
    srv = None
    if live:
        base = "https://radar4life.com"
    else:
        if not (ROOT / "dist" / "index.html").exists(): sys.exit("Run `npx vite build` first.")
        port = free_port(); base = f"http://127.0.0.1:{port}"
        srv = serve(ROOT / "dist", port)
    data = demo(int(time.time()))

    def route(r):
        u = r.request.url
        if live or not u.startswith(base):
            # local mode: real photos still load when the session allows those hosts; anything else is blocked
            return r.continue_() if live or any(h in u for h in ("images.unsplash.com", "wikimedia.org")) else r.abort()
        if prod and "/api/" in u and r.request.method != "GET": return r.fulfill(json={"ok": True})  # our own looks never count as visits
        if prod and "/api/" in u:  # this build, real data: test changes before pushing
            try: return r.fulfill(response=r.fetch(url=u.replace(base, "https://radar4life.com")))
            except Exception: return  # page already closed
        if "/api/items" in u: return r.fulfill(json={"items": data["online"] if "online=1" in u else data["items"]})
        if "/api/fuel" in u: return r.fulfill(json=data["fuel"])
        if "/api/stats" in u: return r.fulfill(json=data["stats"])
        if "/api/" in u: return r.fulfill(json={})
        return r.continue_()

    with sync_playwright() as p:
        b = p.chromium.launch()
        for page in pages:
            shots = []
            for name, dev in DEVICES.items():
                c = b.new_context(**dev, reduced_motion="no-preference")
                c.add_init_script(f"try{{localStorage.setItem('r4l_onboarded','1');localStorage.setItem('r4l-theme','{'dark' if dark else 'light'}')}}catch(e){{}}")
                pg = c.new_page(); pg.route("**/*", route)
                for tries in range(5):
                    try: pg.goto(base + page, wait_until="domcontentloaded"); break
                    except Exception:
                        if tries == 4: raise
                        time.sleep(1)
                pg.wait_for_timeout(max(2600, 7000 if prod else 0))  # let entrance animations finish
                try: pg.evaluate("Promise.all([...document.images].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; setTimeout(r, 6000); })))")  # wait for photos
                except Exception: pass
                pg.wait_for_timeout(max(300, 7000 if prod else 0))
                f = OUT / f"{page.strip('/').replace('/', '_') or 'home'}-{name}{'-dark' if dark else ''}.png"
                pg.screenshot(path=str(f), full_page=full)
                shots.append((name, f)); pg.unroute_all(behavior="ignoreErrors"); c.close()
            if full: print(*[f for _, f in shots]); continue  # full pages are too tall for a sheet
            # sheet: the three first screens at the same height, labelled
            ims = [(n, Image.open(f)) for n, f in shots]
            H = 1100
            ims = [(n, im.resize((int(im.width * H / im.height), H))) for n, im in ims]
            W = sum(im.width for _, im in ims) + 40 * (len(ims) + 1)
            sheet = Image.new("RGB", (W, H + 110), "#e9edf2"); d = ImageDraw.Draw(sheet); x = 40
            for n, im in ims:
                sheet.paste(im, (x, 80)); d.text((x, 30), n.upper(), fill="#0e1a2b"); x += im.width + 40
            sp = OUT / f"{page.strip('/').replace('/', '_') or 'home'}-sheet{'-dark' if dark else ''}.png"
            sheet.save(sp); print(sp)
        b.close()
    if srv: srv.shutdown()

if __name__ == "__main__":
    main()
