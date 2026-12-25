import fs from "node:fs"; import vm from "node:vm"; import { X, MX, GLOSS } from "./explications.mjs";
const src = fs.readFileSync(new URL("./v1-data.js", import.meta.url), "utf8").replace(/^const /gm, "var ").replace(/, SC=/, "; var SC=").replace(/, PI=/, "; var PI=").replace(/, MU=/, "; var MU=").replace(/, PA=/, "; var PA=");
const V = vm.createContext({}); vm.runInContext(src, V);
const hash = s => { let h = 5381; for (const ch of s) h = (h * 33 ^ ch.charCodeAt(0)) >>> 0; return "c" + h.toString(36); };
const PRE = { "Os coxal": "OC", "Sacrum & Coccyx": "SC", "Pied & Arches": "PI", "Muscles": "MU", "Anatomie palpatoire": "PA" }, n = {};
const id = c => `${PRE[c]}-${String(n[c] = (n[c] || 0) + 1).padStart(3, "0")}`;
if (X.length !== V.COURSE.length) throw Error(`${X.length} explications pour ${V.COURSE.length} fiches`);
const cards = [];
V.COURSE.forEach(([ch, lvl, q, a, d, x, comp], i) => {
  const [skill, struct, why, tip] = X[i];
  if (!x && !why) throw Error("Sans explication : " + q);
  cards.push({ id: id(ch), v1: hash(q), ch, lvl, q, a, d, skill, struct, why: x || why, whySrc: x ? "v1" : "ia", tip: tip || null, src: comp ? "complement" : ch === "Anatomie palpatoire" ? "v1" : "cours" });
});
const mus = V.MUSCLES, stem = s => s.replace(/\(.*/, "").trim();
for (const m of mus) {
  const others = (f, same) => { const seen = new Set([m && f(m)]), out = []; for (const o of [...mus.slice(mus.indexOf(m) + 1), ...mus.slice(0, mus.indexOf(m))]) { const v = f(o); if (seen.has(v) || same?.(o)) continue; seen.add(v); out.push(v); if (out.length === 3) break; } return out; };
  const e = MX[m.id], base = { ch: "Muscles", struct: m.id, whySrc: "ia", tip: e[4] ?? e[3], src: "complement" };
  const add = (o) => cards.push({ id: id(o.ch), v1: hash(o.q), ...o });
  const q = t => t + "\u00a0?";
  add({ ...base, lvl: 3, q: q(`Insertions du muscle ${m.name}`), a: m.ins, d: others(o => o.ins), skill: "insertion", why: e[0], tip: e[3] });
  // Deux nerfs obturateurs qui ne diffèrent que par les racines seraient ambigus : on écarte les nerfs identiques.
  const nerve = others(o => o.inn, o => stem(o.inn) === stem(m.inn)); const uniq = nerve.filter((v, i) => nerve.findIndex(w => stem(w) === stem(v)) === i);
  if (uniq.length < 3) uniq.push(["Nerf sciatique (L4 à S3)", "Nerf glutéal inférieur (L5, S1, S2)"].find(v => !uniq.includes(v)));
  add({ ...base, lvl: 2, q: q(`Innervation du muscle ${m.name}`), a: m.inn, d: uniq.slice(0, 3), skill: "innervation", why: e[1], tip: e[3] });
  add({ ...base, lvl: 2, q: q(`Actions du muscle ${m.name}`), a: m.mv.join(", "), d: others(o => o.mv.join(", ")), multi: m.mv, skill: "action", why: e[2], tip: e[3] });
  add({ ...base, ch: "Anatomie palpatoire", lvl: 3, q: q(`Comment palper le muscle ${m.name}`), a: m.palp, d: others(o => o.palp), skill: "palpation", why: "Pour palper un muscle, on le fait travailler contre résistance : il durcit et se distingue de ses voisins.", tip: null });
}
const owner = {}; for (const m of mus) { owner[m.ins] = `insertions du muscle ${m.name}`; owner[m.inn] = null; owner[m.mv.join(", ")] = `actions du muscle ${m.name}`; owner[m.palp] = `palpation du muscle ${m.name}`; }
for (const m of mus) owner[m.inn] = "nerf de : " + mus.filter(o => o.inn === m.inn).map(o => o.name).join(", ");
fs.mkdirSync(new URL("../src/data/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("../src/data/content.json", import.meta.url), JSON.stringify({ version: "2026.12.1", cards, gloss: GLOSS, owner }, null, 1));
console.log(cards.length, "fiches", n, "explications V1 :", cards.filter(c => c.whySrc === "v1").length);
