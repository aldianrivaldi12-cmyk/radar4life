"""Animations for the guide. Source: Google's Animated Noto Emoji (CC BY 4.0), read from the npm package optio-emoji-animated.
Run: npm pack optio-emoji-animated, unpack it, then  python3 scripts/anim.py <package folder>
Writes public/lottie/<name>.json (numbers rounded) and <name>.svg (a still, shown before the animation is loaded and when less motion is asked for)."""
import asyncio, gzip, json, sys, os
from playwright.async_api import async_playwright
SRC, OUT = sys.argv[1], 'public/lottie'
#        name: (code point, moment of the still from 0 to 1)
SET = {'house': ('1f3e0', 0), 'look': ('1f50e', 0), 'gift': ('1f381', 0), 'wheel': ('1f3a1', 0), 'trolley': ('1f6d2', 0), 'balloon': ('1f388', 0), 'fuel': ('26fd', 0)}
def small(o):
    if isinstance(o, float): return int(o) if o == int(o) else round(o, 3)
    if isinstance(o, list): return [small(x) for x in o]
    if isinstance(o, dict): return {k: small(v) for k, v in o.items() if k not in ('nm', 'mn', 'meta', 'markers')}
    return o
async def main():
    os.makedirs(OUT, exist_ok=True)
    async with async_playwright() as p:
        b = await p.chromium.launch(); pg = await b.new_page(); await pg.set_content('<meta charset=utf-8><div id=a style="width:200px;height:200px"></div>')
        await pg.add_script_tag(path='node_modules/lottie-web/build/player/lottie_light.min.js')
        for name, (code, at) in SET.items():
            d = small(json.loads(gzip.open(f'{SRC}/lottie/{code}.json.gz').read())); s = json.dumps(d, separators=(',', ':')); open(f'{OUT}/{name}.json', 'w').write(s)
            svg = await pg.evaluate("""([d,at])=>{const e=document.getElementById('a');e.innerHTML='';const a=lottie.loadAnimation({container:e,renderer:'svg',autoplay:false,animationData:d});a.goToAndStop(Math.round((a.totalFrames-1)*at),true);
              const v=e.firstChild;v.querySelectorAll('*').forEach(x=>{if(x.style&&x.style.display==='none')x.remove()});v.setAttribute('xmlns','http://www.w3.org/2000/svg');v.removeAttribute('style');const s=new XMLSerializer().serializeToString(v);a.destroy();return s.replace(/-?\\d+\\.\\d{3,}/g,n=>String(+(+n).toFixed(2)))}""", [d, at])
            open(f'{OUT}/{name}.svg', 'w').write(svg); print(name, len(gzip.compress(s.encode())) // 1024, 'KB gz json,', len(gzip.compress(svg.encode())) / 1024, 'KB gz svg')
        await b.close()
asyncio.run(main())
