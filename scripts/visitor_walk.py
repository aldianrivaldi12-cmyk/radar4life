#!/usr/bin/env python3
"""The weekly walk as a first visitor (25 December 2026). Build first: npx vite build. Run: python3 scripts/visitor_walk.py [/tmp/walk]
Reads the public answers of radar4life.com, sends nothing (every POST is answered here). Prints the numbers and saves the first screens as pictures."""
import json, re, sys, time
from collections import Counter
from pathlib import Path
from urllib.parse import urlparse, quote_plus
sys.path.insert(0, str(Path(__file__).parent))
import preview as P
from playwright.sync_api import sync_playwright
OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "/tmp/walk"); OUT.mkdir(parents=True, exist_ok=True)
LIVE = "https://radar4life.com"
WORDS = ["toys", "trainers", "nappies", "nintendo switch", "lego", "perfume", "h&m", "nike", "school shoes", "coat", "sofa", "free makeup", "iphone", "kids eat free", "free samples", "half price", "sale", "primark", "pizza", "laptop", "swimming", "soft play", "makeup", "tv", "birthday present"]
# Whole questions, half of them new every week, written before looking at the code: read the answers, a wrong one is worse than none.
ASK = ["gift for dad under £10", "musuem free", "warm coat for my daughter", "help paying my rent", "date night", "second hand clothes", "cheap petrol", "2 for 1 meals", "where can i take my mum for lunch", "baby group"]
CITIES = {"Hull": (53.7457, -0.3367), "Leeds": (53.8008, -1.5491), "Glasgow": (55.8642, -4.2518), "Brighton": (50.8284, -0.1395)}
RULES = re.compile(r"terms|t-and-c|conditions|legal|/help|faq|policy|press|corporate|newsroom|\.pdf|storyblok|/hc/", re.I)

def main():
    port = P.free_port(); srv = P.serve(P.ROOT / "dist", port); base = f"http://127.0.0.1:{port}"
    def route(r):
        u = r.request.url
        if u.startswith(base) and "/api/" in u:
            if r.request.method != "GET": return r.fulfill(status=200, content_type="application/json", body="{}")
            try: return r.fulfill(response=r.fetch(url=u.replace(base, LIVE)))
            except Exception: return r.abort()
        return r.continue_() if u.startswith(base) else r.abort()
    with sync_playwright() as p:
        b = p.chromium.launch()
        def page(loc=None):
            c = b.new_context(viewport={"width": 393, "height": 660}, device_scale_factor=2, is_mobile=True, has_touch=True, service_workers="block", timezone_id="Europe/London", locale="en-GB")
            if loc: c.add_init_script("try{localStorage.setItem('r4l_guide','off');localStorage.setItem('r4l_loc',%s)}catch(e){}" % json.dumps(json.dumps({"lat": CITIES[loc][0], "lng": CITIES[loc][1], "label": loc})))
            g = c.new_page(); g.route("**/*", route); return g
        g = page(); g.goto(base + "/", wait_until="domcontentloaded"); g.wait_for_timeout(6000)
        at = lambda s: g.evaluate("s=>{const e=document.querySelector(s);return e?+((e.getBoundingClientRect().top+scrollY)/660).toFixed(1):null}", s)
        print("HOME, first visit: screens", g.evaluate("+(document.documentElement.scrollHeight/660).toFixed(1)"), "| first offer", at("#twBest"), "| shops", at(".mkRow"), "| radar", at(".rxDisc"))
        for k in range(3): g.evaluate("k=>scrollTo(0,k*590)", k); g.wait_for_timeout(700); g.screenshot(path=str(OUT / f"home{k}.png"))
        items = g.evaluate("async()=>{const j=await(await fetch('/api/items?online=1')).json();return j.items||j}"); g.context.close()
        none = []
        for q in WORDS + ASK:
            g = page("Hull"); g.goto(f"{base}/online?q={quote_plus(q)}", wait_until="domcontentloaded"); g.wait_for_timeout(2000)
            n = g.evaluate("document.querySelectorAll('main .sp, .asked a').length"); first = g.evaluate("[...document.querySelectorAll('main .sp .spShop')].slice(0,4).map(e=>e.innerText).join(', ')")
            print(f"  {q}: {n}  {first}"); none += [q] if n == 0 else []; g.context.close()
        print(f"WORDS and questions that find nothing: {len(none)} of {len(WORDS + ASK)}: {', '.join(none)}")
        for t in CITIES:
            g = page(t); g.goto(base + "/", wait_until="domcontentloaded"); g.wait_for_selector(".rxDisc", timeout=25000); g.wait_for_timeout(4500)
            say = lambda: g.evaluate("(document.querySelector('.hoScope')||{innerText:''}).innerText.replace(/\\s+/g,' ').slice(0,260)")
            print("RADAR", t, "now:", say())
            m = g.get_by_role("button", name="Tomorrow", exact=True)
            if m.count(): m.first.click(); g.wait_for_timeout(1200); print("   tomorrow:", say())
            g.context.close()
        b.close()
    srv.shutdown(); now = time.time(); shop = [i for i in items if i["category"] not in ("bills", "services", "community")]
    bad = [i for i in shop if RULES.search(i.get("website") or i.get("sourceUrl") or "")]; home = [i for i in shop if urlparse(i.get("website") or i.get("sourceUrl") or "").path.strip("/") in ("", "uk", "gb", "en-gb", "uk/en", "gb/en")]
    print(f"LINKS: {len(shop)} offers, {len(bad)} lead to rules or press, {len(home)} to a front page"); print("  ", "; ".join(f"{i['placeName']} ({urlparse(i.get('website') or i['sourceUrl']).netloc})" for i in bad[:25]))
    age = Counter("0-3" if d <= 3 else "4-10" if d <= 10 else "11-20" if d <= 20 else "21+" for d in (int((now - i["checkedAt"]) / 86400) for i in shop)); print("AGE of the last look, days:", dict(age))
    print("  oldest:", ", ".join(f"{s} {n}" for s, n in Counter(i["placeName"] for i in shop if now - i["checkedAt"] > 14 * 86400).most_common(15)))
    print("KINDS:", dict(Counter(i["category"] for i in shop).most_common()))
main()
