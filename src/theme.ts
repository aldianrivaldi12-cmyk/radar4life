export type Theme = "light" | "dark";

export const getTheme = (): Theme =>
  document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";

// Light is the default. Dark loads /dark.css on top of the base styles; light removes it again.
export function setTheme(t: Theme) {
  try { localStorage.setItem("r4l-theme", t); } catch { /* private mode: the choice lasts until reload */ }
  document.documentElement.setAttribute("data-theme", t);
  const old = document.getElementById("darkcss");
  if (t === "dark" && !old) {
    const l = document.createElement("link");
    l.rel = "stylesheet"; l.id = "darkcss"; l.href = "/dark.css?v=5";
    document.head.appendChild(l);
  }
  if (t === "light" && old) old.remove();
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", t === "dark" ? "#060d18" : "#edf0f5");
}
