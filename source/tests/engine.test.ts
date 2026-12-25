import "fake-indexeddb/auto";
import fs from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { ALL, BY_ID, CARDS, VESSEL_CH, VISUALS, ZONE_CARDS, ZONE_CH, explainChoice } from "../src/data/cards";
import { COLLECT, NERVE, S, STRUCTS } from "../src/data/structures";
import { QUIZ_ZONES, ZONES } from "../src/data/zones";
import { answer, build, daysToExam, index, mastery, modesFor, multiOptions, openErrors, options, sameAnswer, streak } from "../src/engine/learn";
import { claim, missions, openBooster, tick } from "../src/engine/game";
import { by, finish, grade, makeExam } from "../src/engine/exam";
import { preview, Rating, recall, review, type Grade } from "../src/engine/srs";
import { BOOSTER_MS, DAY, fresh, load, MAX_BOOSTERS, migrateV1, parseState, save } from "../src/engine/store";
const mem: Record<string, string> = {}; (globalThis as any).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; } };
const good = (s: any, id: string, ok = true, now = Date.now()) => answer(s, { id, m: "qcm", ok, ms: 5000, obs: true, g: (ok ? Rating.Good : Rating.Again) as Grade, chosen: ok ? "" : BY_ID[id].d[0] }, now);
describe("contenu", () => {
  it("garde les 96 fiches de la V1 à l'identique", async () => {
    const vm = await import("node:vm"), src = fs.readFileSync("v1/index.html", "utf8"), js = src.slice(src.indexOf("const OC="), src.indexOf("let state = load()")).replace(/^const (\w+) ?=/gm, "var $1=").replace(/, (SC|PI|MU|PA)=/g, "; var $1=").replace(/const \$ = [^\n]+\n/, "").replace(/, (MAX_B|KEY|DAY) ?= /g, "; var $1 = "), c: any = vm.createContext({ document: {} }); vm.runInContext(js, c);
    expect(c.CARDS.length).toBe(96); const v2 = Object.fromEntries(CARDS.map(x => [x.v1, x])); for (const o of c.CARDS) { expect(v2[o.id], o.q).toBeTruthy(); expect(v2[o.id].q).toBe(o.q); expect(v2[o.id].a).toBe(o.a); if (o.x) expect(v2[o.id].why).toBe(o.x); }
  });
  it("identifiants uniques, 3 leurres distincts, une explication partout", () => { expect(new Set(ALL.map(c => c.id)).size).toBe(ALL.length); for (const c of CARDS) { expect(new Set([c.a, ...c.d]).size, c.id).toBe(4); expect(c.why.length, c.id).toBeGreaterThan(20); expect(S[c.struct], c.id).toBeTruthy(); } for (const c of VISUALS) { expect(new Set([c.a, ...c.d]).size, c.id).toBeGreaterThanOrEqual(4); } });
  it("chaque structure a un maillage et une illustration", () => { const n = new Set(["membre-inferieur", "nerfs-vaisseaux", "insertions-ligaments"].flatMap(f => { const b = fs.readFileSync(`public/models/${f}.glb`); return JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()).nodes.map((x: any) => x.name as string); })); STRUCTS.forEach(s => expect(n.has(s.id), s.id).toBe(true)); expect([...n].filter(x => x[1] !== "-").length).toBe(STRUCTS.length); Object.keys(ZONES).forEach(z => { expect(n.has(z), z).toBe(true); expect(z, "caractère retiré par GLTFLoader").not.toMatch(/[\[\].:\/\s]/); }); COLLECT.forEach(s => expect(fs.existsSync(`public/cards/${s.id}.webp`), s.id).toBe(true)); });
  it("les options contiennent toujours la bonne réponse", () => { for (const c of ALL) { const o = options(c); expect(o).toContain(c.a); expect(new Set(o).size).toBe(4); if (c.multi) { const m = multiOptions(c); c.multi.forEach(x => expect(m).toContain(x)); expect(new Set(m).size).toBe(m.length); } } });
  it("les corrections n'attribuent pas la bonne définition au mauvais choix", () => { const c = CARDS.find(c => c.a === "L'EIAS")!; expect(explainChoice(c, "L'EIPS")).toContain("postéro-supérieure"); expect(explainChoice(c, "zzz")).toBeNull(); });
});
describe("réponse écrite", () => { const c = CARDS.find(c => c.a === "Le ligament sacro-épineux")!; it("tolère accents, articles et une faute", () => { expect(sameAnswer("ligament sacro epineux", c)).toBe(true); expect(sameAnswer("Ligament sacro-épinneux", c)).toBe(true); }); it("refuse un leurre", () => { expect(sameAnswer("ligament sacro-tubéral", c)).toBe(false); const e = CARDS.find(c => c.a === "L'EIAS")!; expect(sameAnswer("EIPS", e)).toBe(false); expect(sameAnswer("eias", e)).toBe(true); });
  it("aucun leurre n'est accepté, sur toutes les fiches", () => { for (const c of CARDS) for (const d of c.d) expect(sameAnswer(d, c), `${c.id} ${d}`).toBe(false); }); });
