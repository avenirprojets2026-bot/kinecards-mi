import { ALL, BY_ID, VISUAL_CH, type Card } from "../data/cards";
import { multiOptions, options, shuffle, answer } from "./learn";
import { Rating, type Grade } from "./srs";
import type { Exam, ExamCfg, State } from "./store";
export const pool = (s: State, c: ExamCfg) => ALL.filter(x => (x.visual ? c.visual && x.ch === VISUAL_CH : !c.chapters.length || c.chapters.includes(x.ch)) && (c.pool === "all" || (c.pool === "new") === !s.srs[x.id]));
export const makeExam = (s: State, cfg: ExamCfg, only?: string[]): Exam => { const l: Card[] = only ? only.map(i => BY_ID[i]).filter(Boolean) : shuffle(pool(s, cfg)).slice(0, cfg.n); return { id: Date.now(), cfg: { ...cfg, n: l.length }, qs: l.map(c => ({ id: c.id, opts: c.multi ? multiOptions(c) : options(c), ans: [], ms: 0 })), start: Date.now(), spent: 0 }; };
export const right = (c: Card, ans: string[]) => c.multi ? ans.length === c.multi.length && c.multi.every(m => ans.includes(m)) : ans[0] === c.a;
export function grade(e: Exam) { let p = 0, ok = 0, bad = 0, blank = 0; for (const q of e.qs) { if (!q.ans.length) blank++; else if (right(BY_ID[q.id], q.ans)) { ok++; p++; } else { bad++; p -= e.cfg.neg; } } const n = e.qs.length || 1; return { ok, bad, blank, note: Math.round(Math.max(0, p) / n * 200) / 10, pct: Math.round(ok / n * 100), avg: Math.round(e.qs.reduce((t, q) => t + q.ms, 0) / n / 1000) }; }
export function finish(s: State, e: Exam, now = Date.now()) {
  e.done = now; e.score = grade(e).note; let atp = 0;
  for (const q of e.qs) { const c = BY_ID[q.id], ok = right(c, q.ans); atp += answer(s, { id: q.id, m: "examen", ok, ms: q.ms, obs: true, g: (ok ? Rating.Good : Rating.Again) as Grade, chosen: q.ans.join(", ") }, now).atp; }
  s.exams.push(e); s.draft = null; return atp;
}
export const by = (e: Exam, f: (c: Card) => string) => { const g: Record<string, [number, number]> = {}; for (const q of e.qs) { const c = BY_ID[q.id], x = g[f(c)] ||= [0, 0]; x[1]++; if (right(c, q.ans)) x[0]++; } return Object.entries(g).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]); };
export { VISUAL_CH };
