import raw from "./content.json";
import { COLLECT, S, THIN, type Layer } from "./structures";
import { QUIZ_ZONES, zoneRivals } from "./zones";
export type Skill = "terminologie" | "forme" | "situation" | "articulation" | "insertion" | "innervation" | "action" | "palpation" | "fonction" | "reperage";
export interface Card { id: string; v1?: string; ch: string; lvl: number; q: string; a: string; d: string[]; multi?: string[]; skill: Skill; struct: string; why: string; whySrc: string; tip: string | null; src: string; visual?: boolean; zone?: string }
export const CONTENT_VERSION = raw.version;
export const CARDS = raw.cards as unknown as Card[];
export const VISUAL_CH = "Repérage 3D";
export const VESSEL_CH = "Nerfs & vaisseaux";
const fam = (l: Layer) => l === "os" ? "os" : THIN.includes(l) ? l : "mou";
export const VISUALS: Card[] = COLLECT.map(s => ({
  id: "3D-" + s.id, ch: THIN.includes(s.layer) ? VESSEL_CH : VISUAL_CH, lvl: s.rarity > 3 ? 4 : s.rarity, q: "Quelle est la structure en surbrillance\u00a0?", a: s.fr,
  d: COLLECT.filter(o => o !== s && fam(o.layer) === fam(s.layer)).sort((a, b) => +(b.region === s.region) - +(a.region === s.region)).slice(0, 6).map(o => o.fr),
  skill: "reperage", struct: s.id, why: s.txt ?? `Origine : ${s.o}. Terminaison : ${s.t}.`, whySrc: "ia", tip: null, src: "complement", visual: true,
}));
export const ZONE_CH = "Zones d'insertion";
export const ZONE_CARDS: Card[] = QUIZ_ZONES.map(z => { const m = S[z.slice(2)], o = z[0] === "o"; return { id: `INS-${z[0]}-${m.id}`, ch: ZONE_CH, lvl: Math.min(4, m.rarity + 1), q: o ? "Quel muscle prend son origine ici\u00a0?" : "Quel muscle se termine ici\u00a0?", a: m.fr, d: zoneRivals(z), skill: "insertion", struct: m.id, why: o ? `Origine : ${m.o}.` : `Terminaison : ${m.t}.`, whySrc: "ia", tip: null, src: "complement", visual: true, zone: z }; });
/** Chapitres au-delà du cours transmis : proposés sur demande, jamais dans la séance du jour. */
export const EXTRA_CH = [VESSEL_CH, ZONE_CH];
export const ALL = [...CARDS, ...VISUALS, ...ZONE_CARDS];
export const BY_ID = Object.fromEntries(ALL.map(c => [c.id, c])) as Record<string, Card>;
export const CHAPTERS = ["Os coxal", "Sacrum & Coccyx", "Pied & Arches", "Muscles", "Anatomie palpatoire", VISUAL_CH, ZONE_CH, VESSEL_CH];
export const SKILLS: Record<Skill, string> = { terminologie: "Terminologie", forme: "Forme et nombre", situation: "Situation", articulation: "Articulations", insertion: "Insertions", innervation: "Innervation", action: "Actions", palpation: "Palpation", fonction: "Fonction", reperage: "Repérage visuel" };
export const LEVELS = ["", "Facile", "Moyen", "Difficile", "Expert"];
export const SOURCES: Record<string, string> = { cours: "Transcription du cours", complement: "Complément, à vérifier avec ton cours", v1: "Repères de la première version, à vérifier" };
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const GL = Object.entries(raw.gloss as Record<string, string>).sort((a, b) => b[0].length - a[0].length);
/** Explique à quoi correspond un mauvais choix, seulement si c'est documenté. */
export function explainChoice(c: Card, choice: string): string | null {
  if (c.visual) { const s = COLLECT.find(s => s.fr === choice); return s ? (s.txt ?? (c.zone?.[0] === "t" ? `Il se termine ailleurs : ${s.t}.` : `Son origine : ${s.o}.`)) : null; }
  const o = (raw.owner as Record<string, string | null>)[choice]; if (o) return `Ce sont les données d'une autre structure (${o}).`;
  const n = norm(choice), hits: [string, string][] = [];
  if (n.split(/,| et /).length > 2 && n.length > 60) return "Les éléments cités existent, mais l'ordre ou l'association est faux.";
  let rest = n;
  for (const [k, v] of GL) { const kk = norm(k); if (new RegExp(`(^|[^a-z])${kk}([^a-z]|$)`).test(rest)) { hits.push([k, v]); rest = rest.replace(kk, " "); } if (hits.length === 2) break; }
  return hits.length ? hits.map(([k, v]) => `${k[0].toUpperCase() + k.slice(1)} : ${v}.`).join(" ") : null;
}
export { norm, S };
