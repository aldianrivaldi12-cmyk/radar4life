import { charSvgColored } from "./chars";
import { type Item, leftOf } from "./lib";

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
  x.fillText(`${where} · ${leftOf(item, now)}`.slice(0, 48), W / 2, y + 200);
  x.fillStyle = "#19d38e"; x.font = "700 52px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  x.fillText("radar4life.com", W / 2, 1530);
  x.fillStyle = "#9fb0c6"; x.font = "500 38px 'Bricolage Grotesque Variable', system-ui, sans-serif";
  x.fillText("Free and cheap offers near you", W / 2, 1590);
  return await new Promise<Blob>((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

export async function shareOffer(item: Item, now: number): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await offerImage(item, now);
  const file = new File([blob], "radar4life-offer.png", { type: "image/png" });
  const text = `${item.title}${item.valueLabel ? " (" + item.valueLabel + ")" : ""} on Radar4Life`;
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text, url: "https://radar4life.com" }); return "shared"; } catch (e) { if ((e as Error).name === "AbortError") return "cancelled"; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "radar4life-offer.png"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return "downloaded";
}

// "Life Safe Hunter" card: only the total and the invitation. No answers, no postcode, nothing personal.
export async function helpImage(total: number, count: number, kind: "mine" | "parents" = "mine"): Promise<Blob> {
  // 9:16 Stories size. Text stays between the top 250px and bottom 340px that Instagram and TikTok cover.
  const W = 1080, H = 1920, F = "'Bricolage Grotesque Variable', system-ui, sans-serif";
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d")!;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, "#0b1a2e"); g.addColorStop(1, "#04100d");
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = x.createRadialGradient(W / 2, 800, 20, W / 2, 800, 720); glow.addColorStop(0, "rgba(25,211,142,.38)"); glow.addColorStop(1, "transparent");
  x.fillStyle = glow; x.fillRect(0, 0, W, H);
  try { await document.fonts.ready; } catch { /* use fallback font */ }
  x.strokeStyle = "rgba(120,255,200,.25)"; x.lineWidth = 3;
  for (let k = 1; k <= 4; k++) { x.beginPath(); x.arc(W / 2, 800, 150 * k, 0, 7); x.stroke(); }
  x.textAlign = "center"; x.fillStyle = "#9fe9c9"; x.font = `700 46px ${F}`;
  x.fillText("LIFE SAFE HUNTER", W / 2, 420);
  x.fillStyle = "#eef2f7"; x.font = `600 62px ${F}`;
  if (kind === "parents") { x.fillText("Could a parent or grandparent", W / 2, 520); x.fillText("be missing out?", W / 2, 595); } else x.fillText("I found help I may be owed", W / 2, 540);
  if (kind === "parents") {
    x.fillStyle = "#19d38e"; x.font = `800 230px ${F}`;
    x.fillText("£2.4bn", W / 2, 880);
    x.fillStyle = "#c7d4e4"; x.font = `500 48px ${F}`;
    x.fillText("of Pension Credit went unclaimed", W / 2, 965);
    x.fillText("in 2024 to 2025 (DWP, up to)", W / 2, 1030);
  } else if (total > 0) {
    x.fillStyle = "#19d38e"; x.font = `800 250px ${F}`;
    x.fillText("£" + total.toLocaleString("en-GB"), W / 2, 880);
    x.fillStyle = "#c7d4e4"; x.font = `500 50px ${F}`;
    x.fillText("from official schemes this winter", W / 2, 970);
  } else {
    x.fillStyle = "#19d38e"; x.font = `800 200px ${F}`;
    x.fillText(String(count), W / 2, 860);
    x.fillStyle = "#c7d4e4"; x.font = `500 50px ${F}`;
    x.fillText("official schemes to check", W / 2, 960);
  }
  x.fillStyle = "#eef2f7"; x.font = `700 66px ${F}`;
  x.fillText(kind === "parents" ? "Check for them in one minute" : "Check yours in one minute", W / 2, 1180);
  x.fillStyle = "#9fb0c6"; x.font = `500 44px ${F}`;
  x.fillText("Free. No sign-up. Answers stay on your phone.", W / 2, 1255);
  x.fillStyle = "#19d38e"; x.font = `700 62px ${F}`;
  x.fillText("radar4life.com/savings", W / 2, 1420);
  x.fillStyle = "#6f8396"; x.font = `500 32px ${F}`;
  x.fillText(kind === "parents" ? "Source: DWP take-up statistics, FYE 2025. A guide, not advice." : "A guide, not advice. Check each official page before you claim.", W / 2, 1490);
  return await new Promise<Blob>((res, rej) => cv.toBlob(b => (b ? res(b) : rej(new Error("no image"))), "image/png"));
}

export async function shareHelp(total: number, count: number, kind: "mine" | "parents" = "mine") {
  const blob = await helpImage(total, count, kind);
  const file = new File([blob], "radar4life-help.png", { type: "image/png" });
  const text = kind === "parents" ? "Worth checking for a parent or grandparent: official help they may be owed. Free, no sign-up: radar4life.com/savings" : "Check what official help you may be owed. Free, no sign-up: radar4life.com/savings";
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text, url: "https://radar4life.com/savings" }); return; } catch (e) { if ((e as Error).name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "radar4life-help.png"; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
