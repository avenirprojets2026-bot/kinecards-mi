import { BY_ID } from "../data/cards";
import { COLLECT, S } from "../data/structures";
import { dayKey, index, mastery, streak, today } from "./learn";
import { BOOSTER_MS, DAY, MAX_BOOSTERS, type State } from "./store";
export const levelOf = (xp: number) => { let l = 1, need = 100, acc = 0; while (xp >= acc + need) { acc += need; l++; need = 100 + (l - 1) * 60; } return { l, cur: xp - acc, need }; };
export const TITLES: [number, string][] = [[1, "Première palpation"], [3, "Explorateur du bassin"], [6, "Lecteur d'os"], [10, "Myologue"], [15, "Maître du membre inférieur"], [22, "Prosecteur"]];
export const titleOf = (l: number) => TITLES.filter(t => t[0] <= l).pop()![1];
const week = (t: number) => { const d = new Date(t); d.setHours(12); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return dayKey(+d); };
export interface Goal { id: string; txt: string; cur: number; max: number; atp: number; boost?: number; done: boolean; got: boolean }
const goal = (s: State, id: string, txt: string, cur: number, max: number, atp: number, boost = 0): Goal => ({ id, txt, cur: Math.min(cur, max), max, atp, boost, done: cur >= max, got: !!s.claimed[id] });
export function missions(s: State, now = Date.now()) {
  const d = dayKey(now), w = week(now), td = s.log.filter(l => dayKey(l.t) === d), wk = s.log.filter(l => week(l.t) === w);
  return { day: [goal(s, `d1-${d}`, `Répondre à ${s.profile.goal} questions`, today(s, now), s.profile.goal, 40), goal(s, `d2-${d}`, "Réussir 3 repérages en 3D", td.filter(l => l.ok && (l.m === "nomme" || l.m === "touche")).length, 3, 30), goal(s, `d3-${d}`, "Terminer une séance", s.sessions.filter(t => dayKey(t) === d).length, 1, 20, 1)],
    week: [goal(s, `w1-${w}`, "Étudier 4 jours cette semaine", new Set(wk.map(l => dayKey(l.t))).size, 4, 120, 1), goal(s, `w2-${w}`, "Passer un examen blanc", s.exams.filter(e => e.done && week(e.done) === w).length, 1, 80)] };
}
export function achievements(s: State): Goal[] {
  const ix = index(s), m = Object.keys(s.srs).filter(id => BY_ID[id] && mastery(s, id, ix) === "maitrise").length, best = Math.max(0, ...s.exams.filter(e => e.done).map(e => e.score || 0));
  return [goal(s, "a1", "Voir 25 fiches différentes", Object.keys(s.srs).length, 25, 60), goal(s, "a2", "Voir 96 fiches différentes", Object.keys(s.srs).length, 96, 150, 1), goal(s, "a3", "Maîtriser 10 fiches", m, 10, 80), goal(s, "a4", "Maîtriser 50 fiches", m, 50, 250, 2), goal(s, "a5", "Tenir une série de 7 jours", streak(s), 7, 150, 1), goal(s, "a6", "Obtenir 16/20 à un examen blanc", Math.floor(best), 16, 200, 1), goal(s, "a7", "Réunir 20 cartes de collection", Object.keys(s.owned).length, 20, 100), goal(s, "a8", "Compléter la collection", Object.keys(s.owned).length, COLLECT.length, 400), goal(s, "a9", "Marquer 150 points au Chrono", s.chrono, 150, 100)];
}
export function claim(s: State, g: Goal) { if (!g.done || s.claimed[g.id]) return false; s.claimed[g.id] = Date.now(); s.atp += g.atp; s.boosters = Math.min(MAX_BOOSTERS, s.boosters + (g.boost || 0)); return true; }
export function tick(s: State, now = Date.now()) { if (s.boosters >= MAX_BOOSTERS) { s.boosterAt = now; return false; } const n = Math.floor(Math.max(0, now - s.boosterAt) / BOOSTER_MS); if (!n) return false; s.boosters = Math.min(MAX_BOOSTERS, s.boosters + n); s.boosterAt += n * BOOSTER_MS; return true; }
export const BOOSTER_COST = 120, WEIGHT = [0, 52, 27, 13, 6, 2], MAX_LEVEL = 5;
/** 5 cartes différentes par paquet ; une carte jamais obtenue a trois fois plus de chances de sortir ; le surplus au-delà du niveau 5 est recyclé. */
export function openBooster(s: State, rnd = Math.random) {
  if (s.boosters <= 0) return null; if (s.boosters >= MAX_BOOSTERS) s.boosterAt = Date.now(); s.boosters--;
  const got: { id: string; fresh: boolean; level: number; recycled: boolean }[] = [];
  while (got.length < 5) {
    const pool = COLLECT.filter(c => !got.some(g => g.id === c.id)), w = pool.map(c => WEIGHT[c.rarity] * (s.owned[c.id] ? 1 : 3)); let t = rnd() * w.reduce((a, b) => a + b, 0);
    const c = pool[w.findIndex(x => (t -= x) < 0)] || pool[0], had = s.owned[c.id] || 0, recycled = had >= MAX_LEVEL; if (recycled) s.atp += 15; else s.owned[c.id] = had + 1;
    got.push({ id: c.id, fresh: !had, level: Math.min(MAX_LEVEL, had + 1), recycled });
  }
  return got.sort((a, b) => S[a.id].rarity - S[b.id].rarity);
}
export { DAY };
