import { CARDS } from "../data/cards";
import { review, Rating, type Grade, type Srs } from "./srs";
export interface Log { t: number; id: string; m: string; ok: boolean; ms: number; obs: boolean; g: number }
export interface Err { n: number; last: number; chosen: string; kind: string; fixed: number }
export interface ExamCfg { n: number; min: number; chapters: string[]; neg: number; pool: "all" | "new" | "seen"; visual: boolean }
export interface ExamQ { id: string; opts: string[]; ans: string[]; ms: number; flag?: boolean }
export interface Exam { id: number; cfg: ExamCfg; qs: ExamQ[]; start: number; spent: number; done?: number; score?: number }
export interface State {
  v: 2; profile: { name: string; avatar: number; exam: string; goal: number; ready: boolean };
  settings: { theme: "auto" | "dark" | "light"; motion: boolean; sound: boolean; haptic: boolean; eco: boolean };
  srs: Record<string, Srs>; log: Log[]; time: Record<string, number>; errors: Record<string, Err>; exams: Exam[]; draft: Exam | null; reports: { t: number; id: string; txt: string }[];
  xp: number; atp: number; boosters: number; boosterAt: number; owned: Record<string, number>; claimed: Record<string, number>; sessions: number[]; chrono: number;
  v1: unknown; migrated: { at: number; cards: number; atp: number; owned: number } | null;
}
export const DAY = 864e5;
export const fresh = (): State => ({
  v: 2, profile: { name: "", avatar: 0, exam: "", goal: 20, ready: false }, settings: { theme: "dark", motion: true, sound: false, haptic: true, eco: false },
  srs: {}, log: [], time: {}, errors: {}, exams: [], draft: null, reports: [], xp: 0, atp: 100, boosters: 2, boosterAt: Date.now(), owned: {}, claimed: {}, sessions: [], chrono: 0, v1: null, migrated: null,
});
/* ---------- Migration V1 ---------- */
const V1_DAYS = [0, 1, 3, 7, 16, 35];
export function migrateV1(raw: any, now = Date.now()): State {
  const s = fresh(); s.v1 = raw;
  const byV1 = Object.fromEntries(CARDS.map(c => [c.v1, c.id])); let n = 0;
  for (const [k, r] of Object.entries<any>(raw?.srs || {})) {
    const id = byV1[k]; if (!id || typeof r?.box !== "number") continue;
    // On rejoue la dernière révision, puis on règle la stabilité sur l'intervalle atteint en V1. L'échéance V1 est conservée.
    const days = V1_DAYS[r.box] ?? 0, at = r.box ? r.due - days * DAY : now;
    const c = review(undefined, (r.box ? Rating.Good : Rating.Again) as Grade, Math.min(at, now));
    s.srs[id] = { ...c, due: r.due, stability: Math.max(c.stability, days), reps: Math.max(1, r.box), state: r.box ? 2 : c.state, scheduled_days: days }; n++;
  }
  const own = Object.keys(raw?.owned || {}).length, dup = Object.values<number>(raw?.owned || {}).reduce((t, x) => t + Math.max(0, x - 1), 0);
  s.atp = (Number(raw?.atp) || 0) + own * 15 + dup * 15; s.chrono = Number(raw?.best) || 0;
  s.boosters = Math.min(MAX_BOOSTERS, Number(raw?.boosters) || 0); s.migrated = { at: now, cards: n, atp: s.atp, owned: own };
  return s;
}
/* ---------- Stockage : IndexedDB, avec repli localStorage ---------- */
export const MAX_BOOSTERS = 5, BOOSTER_MS = 6 * 36e5;
const KEY = "kinecards_v2_state", V1KEY = "kinecards_mi_v2";
export let storageMode: "indexeddb" | "local" | "memoire" = "memoire";
const idb = () => new Promise<IDBDatabase>((ok, no) => { const r = indexedDB.open("kinecards", 1); r.onupgradeneeded = () => r.result.createObjectStore("kv"); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); r.onblocked = () => no(Error("bloqué")); });
async function idbDo<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>) { const db = await idb(); return new Promise<T>((ok, no) => { const tx = db.transaction("kv", mode), r = f(tx.objectStore("kv")); tx.oncomplete = () => { db.close(); ok(r.result); }; tx.onerror = tx.onabort = () => { db.close(); no(tx.error); }; }); }
const ls = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
export function parseState(txt: string): State {
  const j = JSON.parse(txt); if (!j || j.v !== 2 || typeof j.srs !== "object" || !Array.isArray(j.log)) throw Error("Ce fichier n'est pas une sauvegarde KineCards V2.");
  const b = fresh(); return { ...b, ...j, profile: { ...b.profile, ...j.profile }, settings: { ...b.settings, ...j.settings } };
}
export async function load(): Promise<State> {
  let a: State | null = null, b: State | null = null;
  try { const t = await idbDo<string>("readonly", s => s.get(KEY)); storageMode = "indexeddb"; if (t) a = parseState(t); } catch { storageMode = "local"; }
  try { const t = ls.get(KEY); if (t) b = parseState(t); } catch {}
  const last = (s: State | null) => s ? (s as any).savedAt || 1 : 0;
  if (a || b) return last(b) > last(a) ? b! : a!;
  try { const old = ls.get(V1KEY); if (old) return migrateV1(JSON.parse(old)); } catch {}
  return fresh();
}
export async function save(s: State) {
  (s as any).savedAt = Date.now(); const txt = JSON.stringify(s);
  const l = ls.set(KEY, txt); try { await idbDo("readwrite", o => o.put(txt, KEY)); storageMode = "indexeddb"; } catch { storageMode = l ? "local" : "memoire"; }
  return storageMode;
}
