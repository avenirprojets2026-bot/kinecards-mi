import { ALL, BY_ID, CARDS, CHAPTERS, EXTRA_CH, VISUALS, norm, type Card, type Skill } from "../data/cards";
import { recall, review, Rating, type Grade } from "./srs";
import { DAY, type State } from "./store";
export const shuffle = <T,>(a: T[], rnd = Math.random) => { const c = [...a]; for (let i = c.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [c[i], c[j]] = [c[j], c[i]]; } return c; };
export const dayKey = (t = Date.now()) => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export const daysToExam = (s: State, now = Date.now()) => { if (!s.profile.exam) return null; const [y, m, d] = s.profile.exam.split("-").map(Number); const t = new Date(now); return Math.round((+new Date(y, m - 1, d) - +new Date(t.getFullYear(), t.getMonth(), t.getDate())) / DAY); };
export type Mode = "flash" | "qcm" | "vf" | "multi" | "ecrit" | "touche" | "nomme";
export const MODES: Record<Mode, string> = { flash: "Flashcards", qcm: "QCM", vf: "Vrai ou faux", multi: "Réponses multiples", ecrit: "Réponse écrite", nomme: "Nommer en 3D", touche: "Toucher en 3D" };
export const words = (s: string) => norm(s).replace(/\(.*?\)/g, " ").replace(/[^a-z0-9]+/g, " ").replace(/\b(l|le|la|les|de|du|des|d|un|une|et|a|au|aux|en|dans|sur)\b/g, " ").trim().split(/\s+/).filter(Boolean);
export const writable = (c: Card) => !c.multi && words(c.a).length <= 3 && c.a.length < 34;
/** Tolère l'ordre des mots et une faute de frappe par mot long. */
export function sameAnswer(given: string, c: Card) {
  const near = (a: string, b: string) => { if (a === b) return true; if (Math.min(a.length, b.length) < 5 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
  const g = words(given), w = words(c.a); return g.length === w.length && w.every(x => g.some(y => near(y, x))) && !c.d.some(d => words(d).join(" ") === g.join(" "));
}
export const modesFor = (c: Card, gl = true): Mode[] => c.visual ? (!gl ? [] : c.zone ? ["nomme"] : ["nomme", "touche"]) : c.multi ? ["flash", "multi", "qcm"] : c.a.length > 90 ? ["flash", "qcm"] : writable(c) ? ["flash", "qcm", "vf", "ecrit"] : ["flash", "qcm", "vf"];
/* ---------- Maîtrise ---------- */
export type Mastery = "neuf" | "retravailler" | "fragile" | "maitrise";
export const MASTERY: Record<Mastery, [string, string]> = { neuf: ["Non étudié", "○"], retravailler: ["À retravailler", "✕"], fragile: ["Fragile", "◐"], maitrise: ["Maîtrisé", "✓"] };
export interface Idx { ok: Record<string, number>; last: Record<string, boolean>; n: Record<string, number> }
/** Seules les réponses observées (QCM, écrit, 3D, examen) prouvent la maîtrise ; l'auto-évaluation ne suffit pas. */
export function index(s: State): Idx { const r: Idx = { ok: {}, last: {}, n: {} }; for (const l of s.log) { r.last[l.id] = l.ok; if (l.obs) { r.n[l.id] = (r.n[l.id] || 0) + 1; if (l.ok) r.ok[l.id] = (r.ok[l.id] || 0) + 1; } } return r; }
export function mastery(s: State, id: string, ix: Idx, now = Date.now()): Mastery {
  const c = s.srs[id]; if (!c) return "neuf"; if (ix.last[id] === false) return "retravailler";
  return (ix.ok[id] || 0) >= 2 && c.stability >= 7 && recall(c, now) >= 0.85 ? "maitrise" : "fragile";
}
export function share(s: State, cards: Card[], ix = index(s)) { const r = { neuf: 0, retravailler: 0, fragile: 0, maitrise: 0 }; cards.forEach(c => r[mastery(s, c.id, ix)]++); return r; }
export const pct = (s: State, cards: Card[], ix = index(s)) => { if (!cards.length) return 0; const r = share(s, cards, ix); return Math.round((r.maitrise + r.fragile * 0.4) / cards.length * 100); };
/* ---------- Réponses ---------- */
export const KINDS = ["Confusion anatomique", "Confusion de terminologie", "Oubli", "Erreur de latéralité", "Erreur d'innervation", "Erreur fonctionnelle", "Erreur de raisonnement"];
const SIDES = [["medial", "lateral"], ["interne", "externe"], ["anterieur", "posterieur"], ["avant", "arriere"], ["superieur", "inferieur"]];
export function guessKind(c: Card, chosen: string) {
  if (!chosen) return "Oubli"; if (c.skill === "innervation") return "Erreur d'innervation"; if (c.skill === "action" || c.skill === "fonction") return "Erreur fonctionnelle";
  const a = norm(c.a), b = norm(chosen); if (SIDES.some(([x, y]) => (a.includes(x) && b.includes(y) && !b.includes(x)) || (a.includes(y) && b.includes(x) && !b.includes(y)))) return "Erreur de latéralité";
  return c.skill === "terminologie" ? "Confusion de terminologie" : "Confusion anatomique";
}
export interface Answer { id: string; m: string; ok: boolean; ms: number; obs: boolean; g: Grade; chosen?: string; kind?: string }
/** Enregistre une réponse. Modifie s et renvoie les gains. */
export function answer(s: State, a: Answer, now = Date.now()) {
  const due = !s.srs[a.id] || s.srs[a.id].due <= now + 6e4 || !a.ok, ms = Math.min(a.ms, 12e4);
  s.log.push({ t: now, id: a.id, m: a.m, ok: a.ok, ms, obs: a.obs, g: a.g }); if (s.log.length > 20000) s.log.splice(0, 2000);
  const k = dayKey(now); s.time[k] = (s.time[k] || 0) + ms;
  // Une réponse juste avant l'échéance n'allonge pas l'intervalle ; une erreur compte toujours.
  if (due) s.srs[a.id] = review(s.srs[a.id], a.g, now, daysToExam(s, now));
  const e = s.errors[a.id];
  if (!a.ok) s.errors[a.id] = { n: (e?.n || 0) + 1, last: now, chosen: a.chosen || "", kind: a.kind || guessKind(BY_ID[a.id], a.chosen || ""), fixed: 0 };
  else if (e && a.obs && e.fixed < 2) e.fixed++;
  const xp = a.ok ? (a.obs ? 10 : 6) : 2, atp = a.ok && (due || a.m === "chrono") ? (a.obs ? 5 : 2) : 0; s.xp += xp; s.atp += atp; return { xp, atp };
}
export const openErrors = (s: State) => Object.entries(s.errors).filter(([id, e]) => e.fixed < 2 && BY_ID[id]).sort((a, b) => b[1].last - a[1].last);
/* ---------- Construction des séances ---------- */
export interface Item { card: Card; mode: Mode; retry?: boolean }
export interface Filter { chapters?: string[]; lvl?: number; skill?: Skill; mode?: Mode | "mix"; src?: "due" | "errors" | "all"; n: number; gl?: boolean }
export const SEC: Record<Mode, number> = { flash: 14, qcm: 18, vf: 12, multi: 25, ecrit: 25, nomme: 15, touche: 15 };
export function build(s: State, f: Filter, now = Date.now(), rnd = Math.random): Item[] {
  const gl = f.gl !== false, ix = index(s), pool = ALL.filter(c => (!f.chapters?.length || f.chapters.includes(c.ch)) && (!f.lvl || c.lvl === f.lvl) && (!f.skill || c.skill === f.skill) && modesFor(c, gl).length && (!f.mode || f.mode === "mix" || modesFor(c, gl).includes(f.mode)));
  const errs = new Set(openErrors(s).map(e => e[0])); let list: Card[];
  if (f.src === "errors") list = pool.filter(c => errs.has(c.id));
  else if (f.src === "all") list = shuffle(pool, rnd);
  else {
    const due = shuffle(pool.filter(c => s.srs[c.id]?.due <= now), rnd).sort((a, b) => +errs.has(b.id) - +errs.has(a.id) || recall(s.srs[a.id], now) - recall(s.srs[b.id], now));
    // Nouvelles fiches : dans l'ordre du cours, chapitre par chapitre, avec un repérage 3D glissé toutes les 4 fiches. Nerfs, vaisseaux et zones d'insertion dépassent le cours : seulement sur demande.
    const news = pool.filter(c => !s.srs[c.id] && !c.visual), vis = shuffle(pool.filter(c => !s.srs[c.id] && c.visual && (!EXTRA_CH.includes(c.ch) || f.chapters?.includes(c.ch) || f.mode === "nomme" || f.mode === "touche")), rnd).sort((a, b) => a.lvl - b.lvl), mix: Card[] = [];
    news.forEach((c, i) => { mix.push(c); if (i % 4 === 3 && vis.length) mix.push(vis.shift()!); }); mix.push(...vis);
    list = [...due, ...mix]; if (list.length < f.n) list.push(...shuffle(pool.filter(c => s.srs[c.id]?.due > now), rnd).sort((a, b) => recall(s.srs[a.id], now) - recall(s.srs[b.id], now)));
  }
  return list.slice(0, f.n).map(card => {
    const ms = modesFor(card, gl); let mode: Mode;
    if (f.mode && f.mode !== "mix") mode = f.mode;
    else if (!s.srs[card.id]) mode = card.visual ? "nomme" : card.multi ? "multi" : "qcm";
    else { const obs = ms.filter(m => m !== "flash"); mode = (ix.ok[card.id] || 0) < 2 || rnd() < 0.6 ? obs[Math.floor(rnd() * obs.length)] : ms[0]; }
    return { card, mode };
  });
}
export const forMinutes = (min: number) => Math.max(5, Math.round(min * 60 / 24));
export const minutes = (n: number) => Math.max(1, Math.round(n * 24 / 60));
export const options = (c: Card, rnd = Math.random) => shuffle([c.a, ...shuffle(c.d, rnd).slice(0, 3)], rnd);
export function multiOptions(c: Card, rnd = Math.random) { const all = [...new Set(CARDS.flatMap(x => x.multi || []))].filter(m => !c.multi!.includes(m)); return shuffle([...c.multi!, ...shuffle(all, rnd).slice(0, 6 - c.multi!.length)], rnd); }
/* ---------- Conseils ---------- */
export function streak(s: State, now = Date.now()) { const d = new Set(s.log.map(l => dayKey(l.t))); let n = 0, t = now; if (!d.has(dayKey(t))) t -= DAY; while (d.has(dayKey(t))) { n++; t -= DAY; } return n; }
export const today = (s: State, now = Date.now()) => { const k = dayKey(now); let n = 0; for (let i = s.log.length - 1; i >= 0 && dayKey(s.log[i].t) === k; i--) n++; return n; };
export const dueCount = (s: State, now = Date.now()) => ALL.filter(c => s.srs[c.id]?.due <= now).length;
export function weak(s: State) {
  const g: Record<string, { ok: number; n: number; ch: string; skill: Skill }> = {};
  for (const l of s.log.slice(-600)) { const c = BY_ID[l.id]; if (!c || !l.obs) continue; const k = c.ch + "|" + c.skill, x = g[k] ||= { ok: 0, n: 0, ch: c.ch, skill: c.skill }; x.n++; if (l.ok) x.ok++; }
  return Object.values(g).filter(x => x.n >= 3 && x.ok / x.n < 0.75).sort((a, b) => a.ok / a.n - b.ok / b.n).slice(0, 3);
}
export function currentChapter(s: State) { return CHAPTERS.slice(0, 5).find(ch => CARDS.some(c => c.ch === ch && !s.srs[c.id])) || CHAPTERS[0]; }
export { VISUALS };
