import raw from "./zones.json";
import { S, STRUCTS } from "./structures";
/** Zones d'insertion : "o-muscle" pour l'origine, "t-muscle" pour la terminaison. Valeur : os concernés. */
export const ZONES = Object.fromEntries(Object.entries(raw as Record<string, string[]>).filter(([k]) => k[1] === "-"));
export const zonesOf = (m: string) => [`o-${m}`, `t-${m}`].filter(z => ZONES[z]);
const HAM = ["biceps_femoral", "semi_tendineux", "semi_membraneux"];
export const zoneNote = (m: string) => [
  HAM.includes(m) && "L'origine montrée est commune aux trois ischio-jambiers.", m === "biceps_femoral" && "L'origine du chef court n'est pas dans le modèle.", m === "grand_gluteal" && "Seule la partie iliaque de l'origine est dans le modèle.", ["iliaque", "grand_psoas"].includes(m) && "Terminaison commune à l'iliaque et au psoas.",
  ["droit_femoral", "vaste_lateral", "vaste_medial", "vaste_intermediaire"].includes(m) && "Terminaison commune au quadriceps.", ["gastrocnemien", "soleaire"].includes(m) && "Terminaison commune, par le tendon calcanéen.",
  zonesOf(m).length && !ZONES["o-" + m] && "Origine absente du modèle.", zonesOf(m).length && !ZONES["t-" + m] && "Terminaison absente du modèle."].filter(Boolean).join(" ");
// Zones partagées par plusieurs muscles : montrées, jamais demandées.
const SHARED = new Set([...HAM.map(m => "o-" + m), ...["droit_femoral", "vaste_lateral", "vaste_medial", "vaste_intermediaire", "iliaque", "grand_psoas", "gastrocnemien", "soleaire"].map(m => "t-" + m)]);
export const QUIZ_ZONES = Object.keys(ZONES).filter(z => !SHARED.has(z));
export const zoneRivals = (z: string) => { const kind = z.slice(0, 2), me = z.slice(2), mus = STRUCTS.filter(s => s.n && s.id !== me), near = (m: string) => ZONES[kind + m]?.some(b => ZONES[z].includes(b)) ? 0 : S[m].region === S[me].region ? 1 : 2; return mus.sort((a, b) => near(a.id) - near(b.id)).slice(0, 6).map(m => m.fr); };
