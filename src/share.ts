import { charSvgColored } from "./chars";
import { type Item, formatAgo, formatLeft } from "./lib";

const COLORS: Record<string, string> = { free: "#1fc98b", coupons: "#ffd467", deals: "#4c9bff", clearance: "#ff8a3d", events: "#c08cff" };

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number) {
  const words = text.split(/\s+/), out: string[] = [];
  let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > max && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  if (out.length > lines) { out.length = lines; out[lines - 1] = out[lines - 1].replace(/.{0,2}$/, "…"); }
  return out;
}

export async function offerImage(item: Item, now: number): Promise<Blob> {
  // 9:16 Stories size. Instagram and TikTok cover about 250px at the top and 340px at the bottom, so all text stays between them.
  const W = 1080, H = 1920, col = COLORS[item.type] ?? "#1fc98b";
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0b1a2e"); g.addColorStop(1, "#060d18");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W / 2, 560, 20, W / 2, 560, 640); glow.addColorStop(0, col + "55"); glow.addColorStop(1, "transparent");
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  try { await document.fonts.ready; } catch { /* use fallback font */ }
  const img = new Image();
  img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(charSvgColored(item.type, col, 400));
  await img.decode();
  x.drawImage(img, W / 2 - 230, 330, 460, 460);
  x.textAlign = "center"; x.fillStyle = "#eef2f7";
  x.font = "700 78px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  const lines = wrap(x, item.title, W - 160, 3);
  lines.forEach((l, i) => x.fillText(l, W / 2, 930 + i * 92));
  const y = 930 + lines.length * 92 + 30;
  if (item.valueLabel) {
    x.font = "700 56px 'Bricolage Grotesque Variable', system-ui, sans-serif";
    const w = x.measureText(item.valueLabel).width + 80;
    x.fillStyle = col; x.beginPath(); x.roundRect(W / 2 - w / 2, y, w, 96, 48); x.fill();
    x.fillStyle = "#04281c"; x.fillText(item.valueLabel, W / 2, y + 66);
  }
  x.fillStyle = "#9fb0c6"; x.font = "500 44px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  const where = (item.online ? "Online · " : "") + item.placeName;
  x.fillText(`${where} · ${item.source === "curated" ? "Checked " + formatAgo(item.checkedAt, now) : formatLeft(item.endAt, now)}`.slice(0, 48), W / 2, y + 200);
  x.fillStyle = "#19d38e"; x.font = "700 52px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  x.fillText("radar4life.com", W / 2, 1530);
  x.fillStyle = "#9fb0c6"; x.font = "500 38px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  x.fillText("Free and cheap offers near you", W / 2, 1590);
  return await new Promise<Blob>((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

export async function shareOffer(item: Item, now: number) {
  const blob = await offerImage(item, now);
  const file = new File([blob], "radar4life-offer.png", { type: "image/png" });
  const text = `${item.title}${item.valueLabel ? " (" + item.valueLabel + ")" : ""} on Radar4Life`;
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text, url: "https://radar4life.com" }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "radar4life-offer.png"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
