"""The still pictures of the guide (public/guide/*.webp), drawn by the same blocks as the moving one. Run after changing src/blocks.ts:  python3 scripts/guide-stills.py [sheet.png]"""
import base64, io, os, subprocess, sys
from PIL import Image
from playwright.sync_api import sync_playwright
ENTRY = 'import {makeBlocks} from "./src/blocks";(window as any).makeBlocks=makeBlocks;'
js = subprocess.run(['npx', 'esbuild', '--bundle', '--format=iife', '--loader=ts', '--resolve-extensions=.ts,.tsx,.js'], input=ENTRY, capture_output=True, text=True, check=True).stdout
os.makedirs('public/guide', exist_ok=True); W, H = 360, 280
spots = [(-6, 1), (-6, 1), (-5, 4), (-4, -2), (-4, -2), (-4, -2), (-3, 5), (-2, 3), (-2, 3), (-2, -4), (-2, -4), (-1, 6), (0, 2), (0, 2), (0, 2), (0, -2), (0, -6), (1, 4), (2, 0), (2, 0), (2, 0), (2, -3), (3, 5), (4, 2), (4, 2), (4, -4), (4, -4), (4, -4), (6, 0), (6, 3), (-7, -2), (5, -6), (-4, 7), (2, 7)]
with sync_playwright() as p:
    b = p.chromium.launch(args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']); g = b.new_page(); g.on('pageerror', lambda e: print('ERR', e)); g.set_content('<canvas></canvas>'); g.add_script_tag(content=js)
    out = []
    for s in ('map', 'pound', 'tick', 'near'):
        d = g.evaluate("""([s,W,H,sp])=>{const c=document.createElement('canvas');const b=makeBlocks(c);b.size(W,H,2);b.go(s,0,sp.map(([east,north])=>({east,north})),true);b.draw(1);const u=c.toDataURL('image/png');b.end();return u}""", [s, W, H, spots])
        im = Image.open(io.BytesIO(base64.b64decode(d.split(',')[1]))); im.save(f'public/guide/{s}.webp', quality=82, method=6); out.append(im); print(s, im.size, os.path.getsize(f'public/guide/{s}.webp') // 1024, 'KB')
    b.close()
if len(sys.argv) > 1:
    o = Image.new('RGB', (W * 4 + 20, H * 4 + 20), '#e8f6ef')
    for k, im in enumerate(out): o.paste(im, (k % 2 * (W * 2 + 20), k // 2 * (H * 2 + 20)), im)
    o.save(sys.argv[1])
