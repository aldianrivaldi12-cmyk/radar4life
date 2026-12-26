"""Writes the resting picture of every animation (public/lottie/*.svg): it stands there at once, and for whoever asks for less motion it is all there is."""
import json, pathlib, re
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parents[2]; lib = (R / "node_modules/lottie-web/build/player/lottie_light.min.js").read_text()
boxes = dict(re.findall(r'(\w+): "(-?\d[\d -]+)"', (R / "src/lottie/boxes.ts").read_text())); (R / "public/lottie").mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.set_content("<div id=x style='width:300px;height:300px'></div><script>" + lib + "</script>")
    for k, box in boxes.items():
        svg = pg.evaluate("""([d,box])=>{const x=document.getElementById('x');x.innerHTML='';const a=lottie.loadAnimation({container:x,renderer:'svg',loop:false,autoplay:false,animationData:d});a.goToAndStop(a.totalFrames-1,true);const s=x.querySelector('svg');
          s.querySelectorAll('[style*="display: none"]').forEach(e=>e.remove());s.removeAttribute('style');s.setAttribute('viewBox',box);const[,,w,h]=box.split(' ');s.setAttribute('width',w);s.setAttribute('height',h);return new XMLSerializer().serializeToString(s)}""", [json.loads((R / f"src/lottie/{k}.json").read_text()), box])
        svg = re.sub(r"-?\d+\.\d{3,}", lambda m: f"{float(m[0]):.2f}".rstrip("0").rstrip("."), svg)
        (R / f"public/lottie/{k}.svg").write_text(svg); print(k, len(svg))
    b.close()
