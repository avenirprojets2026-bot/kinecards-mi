import { useEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import { load, save, storageMode, type State } from "../engine/store";
import { tick } from "../engine/game";
let st: State, ver = 0; const subs = new Set<() => void>(); let q: ReturnType<typeof setTimeout> | undefined;
export const boot = async () => { st = await load(); tick(st); applyTheme(); await save(st); };
export const get = () => st;
const flush = () => { clearTimeout(q); q = undefined; return save(st); };
export const act = (f: (s: State) => void) => { f(st); ver++; subs.forEach(x => x()); applyTheme(); clearTimeout(q); q = setTimeout(flush, 250); };
export const replace = (s: State) => { st = s; ver++; subs.forEach(x => x()); applyTheme(); return flush(); };
addEventListener("pagehide", () => { if (st) flush(); }); document.addEventListener("visibilitychange", () => { if (st && document.hidden) flush(); });
export const useS = () => { useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), () => ver); return st; };
export const mode = () => storageMode;
function applyTheme() { const t = st.settings.theme, r = document.documentElement, host = r.dataset.host; r.dataset.theme = t === "auto" ? (host || (matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")) : t; r.classList.toggle("still", !st.settings.motion || matchMedia("(prefers-reduced-motion: reduce)").matches); document.querySelector('meta[name="theme-color"]')?.setAttribute("content", r.dataset.theme === "light" ? "#f5f7fa" : "#080f1e"); }
matchMedia("(prefers-color-scheme: light)").addEventListener("change", () => st && applyTheme());
export const still = () => document.documentElement.classList.contains("still");
let ac: AudioContext | null = null;
export function feel(k: "ok" | "no" | "tap" | "gold") {
  if (st.settings.haptic) try { navigator.vibrate?.(k === "ok" ? 18 : k === "no" ? [30, 40, 30] : k === "gold" ? [15, 30, 15, 30, 60] : 8); } catch {}
  if (!st.settings.sound || k === "tap") return;
  try { ac ||= new AudioContext(); const f = { ok: [523, 784], no: [220, 175], gold: [523, 659, 784, 1047] }[k]; f.forEach((h, i) => { const o = ac!.createOscillator(), g = ac!.createGain(), t = ac!.currentTime + i * 0.09; o.type = "sine"; o.frequency.value = h; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.015); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28); o.connect(g).connect(ac!.destination); o.start(t); o.stop(t + 0.3); }); } catch {}
}
export const Bar = ({ v, c }: { v: number; c?: string }) => <div className="bar"><i style={{ transform: `scaleX(${Math.min(1, Math.max(0, v))})`, background: c }} /></div>;
export const Ring = ({ v, size = 64, children }: { v: number; size?: number; children?: ReactNode }) => <div className="ring" style={{ width: size, height: size }}><svg viewBox="0 0 64 64" aria-hidden><circle cx="32" cy="32" r="27" /><circle cx="32" cy="32" r="27" className="v" pathLength={100} strokeDasharray={`${Math.min(100, v * 100)} 100`} /></svg><div>{children}</div></div>;
export function Sheet({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const r = useRef<HTMLDialogElement>(null); useEffect(() => { const d = r.current!; d.showModal(); return () => d.close(); }, []);
  return <dialog ref={r} className={"sheet" + (wide ? " wide" : "")} aria-label={title} onCancel={e => { e.preventDefault(); onClose(); }} onClick={e => e.target === r.current && onClose()}><div className="in"><header><h2>{title}</h2><button className="ghost" onClick={onClose}>Fermer</button></header>{children}</div></dialog>;
}
export const Chips = <V extends string | number>({ v, on, o, label }: { v: V | V[]; on: (v: V) => void; o: [V, string][]; label: string }) => <div className="chips" role="group" aria-label={label}>{o.map(([k, t]) => <button key={k} aria-pressed={Array.isArray(v) ? v.includes(k) : v === k} onClick={() => { feel("tap"); on(k); }}>{t}</button>)}</div>;
export const Switch = ({ v, on, children }: { v: boolean; on: (b: boolean) => void; children: ReactNode }) => <label className="switch"><span>{children}</span><input type="checkbox" role="switch" checked={v} onChange={e => on(e.target.checked)} /></label>;
export const Mark = ({ size = 28 }: { size?: number }) => <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden><path d="M9 4c-3 0-5 2-5 5 0 2 1 3 3 4l12 12c1 2 2 3 4 3 3 0 5-2 5-5-2 0-3-1-3-3L13 8c-2 0-3-1-4-4Z" fill="var(--bone)" /><path d="M21 5a7 7 0 0 1 6 6" stroke="var(--teal)" strokeWidth="2.4" strokeLinecap="round" /><path d="M5 21a7 7 0 0 0 6 6" stroke="var(--red)" strokeWidth="2.4" strokeLinecap="round" /></svg>;
export const fmtDate = (k: string | number) => new Date(typeof k === "string" ? k + "T12:00" : k).toLocaleDateString("fr-BE", { day: "numeric", month: "long" });
export const plural = (n: number, s: string, p = s + "s") => `${n} ${Math.abs(n) > 1 ? p : s}`;
