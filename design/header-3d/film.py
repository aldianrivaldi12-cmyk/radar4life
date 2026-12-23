import io,time,subprocess,sys,os,shutil
from playwright.sync_api import sync_playwright
from PIL import Image
base=Image.open("/tmp/uk/base.png").convert("RGB"); N=200; part,parts=int(sys.argv[1]),int(sys.argv[2]); os.makedirs("/tmp/uk/fr",exist_ok=True)
with sync_playwright() as p:
    b=p.chromium.launch(args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"]); g=b.new_page(viewport={"width":361,"height":470},device_scale_factor=2)
    g.goto("http://localhost:8911/scene.html?w=722&h=860&t=0&ry=.12&lx=1.2&cy=62&cz=86&lz=-3"); g.wait_for_function("window.ok==2",timeout=60000)
    for n in range(part,N,parts):
        g.evaluate("t=>shot(t)",n/N); c=Image.open(io.BytesIO(g.screenshot(omit_background=True))).convert("RGBA"); o=base.copy(); o.paste(c,(32,158),c); o.save(f"/tmp/uk/fr/{n:04}.jpg",quality=94)
