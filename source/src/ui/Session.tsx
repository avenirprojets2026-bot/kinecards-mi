import { useEffect, useMemo, useRef, useState } from "react";
import { Box, Check, Flag, Lightbulb, X } from "lucide-react";
import { BY_ID, SOURCES, explainChoice, type Card } from "../data/cards";
import { S, STRUCTS } from "../data/structures";
import { answer, daysToExam, guessKind, KINDS, MODES, multiOptions, options, sameAnswer, weak, writable, type Item } from "../engine/learn";
import { delay, preview, Rating, type Grade } from "../engine/srs";
import { zonesOf } from "../data/zones";
import { questionScene } from "../three/scene";
import type { Viewer } from "../three/viewer";
import { act, Bar, feel, get, plural, Sheet, still, useS } from "./kit";
import { Stage } from "./Stage";
const BONES = STRUCTS.filter(s => s.layer === "os").map(s => s.id);
/** Zone d'insertion seule sur l'os, cadrée assez large pour situer l'os. */
export const showZone = (v: Viewer, z: string) => { v.only = new Set(BONES); v.zones = new Set([z]); v.sel = z; const b = v.box([z]), d = Math.max(b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z); v.minSpan = Math.min(2.2, Math.max(0.9, d * 3)); v.apply(); return { around: [z] }; };
/** Le muscle en transparence, avec ses insertions sur les os. */
export const showInsertions = (v: Viewer, m: string) => { v.only = new Set([...BONES, m]); v.zones = new Set(zonesOf(m)); v.fade = new Map([[m, 0.18]]); v.sel = null; v.apply(); };
export const Legend = () => <ul className="legend2"><li><i className="dot" style={{ background: "#f0484f" }} />Origine</li><li><i className="dot" style={{ background: "#2f9bf0" }} />Terminaison</li></ul>;
export const showOnly = (v: Viewer, id: string, color = true) => { const q = questionScene(id); v.only = q.vis; v.sel = color ? id : null; v.apply(); return q; };
export const See3D = ({ id, onClose, ins }: { id: string; onClose: () => void; ins?: boolean }) => <Sheet title={S[id].fr} onClose={onClose} wide><p className="muted it">{S[id].la}</p><Stage className="tall" fallback={id} setup={v => { if (ins && zonesOf(id).length) { showInsertions(v, id); v.randomView(zonesOf(id)[0], [id]); } else { const q = showOnly(v, id); v.randomView(id, q.around); } v.spin = !still(); }} />{ins && zonesOf(id).length > 0 && <Legend />}<p>{S[id].txt ?? `Origine : ${S[id].o}. Terminaison : ${S[id].t}.`}</p></Sheet>;
export function Report({ c, onClose }: { c: Card; onClose: () => void }) { const [t, set] = useState(""), [ok, done] = useState(false); return <Sheet title="Signaler cette question" onClose={onClose}>{ok ? <p>Signalement enregistré sur cet appareil. Tu le retrouveras dans Profil, puis Données, et dans ta sauvegarde exportée.</p> : <><p className="muted">{c.id} · {c.q}</p><label htmlFor="rep">Qu'est-ce qui pose problème ?</label><textarea id="rep" rows={4} value={t} onChange={e => set(e.target.value)} placeholder="Exemple : mon cours donne une autre réponse, page 12." /><button className="primary" disabled={!t.trim()} onClick={() => { act(s => { s.reports.push({ t: Date.now(), id: c.id, txt: t.trim() }); }); done(true); }}>Enregistrer</button></>}</Sheet>; }
/** Boutons de réponse communs aux QCM. */
export const Choices = ({ opts, good, chosen, multi, sel, on, off }: { opts: string[]; good: string[]; chosen?: string[]; multi?: boolean; sel?: string[]; on: (o: string) => void; off?: boolean }) => <div className="choices">{opts.map(o => { const show = !!chosen, g = good.includes(o), p = (chosen ?? sel ?? []).includes(o); return <button key={o} disabled={show || off} aria-pressed={multi ? p : undefined} className={show ? (g ? "good" : p ? "bad" : "dim") : p ? "on" : ""} onClick={() => on(o)}><span>{o}</span>{show && g && <Check size={18} aria-label="Bonne réponse" />}{show && !g && p && <X size={18} aria-label="Ton choix" />}</button>; })}</div>;
interface Res { ok: boolean; chosen: string }
function Lesson({ c, r, kind, setKind, on3d }: { c: Card; r: Res; kind: string; setKind: (k: string) => void; on3d: () => void }) {
  const ex = !r.ok && r.chosen ? explainChoice(c, r.chosen) : null;
  return <div className={"lesson " + (r.ok ? "ok" : "ko")} role="status">
    <h3>{r.ok ? "Exact" : "Pas encore"}</h3>
    {!r.ok && <dl>{r.chosen && <><dt>Ta réponse</dt><dd>{r.chosen}</dd></>}<dt>Bonne réponse</dt><dd><b>{c.a}</b></dd></dl>}
    <p>{c.why}</p>{ex && <p><b>Ton choix.</b> {ex}</p>}{c.tip && !r.ok && <p className="tip"><Lightbulb size={18} aria-hidden /> <span>{c.tip}</span></p>}
    <button className="link" onClick={on3d}><Box size={18} aria-hidden /> Voir {S[c.struct].fr} en 3D</button>
    {!r.ok && <label className="kind">Type d'erreur<select value={kind} onChange={e => setKind(e.target.value)}>{KINDS.map(k => <option key={k}>{k}</option>)}</select></label>}
    <small className="muted">{SOURCES[c.src]}.{c.whySrc === "ia" ? " Explication rédigée par IA, à valider." : ""}</small></div>;
}
export function Session({ items, title, onEnd, onAgain }: { items: Item[]; title: string; onEnd: () => void; onAgain?: () => void }) {
  const s = useS(), [list, setList] = useState(items), [i, setI] = useState(0), [r, setR] = useState<Res | null>(null), [flip, setFlip] = useState(false), [sel, setSel] = useState<string[]>([]), [txt, setTxt] = useState(""), [kind, setKind] = useState(KINDS[0]), [m3, set3] = useState(false), [rep, setRep] = useState(false), [quit, setQuit] = useState(false);
  const t0 = useRef(Date.now()), [ms, setMs] = useState(0), [sum, setSum] = useState({ ok: 0, n: 0, xp: 0, atp: 0, miss: [] as string[] }), foot = useRef<HTMLDivElement>(null);
  const it = list[i], c = it?.card, mode = it?.mode;
  const opts = useMemo(() => !c ? [] : mode === "multi" ? multiOptions(c) : options(c), [i]), tf = useMemo(() => c && (Math.random() < 0.5 ? c.a : c.d[Math.floor(Math.random() * c.d.length)]), [i]);
  const end = !it; useEffect(() => { if (end && sum.n) { act(s => { s.sessions.push(Date.now()); }); feel("gold"); } }, [end]);
  useEffect(() => { if (r || flip) foot.current?.scrollIntoView({ block: "end", behavior: still() ? "auto" : "smooth" }); }, [r, flip]);
  const say = (ok: boolean, chosen: string) => { if (r) return; setMs(Date.now() - t0.current); setR({ ok, chosen }); setKind(guessKind(c, chosen)); feel(ok ? "ok" : "no"); };
  const next = (g: Grade, ok: boolean, chosen = "", obs = true) => {
    let gain = { xp: 0, atp: 0 }; act(s => { gain = answer(s, { id: c.id, m: mode, ok, ms: ms || Date.now() - t0.current, obs, g, chosen, kind }); });
    setSum(x => ({ ok: x.ok + +ok, n: x.n + 1, xp: x.xp + gain.xp, atp: x.atp + gain.atp, miss: ok ? x.miss : [...new Set([...x.miss, c.id])] }));
    // Question de consolidation : la fiche ratée revient quelques questions plus loin, sous une autre forme.
    if (!ok && !it.retry) { const alt: Item = { card: c, retry: true, mode: c.visual ? (mode === "nomme" && !c.zone ? "touche" : "nomme") : mode === "qcm" ? (writable(c) ? "ecrit" : c.multi ? "multi" : c.a.length > 90 ? "qcm" : "vf") : "qcm" }; setList(l => { const n = [...l]; n.splice(Math.min(n.length, i + 4), 0, alt); return n; }); }
    setR(null); setFlip(false); setSel([]); setTxt(""); setMs(0); t0.current = Date.now(); setI(i + 1); scrollTo(0, 0);
  };
  if (!items.length) return <div className="page narrow"><h1>Rien à revoir ici</h1><p>Aucune question ne correspond à ces filtres pour le moment.</p><button className="primary" onClick={onEnd}>Retour</button></div>;
  if (end) { const p = Math.round(sum.ok / Math.max(1, sum.n) * 100), w = weak(s)[0]; return <div className="page narrow end"><p className="muted">{title}</p><h1>{p >= 85 ? "Très solide." : p >= 60 ? "Bon travail." : "Les bases se construisent."}</h1><p className="huge">{p} %</p><p>{plural(sum.ok, "bonne réponse", "bonnes réponses")} sur {sum.n}, avec {sum.xp} XP et {sum.atp} ATP gagnés.</p>
    {sum.miss.length > 0 && <><h2>À retenir de cette séance</h2><ul className="lines">{sum.miss.map(id => <li key={id}><span>{BY_ID[id].q}</span><b>{BY_ID[id].a}</b></li>)}</ul></>}
    <h2>La suite</h2><p>{sum.miss.length ? "Ces fiches sont dans ton carnet d'erreurs. Elles reviendront en priorité." : w ? `Point à renforcer : ${w.ch}, ${w.skill}.` : "Reviens demain : les fiches vues aujourd'hui seront replanifiées."}</p><div className="row"><button className="primary" onClick={onEnd}>Terminer</button>{onAgain && <button onClick={onAgain}>Nouvelle séance</button>}</div></div>; }
  const pv = preview(s.srs[c.id], Date.now(), daysToExam(s)), vis = mode === "nomme" || mode === "touche";
  return <div className="play"><header><button className="ghost" onClick={() => sum.n ? setQuit(true) : onEnd()}>Quitter</button><Bar v={i / list.length} /><span className="num">{i + 1}/{list.length}</span></header>
    <main className="narrow" key={i}><p className="meta"><span>{it.retry ? "Consolidation" : c.ch}</span><span>{MODES[mode]}</span></p>
      <h1 className="q">{mode === "touche" ? <>Touche : <b>{c.a}</b></> : mode === "multi" ? <>{c.q} <small>Plusieurs réponses</small></> : c.q}</h1>
      {vis && <Stage k={String(i) + (r ? "r" : "")} fallback={c.struct} setup={v => { if (c.zone) { if (!r) v.randomView(c.zone, showZone(v, c.zone).around); else { v.only!.add(c.struct); v.fade.set(c.struct, 0.4); v.apply(); } } else if (!r) { const q = showOnly(v, c.struct, mode === "nomme"); v.randomView(c.struct, q.around); } else { v.sel = c.struct; v.apply(); } v.onPick = mode === "touche" && !r ? id => { if (id) say(id === c.struct || (c.struct === "os_coxal" && id === "os_coxal_g"), S[id].fr); } : undefined; return () => { v.onPick = undefined; }; }} />}
      {mode === "touche" && !r && <><p className="muted">Fais tourner le modèle, puis touche la structure.</p><button className="link" onClick={() => say(false, "")}>Je ne la trouve pas</button></>}
      {(mode === "qcm" || mode === "nomme") && <Choices opts={opts} good={[c.a]} chosen={r ? [r.chosen] : undefined} on={o => say(o === c.a, o)} />}
      {mode === "multi" && <><Choices multi opts={opts} good={c.multi!} chosen={r ? sel : undefined} sel={sel} on={o => { feel("tap"); setSel(x => x.includes(o) ? x.filter(y => y !== o) : [...x, o]); }} />{!r && <button className="primary" disabled={!sel.length} onClick={() => say(sel.length === c.multi!.length && c.multi!.every(m => sel.includes(m)), sel.join(", "))}>Valider</button>}</>}
      {mode === "vf" && <><p className="claim">{tf}</p>{!r && <div className="two"><button onClick={() => say(tf === c.a, tf === c.a ? tf! : tf!)}>Vrai</button><button onClick={() => say(tf !== c.a, tf === c.a ? "« Faux », alors que c'était vrai" : "")}>Faux</button></div>}</>}
      {mode === "ecrit" && !r && <form onSubmit={e => { e.preventDefault(); say(sameAnswer(txt, c), txt.trim()); }}><label htmlFor="w">Ta réponse</label><input id="w" autoFocus autoComplete="off" autoCapitalize="off" spellCheck={false} value={txt} onChange={e => setTxt(e.target.value)} /><div className="row"><button className="primary" disabled={!txt.trim()}>Vérifier</button><button type="button" className="ghost" onClick={() => say(false, "")}>Je ne sais pas</button></div></form>}
      {mode === "flash" && <div className={"flip" + (flip ? " on" : "")}><button className="face front" aria-hidden={flip} tabIndex={flip ? -1 : 0} onClick={() => { setMs(Date.now() - t0.current); setFlip(true); feel("tap"); }}><img src={`cards/${c.struct}.webp`} alt="" /><span>Réponds de mémoire, puis retourne la carte</span></button><div className="face back" aria-hidden={!flip}>{flip && <><h3>{c.a}</h3><p>{c.why}</p>{c.tip && <p className="tip"><Lightbulb size={18} aria-hidden /> <span>{c.tip}</span></p>}<button className="link" onClick={() => set3(true)}><Box size={18} aria-hidden /> Voir en 3D</button></>}</div></div>}
      {r && <Lesson c={c} r={r} kind={kind} setKind={setKind} on3d={() => set3(true)} />}
      <div className="row end"><button className="ghost small" onClick={() => setRep(true)}><Flag size={16} aria-hidden /> Signaler</button></div>
      <div ref={foot} className="foot">
        {r && <>{!r.ok && mode === "ecrit" && r.chosen && <button onClick={() => next(Rating.Hard, true)}>Ma réponse était équivalente</button>}{r.ok && mode !== "ecrit" && mode !== "touche" && <button onClick={() => next(Rating.Again, false, "Réponse devinée")}>J'ai deviné</button>}<button className="primary" autoFocus onClick={() => next(r.ok ? Rating.Good : Rating.Again, r.ok, r.chosen)}>Continuer</button></>}
        {mode === "flash" && flip && <div className="rate" role="group" aria-label="Comment était-ce ?">{(["À revoir", "Difficile", "Bien", "Facile"] as const).map((t, k) => <button key={t} className={"r" + k} onClick={() => { feel(k ? "ok" : "no"); next((k + 1) as Grade, k > 0, "", false); }}><b>{t}</b><small>{delay(pv[k])}</small></button>)}</div>}
      </div></main>
    {m3 && <See3D ins={c.skill === "insertion"} id={c.struct} onClose={() => set3(false)} />}{rep && <Report c={c} onClose={() => setRep(false)} />}
    {quit && <Sheet title="Quitter la séance ?" onClose={() => setQuit(false)}><p>Tes {plural(sum.n, "réponse")} sont déjà enregistrées.</p><div className="row"><button className="primary" onClick={() => setQuit(false)}>Continuer la séance</button><button onClick={onEnd}>Quitter</button></div></Sheet>}</div>;
}
/* ---------- Défi Chrono ---------- */
export function Chrono({ onEnd }: { onEnd: () => void }) {
  const s = useS(), pool = useMemo(() => Object.values(BY_ID).filter(c => !c.visual && !c.multi && c.a.length < 55 && c.d.every(d => d.length < 65)), []);
  const draw = (p?: Card) => { const l = pool.filter(c => c !== p), c = l[Math.floor(Math.random() * l.length)]; return { c, o: options(c) }; };
  const [q, setQ] = useState(draw), [left, setLeft] = useState(60), [pt, setPt] = useState(0), [st, setSt] = useState(0), [ch, setCh] = useState<string | null>(null), [n, setN] = useState(0), t0 = useRef(Date.now()), rec = useRef(get().chrono), over = left <= 0;
  useEffect(() => { if (over || ch) return; const t = setInterval(() => setLeft(l => l - 1), 1000); return () => clearInterval(t); }, [over, ch]);
  useEffect(() => { if (over) { act(s => { s.chrono = Math.max(s.chrono, pt); if (n) s.sessions.push(Date.now()); }); feel("gold"); } }, [over]);
  const go = () => { setQ(draw(q.c)); setCh(null); t0.current = Date.now(); };
  if (over) return <div className="page narrow end"><p className="muted">Défi Chrono</p><h1>{pt > rec.current ? "Nouveau record." : "Temps écoulé."}</h1><p className="huge">{pt}</p><p>{plural(n, "réponse")} en 60 secondes. Record : {Math.max(rec.current, pt)}.</p><div className="row"><button className="primary" onClick={() => { rec.current = get().chrono; setLeft(60); setPt(0); setSt(0); setN(0); go(); }}>Rejouer</button><button onClick={onEnd}>Terminer</button></div></div>;
  return <div className="play"><header><button className="ghost" onClick={onEnd}>Quitter</button><Bar v={left / 60} c={left < 11 ? "var(--red)" : undefined} /><span className="num">{left} s</span></header><main className="narrow"><p className="meta"><span>Score {pt}</span><span>Série ×{(1 + Math.min(1.5, st * 0.25)).toString().replace(".", ",")}</span></p><h1 className="q">{q.c.q}</h1>
    <Choices opts={q.o} good={[q.c.a]} chosen={ch ? [ch] : undefined} on={o => { const ok = o === q.c.a; setCh(o); setN(n + 1); feel(ok ? "ok" : "no"); act(s => { answer(s, { id: q.c.id, m: "chrono", ok, ms: Date.now() - t0.current, obs: true, g: ok ? Rating.Good : Rating.Again, chosen: o }); }); if (ok) { setSt(st + 1); setPt(pt + Math.round(10 * (1 + Math.min(1.5, (st + 1) * 0.25)))); setTimeout(go, 380); } else setSt(0); }} />
    {ch && ch !== q.c.a && <div className="lesson ko" role="status"><p>{q.c.why}</p><small className="muted">Le chrono est en pause.</small></div>}<div className="foot">{ch && ch !== q.c.a && <button className="primary" autoFocus onClick={go}>Continuer</button>}</div></main></div>;
}