describe("mémoire FSRS", () => {
  it("les quatre échéances sont croissantes", () => { const c = review(review(undefined, 3), 3, Date.now() + DAY); const p = preview(c, Date.now() + 5 * DAY); expect(p[0]).toBeLessThan(p[1]); expect(p[1]).toBeLessThanOrEqual(p[2]); expect(p[2]).toBeLessThan(p[3]); });
  it("les intervalles s'allongent, une erreur les raccourcit, le rappel baisse", () => { let c = review(undefined, 3), t = Date.now(), last = 0; for (let i = 0; i < 6; i++) { t = c.due; c = review(c, 3, t); if (i > 1) expect(c.due - t).toBeGreaterThan(last); last = c.due - t; } const k = review(c, 1, c.due); expect(k.stability).toBeLessThan(c.stability); expect(recall(c, t)).toBeGreaterThan(recall(c, t + 60 * DAY)); });
  it("aucune échéance après l'examen", () => { let c = review(undefined, 4, Date.now(), 6); expect(c.due - Date.now()).toBeLessThanOrEqual(5 * DAY + 1000); });
});
describe("maîtrise", () => {
  it("trois auto-évaluations ne suffisent pas", () => { const s = fresh(); let t = Date.now() - 60 * DAY; for (let i = 0; i < 6; i++) { answer(s, { id: "OC-001", m: "flash", ok: true, ms: 1, obs: false, g: 3 }, t); t = Math.min(Date.now(), s.srs["OC-001"].due + 1); } expect(mastery(s, "OC-001", index(s))).toBe("fragile"); });
  it("des réussites vérifiées et espacées suffisent", () => { const s = fresh(); let t = Date.now() - 40 * DAY; while (t < Date.now()) { good(s, "OC-001", true, t); t = s.srs["OC-001"].due + 1; } expect(mastery(s, "OC-001", index(s))).toBe("maitrise"); });
  it("répéter une fiche avant l'échéance n'allonge pas l'intervalle et ne rapporte pas d'ATP", () => { const s = fresh(); good(s, "OC-001"); s.srs["OC-001"].due = Date.now() + 5 * DAY; const d = s.srs["OC-001"].due, a = s.atp; expect(good(s, "OC-001").atp).toBe(0); expect(s.srs["OC-001"].due).toBe(d); expect(s.atp).toBe(a); });
  it("une erreur entre au carnet et en sort après deux réussites", () => { const s = fresh(); good(s, "MU-002", false); expect(openErrors(s)[0][1].kind).toBe("Erreur d'innervation"); good(s, "MU-002"); expect(openErrors(s).length).toBe(1); good(s, "MU-002"); expect(openErrors(s).length).toBe(0); });
});
describe("séances", () => {
  it("fiches à revoir d'abord, sans doublon", () => { const s = fresh(); good(s, "SC-003", false, Date.now() - DAY); const b = build(s, { n: 20 }); expect(b[0].card.id).toBe("SC-003"); expect(new Set(b.map(x => x.card.id)).size).toBe(20); });
  it("respecte les filtres et le mode sans 3D", () => { const s = fresh(); for (const x of build(s, { n: 50, chapters: ["Muscles"], mode: "multi" })) { expect(x.card.ch).toBe("Muscles"); expect(x.mode).toBe("multi"); } expect(build(s, { n: 200, gl: false }).some(x => x.card.visual)).toBe(false); for (const x of build(s, { n: 200 })) expect(modesFor(x.card)).toContain(x.mode); });
});
describe("nerfs et vaisseaux", () => {
  it("chaque muscle relié l'est à un nerf cohérent avec sa fiche", () => { const key: Record<string, string> = { n_femoral: "fémoral", n_obturateur: "obturateur", n_gluteal_sup: "glutéal supérieur", n_sciatique: "tibial", n_tibial: "tibial", n_fibulaire_profond: "fibulaire profond", n_fibulaire_superficiel: "fibulaire superficiel", n_carre_femoral: "carré fémoral" }; for (const [m, n] of Object.entries(NERVE)) { expect(S[n].layer).toBe("nerf"); expect(S[m].n, m).toContain(key[n]); } });
  it("absents des séances du cours, présents sur demande", () => { const s = fresh(); expect(build(s, { n: 300 }).some(x => x.card.ch === VESSEL_CH)).toBe(false); expect(build(s, { n: 300, chapters: [VESSEL_CH] }).length).toBe(VISUALS.filter(v => v.ch === VESSEL_CH).length); });
  it("zones d'insertion : sur demande, sans zone partagée, sans doublon", () => { const s = fresh(); expect(build(s, { n: 400 }).some(x => x.card.ch === ZONE_CH)).toBe(false); expect(build(s, { n: 400, chapters: [ZONE_CH] }).length).toBe(QUIZ_ZONES.length); for (const z of ["o-biceps_femoral", "t-vaste_medial", "t-grand_psoas", "t-soleaire"]) expect(QUIZ_ZONES).not.toContain(z); for (const c of ZONE_CARDS) { expect(new Set([c.a, ...c.d]).size, c.id).toBe(7); expect(modesFor(c)).toEqual(["nomme"]); } });
  it("chaque zone est sur l'os attendu", () => { const os: Record<string, string> = { "o-iliaque": "os_coxal", "o-petit_gluteal": "os_coxal", "o-piriforme": "sacrum", "t-iliaque": "femur", "t-biceps_femoral": "fibula", "t-gracile": "tibia", "t-soleaire": "calcaneus", "t-droit_femoral": "patella", "o-long_fibulaire": "fibula", "t-carre_femoral": "femur" }; for (const [z, b] of Object.entries(os)) expect(ZONES[z], z).toContain(b); });
  it("leurres de même nature", () => { for (const c of VISUALS.filter(v => v.ch === VESSEL_CH)) for (const d of c.d) expect(COLLECT.find(x => x.fr === d)!.layer).toBe(S[c.struct].layer); });
});
describe("examen", () => {
  it("note, points négatifs, vides", () => { const s = fresh(), e = makeExam(s, { n: 10, min: 0, chapters: ["Os coxal"], neg: 0.5, pool: "all", visual: false }); expect(e.qs.length).toBe(10); e.qs.forEach((q, i) => { const c = BY_ID[q.id]; q.ans = i < 6 ? [c.a] : i < 8 ? [c.d[0]] : []; }); expect(grade(e)).toMatchObject({ ok: 6, bad: 2, blank: 2, note: 10, pct: 60 }); finish(s, e); expect(s.exams.length).toBe(1); expect(s.log.length).toBe(10); expect(by(e, c => c.ch)[0][1]).toEqual([6, 10]); });
  it("réponses multiples : tout ou rien, jamais négatif", () => { const s = fresh(), e = makeExam(s, { n: 1, min: 0, chapters: [], neg: 1, pool: "all", visual: false }, ["MU-009"]), c = BY_ID["MU-009"]; expect(c.multi!.length).toBeGreaterThan(1); e.qs[0].ans = [c.multi![0]]; expect(grade(e).note).toBe(0); e.qs[0].ans = [...c.multi!].reverse(); expect(grade(e).note).toBe(20); });
});
describe("jeu", () => {
  it("booster : 5 cartes différentes, stock décompté, niveau 5 recyclé", () => { const s = fresh(); s.boosters = 5; for (let k = 0; k < 1500; k++) { s.boosters = 1; const g = openBooster(s)!; expect(new Set(g.map(x => x.id)).size).toBe(5); expect(s.boosters).toBe(0); } expect(Object.keys(s.owned).length).toBe(COLLECT.length); expect(Math.max(...Object.values(s.owned))).toBe(5); s.boosters = 0; expect(openBooster(s)).toBeNull(); });
  it("boosters gratuits plafonnés", () => { const s = fresh(); s.boosters = 0; s.boosterAt = Date.now() - 2.5 * BOOSTER_MS; tick(s); expect(s.boosters).toBe(2); s.boosterAt = Date.now() - 99 * BOOSTER_MS; tick(s); expect(s.boosters).toBe(MAX_BOOSTERS); });
  it("une mission ne se touche qu'une fois", () => { const s = fresh(); s.sessions.push(Date.now()); const g = missions(s).day[2], a = s.atp; expect(claim(s, g)).toBe(true); expect(claim(s, g)).toBe(false); expect(s.atp).toBe(a + 20); });
  it("série et date d'examen", () => { const s = fresh(); [0, 1, 2, 4].forEach(d => s.log.push({ t: Date.now() - d * DAY, id: "OC-001", m: "qcm", ok: true, ms: 1, obs: true, g: 3 })); s.log.sort((a, b) => a.t - b.t); expect(streak(s)).toBe(3); s.profile.exam = "2030-01-10"; expect(daysToExam(s, +new Date(2030, 0, 3, 23, 50))).toBe(7); });
});
describe("migration et stockage", () => {
  const v1 = { atp: 230, boosters: 7, best: 88, owned: { [CARDS[0].v1!]: 3, [CARDS[5].v1!]: 1 }, srs: { [CARDS[0].v1!]: { box: 3, due: Date.now() + 2 * DAY }, [CARDS[1].v1!]: { box: 0, due: Date.now() }, inconnue: { box: 2, due: 1 } } };
  beforeEach(() => { for (const k in mem) delete mem[k]; });
  it("reprend révisions, échéances, ATP et record", () => { const s = migrateV1(v1); expect(s.migrated).toMatchObject({ cards: 2, owned: 2 }); expect(s.srs["OC-001"].due).toBe(v1.srs[CARDS[0].v1!].due); expect(s.srs["OC-001"].stability).toBeGreaterThanOrEqual(7); expect(s.atp).toBe(230 + 30 + 30); expect(s.chrono).toBe(88); expect(s.v1).toBe(v1); });
  it("démarre depuis la V1, puis depuis la V2 enregistrée", async () => { mem["kinecards_mi_v2"] = JSON.stringify(v1); const s = await load(); expect(s.migrated!.cards).toBe(2); s.xp = 777; await save(s); expect((await load()).xp).toBe(777); expect(mem["kinecards_mi_v2"]).toBe(JSON.stringify(v1)); });
  it("export puis import sans perte, fichier étranger refusé", () => { const s = fresh(); good(s, "OC-002"); expect(parseState(JSON.stringify(s)).srs).toEqual(JSON.parse(JSON.stringify(s.srs))); expect(() => parseState("{}")).toThrow(/pas une sauvegarde/); });
});
