import { useSyncExternalStore } from "react";

export type Me = { name: string; email: string; picture: string | null; points: number; level: string; since: number };
type State = { ready: boolean; enabled: boolean; clientId: string | null; user: Me | null; trusted: boolean; votes: Record<string, "works" | "failed"> };

let state: State = { ready: false, enabled: false, clientId: null, user: null, trusted: false, votes: {} };
const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach(f => f()); };
export const useAccount = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state);

const post = (path: string, body: unknown) =>
  fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export const LEVELS = [{ at: 0, name: "Newcomer" }, { at: 10, name: "Scout" }, { at: 50, name: "Ranger" }, { at: 200, name: "Radar Pro" }];
export const nextLevel = (points: number) => LEVELS.find(l => l.at > points) ?? null;

async function refresh() {
  try {
    const m = await (await fetch("/api/me")).json();
    set({ user: m.user ?? null, trusted: !!m.trusted, votes: m.votes ?? {} });
    if (m.user) await syncSaved();
  } catch { /* offline: stay signed out */ }
}

let started = false;
export async function initAccount() {
  if (started) return; started = true;
  try {
    const c = await (await fetch("/api/auth/config")).json();
    set({ enabled: !!c.enabled, clientId: c.clientId ?? null });
    if (c.enabled) await refresh();
  } catch { /* ignore */ }
  set({ ready: true });
}

// Merge what this device saved with what the account saved, then keep both in step.
export async function syncSaved() {
  try {
    const local: number[] = JSON.parse(localStorage.getItem("r4l_saved") ?? "[]");
    const r = await post("/api/me/saved", { add: local.slice(0, 200) });
    if (!r.ok) return;
    const { ids } = await r.json();
    localStorage.setItem("r4l_saved", JSON.stringify(ids));
    window.dispatchEvent(new Event("r4l-saved"));
  } catch { /* ignore */ }
}
export function pushSaved(id: number, on: boolean) {
  if (!state.user) return;
  post("/api/me/saved", on ? { add: [id] } : { remove: [id] }).catch(() => {});
}

type Gsi = { accounts: { id: { initialize: (o: unknown) => void; renderButton: (el: HTMLElement, o: unknown) => void } } };
let gsiLoading: Promise<void> | null = null;
function loadGsi() {
  return (gsiLoading ??= new Promise<void>((res, rej) => {
    if ((window as unknown as { google?: Gsi }).google?.accounts) return res();
    const s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => res(); s.onerror = () => { gsiLoading = null; rej(new Error("Google sign-in could not load")); };
    document.head.appendChild(s);
  }));
}
export async function renderGoogleButton(el: HTMLElement, onError: (m: string) => void) {
  if (!state.clientId) return;
  try {
    await loadGsi();
    const g = (window as unknown as { google: Gsi }).google;
    g.accounts.id.initialize({
      client_id: state.clientId, ux_mode: "popup", auto_select: false,
      callback: async (resp: { credential?: string }) => {
        try {
          const r = await post("/api/auth/google", { credential: resp.credential });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || "Sign-in failed");
          await refresh();
        } catch (e) { onError(e instanceof Error ? e.message : "Sign-in failed"); }
      },
    });
    g.accounts.id.renderButton(el, { theme: "outline", size: "large", text: "continue_with", shape: "pill", width: 280 });
  } catch (e) { onError(e instanceof Error ? e.message : "Google sign-in could not load"); }
}

export async function logout() { await post("/api/auth/logout", {}); set({ user: null, trusted: false, votes: {} }); }
export async function deleteAccount() {
  const r = await post("/api/me/delete", {});
  if (!r.ok) throw new Error("Could not delete. Please try again.");
  set({ user: null, trusted: false, votes: {} });
}
export async function vote(itemId: number, result: "works" | "failed") {
  const r = await post("/api/vote", { itemId, result });
  const d = await r.json();
  if (!r.ok) throw new Error(d.error || "Could not save your vote");
  set({ votes: { ...state.votes, [itemId]: result } });
  await refresh();
  return d as { worked: number; failed: number };
}
