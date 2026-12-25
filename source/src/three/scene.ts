import { S, STRUCTS, THIN } from "../data/structures";
const near: Record<string, string[]> = { Bassin: ["os_coxal", "sacrum", "femur"], Rachis: ["os_coxal", "sacrum"], Hanche: ["os_coxal", "sacrum", "femur"], Cuisse: ["os_coxal", "femur", "patella", "tibia"], Genou: ["femur", "patella", "tibia", "fibula"], Jambe: ["tibia", "fibula", "talus", "calcaneus"], Pied: ["tibia", "fibula", "talus", "calcaneus"] };
/** Scène d'une question : os, voisins de même région, et rien qui recouvre un muscle profond. */
export function questionScene(id: string) {
  const s = S[id], vis = new Set(STRUCTS.filter(x => x.layer === "os").map(x => x.id)); vis.add(id);
  if (s.layer === "crete") STRUCTS.filter(x => x.layer === "crete").forEach(x => vis.add(x.id));
  else if (THIN.includes(s.layer)) STRUCTS.filter(x => x.layer === s.layer).forEach(x => vis.add(x.id));
  else if (s.layer !== "os") STRUCTS.filter(x => ["lien", "prof", "sup"].includes(x.layer) && x.region === s.region && (s.layer === "prof" ? x.layer === "prof" : s.layer === "lien" ? x.layer === "lien" : true)).forEach(x => vis.add(x.id));
  if (s.layer === "prof" || s.layer === "lien") STRUCTS.filter(x => x.layer === "lien").forEach(x => vis.add(x.id));
  return { vis, around: s.id === "queue_de_cheval" ? ["l5", "sacrum", "os_coxal", id] : THIN.includes(s.layer) && s.region !== "Pied" ? [id] : s.region === "Pied" ? ["talus", "calcaneus", "metatarsiens", "phalanges"] : s.region === "Hanche" || s.region === "Bassin" || s.region === "Rachis" ? ["os_coxal", "sacrum", ...(s.layer === "os" ? [] : [id])] : [...new Set([...near[s.region].slice(0, s.region === "Cuisse" ? 3 : 4), id])] };
}
