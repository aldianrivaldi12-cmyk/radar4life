// Which build is this phone really running? Two jobs:
//  1. Keep the page current: when the site was redeployed, reload once (an installed iPhone app stays alive in memory for days).
//  2. ?diag=1 shows a small panel with what is loaded, what the server has now, and how the page is laid out. Stays on until closed.
const bundle = (html: string, ext: "js" | "css") => new RegExp(`/assets/main-[A-Za-z0-9_-]+\\.${ext}`).exec(html)?.[0]?.replace("/assets/", "") ?? "?";
const loaded = (ext: "js" | "css") => {
  const el = document.querySelector<HTMLElement>(ext === "js" ? 'script[type="module"][src*="/assets/main-"]' : 'link[rel="stylesheet"][href*="/assets/main-"]');
  const url = el ? (el.getAttribute("src") ?? el.getAttribute("href") ?? "") : "";
  return /main-[A-Za-z0-9_-]+\.(js|css)/.exec(url)?.[0] ?? "?";
};
async function liveBuild(): Promise<{ js: string; css: string } | null> {
  try { const html = await (await fetch("/?v=" + Date.now(), { cache: "no-store" })).text(); return { js: bundle(html, "js"), css: bundle(html, "css") }; } catch { return null; }
}
let checking = false;
async function refreshIfOld() {
  if (checking || document.visibilityState !== "visible") return;
  checking = true;
  try {
    const live = await liveBuild(), mine = loaded("js");
    if (!live || live.js === "?" || mine === "?" || live.js === mine) return;
    const k = "r4l-build-reload";
    if (sessionStorage.getItem(k) === live.js) return; // tried this build already: never loop
    sessionStorage.setItem(k, live.js); location.reload();
  } catch { /* offline or storage blocked */ } finally { checking = false; }
}

async function panel() {
  const el = document.createElement("div");
  el.setAttribute("style", "position:fixed;z-index:9999;left:6px;right:6px;top:calc(env(safe-area-inset-top) + 56px);max-height:60vh;overflow:auto;background:#000d;color:#fff;font:11px/1.35 ui-monospace,Menlo,monospace;padding:8px 10px;border-radius:10px;white-space:pre-wrap");
  const close = document.createElement("button"); close.textContent = "close"; close.setAttribute("style", "float:right;font:inherit;padding:2px 8px");
  close.onclick = () => { try { sessionStorage.removeItem("r4l-diag"); } catch { /* ok */ } el.remove(); };
  document.body.appendChild(el);
  const lines: string[] = [];
  const render = () => { el.textContent = lines.join("\n"); el.prepend(close); };
  const sw = "serviceWorker" in navigator ? await navigator.serviceWorker.getRegistration().catch(() => undefined) : undefined;
  const caches_ = "caches" in window ? await caches.keys().catch(() => []) : [];
  const live = await liveBuild();
  const css = (sel: string, prop: string) => { const e = document.querySelector(sel); return e ? getComputedStyle(e).getPropertyValue(prop) || "-" : "(none)"; };
  const anims = document.getAnimations().filter(a => a.playState === "running" && a.effect?.getComputedTiming().iterations === Infinity).length;
  const vv = window.visualViewport;
  lines.push(`LOADED  js ${loaded("js")}  css ${loaded("css")}`, `SERVER  js ${live?.js ?? "?"}  css ${live?.css ?? "?"}`, `SAME    ${live && live.js === loaded("js") && live.css === loaded("css") ? "yes" : "NO - old build running"}`,
    `app mode  ${matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone ? "home-screen app" : "browser tab"}`,
    `ios rules ${CSS.supports("-webkit-touch-callout", "none") ? "ON (iOS WebKit)" : "off"}`,
    `sw  ${sw ? (sw.active?.state ?? "?") : "none"}  controller ${navigator.serviceWorker?.controller ? "yes" : "no"}  caches ${caches_.join(",") || "-"}`,
    `viewport ${innerWidth}x${innerHeight} dpr ${devicePixelRatio} vv ${vv ? `${Math.round(vv.width)}x${Math.round(vv.height)} top ${Math.round(vv.offsetTop)} scale ${vv.scale}` : "-"}`,
    `scroll ${Math.round(scrollY)} / ${document.documentElement.scrollHeight}  scroller ${document.scrollingElement?.tagName}`,
    `nav backdrop ${css("nav.nav", "backdrop-filter")}  bg ${css("nav.nav", "background-color")}`,
    `brand backdrop ${css(".brand", "backdrop-filter")}  pos ${css(".brand", "position")}`,
    `running infinite animations ${anims}   page ${location.pathname}`);
  render();
  // Layout probe: log the page height and the number of <main> elements for 6 s, so a doubled page shows up as 2 mains or a height jump.
  const t0 = performance.now(); const seen: string[] = [];
  const id = setInterval(() => {
    const mains = document.querySelectorAll("main").length, h = document.documentElement.scrollHeight;
    seen.push(`${Math.round(performance.now() - t0)}ms mains=${mains} h=${h} path=${location.pathname}`);
    if (seen.length > 40) seen.shift();
    el.textContent = [...lines, "--- last probes (2/s) ---", ...seen].join("\n"); el.prepend(close);
  }, 500);
  close.addEventListener("click", () => clearInterval(id));
}

export function startBuildWatch() {
  const q = new URLSearchParams(location.search);
  try { if (q.get("diag") === "1") sessionStorage.setItem("r4l-diag", "1"); } catch { /* ok */ }
  let want = q.get("diag") === "1"; try { want = want || sessionStorage.getItem("r4l-diag") === "1"; } catch { /* ok */ }
  if (want) setTimeout(() => { void panel(); }, 1500);
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void refreshIfOld(); });
  window.addEventListener("pageshow", e => { if (e.persisted) void refreshIfOld(); });
  setTimeout(() => { void refreshIfOld(); }, 4000);
  setInterval(() => { void refreshIfOld(); }, 180000);
}
