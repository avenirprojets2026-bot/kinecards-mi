import { useMemo, useState } from "react";
import { CARDS, BY_ID } from "../data/cards";
import { S, STRUCTS, type Struct } from "../data/structures";
import { answer, shuffle } from "../engine/learn";
import { Rating } from "../engine/srs";
import { act, feel, Sheet } from "./kit";
import { Choices, showOnly } from "./Session";
import { Stage } from "./Stage";
export const M_LEVELS: [string, string][] = [["Nommer, avec indices", "La région et la profondeur sont données."], ["Toucher, sans légende", "Trouve le muscle demandé sur le modèle."], ["Insertions et actions", "Origine, terminaison, puis mouvements."], ["Innervation et racines", "Le nerf et ses racines."]];
const MUS = STRUCTS.filter(s => s.n);
type Step = { t: string; good: string[]; opts: string[]; card?: string; multi?: boolean; touch?: boolean };
const pick = (m: Struct, f: (x: Struct) => string, n = 3) => { const seen = new Set([f(m)]), o: string[] = []; for (const x of shuffle(MUS)) { const v = f(x); if (!seen.has(v)) { seen.add(v); o.push(v); } if (o.length === n) break; } return shuffle([f(m), ...o]); };
function steps(m: Struct, lvl: number): Step[] {
  const card = (k: string) => CARDS.find(c => c.struct === m.id && c.ch === "Muscles" && c.skill === k)?.id, name = { t: "Quel est ce muscle ?", good: [m.fr], opts: pick(m, x => x.fr), card: "3D-" + m.id };
  if (lvl === 0) return [name]; if (lvl === 1) return [{ t: `Touche : ${m.fr}`, good: [m.fr], opts: [], card: "3D-" + m.id, touch: true }];
  if (lvl === 2) { const all = [...new Set(MUS.flatMap(x => x.a!))].filter(a => !m.a!.includes(a)); return [name, { t: "Origine et terminaison ?", good: [`${m.o} → ${m.t}`], opts: pick(m, x => `${x.o} → ${x.t}`), card: card("insertion") }, { t: "Quelles sont ses actions ?", good: m.a!, opts: shuffle([...m.a!, ...shuffle(all).slice(0, 3)]), multi: true, card: card("action") }]; }
  const nerfs = new Set([m.n]), o: string[] = []; for (const x of shuffle(MUS)) if (!nerfs.has(x.n!) && !m.n!.includes(x.n!) && !x.n!.includes(m.n!)) { nerfs.add(x.n!); o.push(x.n!); if (o.length === 3) break; }
  return [name, { t: "Quel nerf l'innerve ?", good: [m.n!], opts: shuffle([m.n!, ...o]), card: card("innervation") }, { t: `Racines : ${m.n}`, good: [m.r!], opts: pick(m, x => x.r!) }];
}
export function Mystery({ lvl, onEnd }: { lvl: number; onEnd: () => void }) {
  const deck = useMemo(() => shuffle(MUS), []), [i, setI] = useState(0), m = deck[i % deck.length], st = useMemo(() => steps(m, lvl), [i]), [k, setK] = useState(0), [ch, setCh] = useState<string[] | null>(null), [sel, setSel] = useState<string[]>([]), [ok, setOk] = useState(0), [n, setN] = useState(0), [t0, setT] = useState(Date.now()), [bye, setBye] = useState(false), q = st[k];
  const say = (a: string[]) => { if (ch) return; const good = a.length === q.good.length && q.good.every(g => a.includes(g)); setCh(a); setN(n + 1); if (good) setOk(ok + 1); feel(good ? "ok" : "no"); act(s => { if (q.card && BY_ID[q.card]) answer(s, { id: q.card, m: q.touch ? "touche" : q.card.startsWith("3D") ? "nomme" : "mystere", ok: good, ms: Date.now() - t0, obs: true, g: good ? Rating.Good : Rating.Again, chosen: a.join(", ") }); else s.xp += good ? 10 : 2; }); };
  const next = () => { setCh(null); setSel([]); setT(Date.now()); if (k + 1 < st.length) setK(k + 1); else { setK(0); setI(i + 1); } };
  const leave = () => { if (n) act(s => { s.sessions.push(Date.now()); }); onEnd(); }, right = ch && ch.length === q.good.length && q.good.every(g => ch.includes(g));
  return <div className="play"><header><button className="ghost" onClick={() => n ? setBye(true) : onEnd()}>Quitter</button><span className="grow">Corps Mystère, niveau {lvl + 1}</span><span className="num">{ok}/{n}</span></header><main className="narrow">
    <Stage k={`${i}${q.touch && !ch ? "t" : ""}${ch ? "f" : ""}${k}`} fallback={m.id} setup={v => { if (k === 0 && !ch) { const z = showOnly(v, m.id, !q.touch); v.randomView(m.id, z.around); } else { v.sel = m.id; v.apply(); } v.onPick = q.touch && !ch ? id => { if (id) say([S[id].fr]); } : undefined; return () => { v.onPick = undefined; }; }} />
    {lvl === 0 && !ch && <p className="tip"><span>Indice : {m.region.toLowerCase()}, muscle {m.layer === "sup" ? "superficiel" : "profond"}.</span></p>}
    <h1 className="q">{q.t}{q.multi && <small>Plusieurs réponses</small>}</h1>
    {q.touch ? !ch && <button className="link" onClick={() => say([])}>Je ne le trouve pas</button> : <Choices opts={q.opts} good={q.good} multi={q.multi} sel={sel} chosen={ch ?? undefined} on={o => q.multi ? setSel(sel.includes(o) ? sel.filter(x => x !== o) : [...sel, o]) : say([o])} />}
    {q.multi && !ch && <button className="primary" disabled={!sel.length} onClick={() => say(sel)}>Valider</button>}
    {ch && <div className={"lesson " + (right ? "ok" : "ko")} role="status"><h3>{right ? "Exact" : ch[0] && !q.multi ? `Tu as choisi : ${ch[0]}` : "Pas encore"}</h3><p><b>{m.fr}</b>, <i>{m.la}</i>. {k === 0 ? `Origine : ${m.o}. Terminaison : ${m.t}.` : `Innervation : ${m.n} (${m.r}).`}</p><small className="muted">Complément, à vérifier avec ton cours.</small></div>}
    <div className="foot">{ch && <button className="primary" autoFocus onClick={next}>Continuer</button>}</div></main>
    {bye && <Sheet title="Quitter Corps Mystère ?" onClose={() => setBye(false)}><p>{ok} bonnes réponses sur {n}, déjà enregistrées.</p><div className="row"><button className="primary" onClick={() => setBye(false)}>Continuer</button><button onClick={leave}>Quitter</button></div></Sheet>}</div>;
}
