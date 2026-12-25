import { useEffect, useState } from "react";
import { Bone, Dumbbell, GraduationCap, House, Layers2 } from "lucide-react";
import { BY_ID } from "../data/cards";
import { build, modesFor, shuffle, type Filter, type Item } from "../engine/learn";
import { tick } from "../engine/game";
import { act, get, Mark, useS } from "./kit";
import { Atlas } from "./Atlas"; import { Collection } from "./Collection"; import { Exams, Result, Running } from "./Exams"; import { Home, Welcome } from "./Home"; import { Mystery } from "./Mystery"; import { Profile } from "./Profile"; import { Chrono, Session } from "./Session"; import { Binder, Errors, Train } from "./Train";
export type Route = { p: "home" | "train" | "exam" | "coll" | "profil" | "chrono" | "classeur" | "erreurs" | "examen" } | { p: "atlas"; id?: string } | { p: "seance"; f: Filter; title: string } | { p: "cartes"; ids: string[]; title: string } | { p: "mystere"; lvl: number } | { p: "bilan"; id: number };
export type Go = (r: Route) => void;
const TABS = [["home", "Accueil", House], ["atlas", "Atlas 3D", Bone], ["train", "Entraînement", Dumbbell], ["exam", "Examens", GraduationCap], ["coll", "Collection", Layers2]] as const, PARENT: Record<string, string> = { classeur: "train", erreurs: "train", bilan: "exam", profil: "home" };
const FULL = ["seance", "cartes", "mystere", "chrono", "examen"], gl = (() => { try { return !!document.createElement("canvas").getContext("webgl2"); } catch { return false; } })();
export function App() {
  const s = useS(), [r, set] = useState<Route>(() => { const h = location.hash.slice(1); return TABS.some(t => t[0] === h) ? { p: h } as Route : { p: "home" }; }), [items, setI] = useState<Item[]>([]), [k, setK] = useState(0);
  const go: Go = x => { if (x.p === "seance") setI(build(get(), { ...x.f, gl })); if (x.p === "cartes") setI(shuffle(x.ids.map(i => BY_ID[i]).filter(c => c && modesFor(c, gl).length)).map(card => { const m = modesFor(card, gl).filter(m => m !== "flash"); return { card, mode: m[Math.floor(Math.random() * m.length)] }; })); setK(k + 1); set(x); try { const h = TABS.some(t => t[0] === x.p) ? "#" + x.p : " "; if (h !== " " && location.hash !== h) location.hash = h; } catch {} scrollTo(0, 0); };
  useEffect(() => { const h = () => { const x = location.hash.slice(1) || "home"; if (TABS.some(t => t[0] === x)) set(c => c.p === x ? c : { p: x } as Route); }; addEventListener("hashchange", h); const t = setInterval(() => { const b = get(), was = b.boosters; tick(b); if (b.boosters !== was) act(() => {}); }, 30000); return () => { removeEventListener("hashchange", h); clearInterval(t); }; }, []);
  useEffect(() => { if (!s.profile.ready) set({ p: "home" }); }, [s.profile.ready]);
  if (!s.profile.ready) return <Welcome />;
  if (FULL.includes(r.p)) return r.p === "seance" || r.p === "cartes" ? <Session key={k} items={items} title={r.title} onEnd={() => go({ p: "home" })} onAgain={() => go(r)} /> : r.p === "mystere" ? <Mystery key={k} lvl={r.lvl} onEnd={() => go({ p: "train" })} /> : r.p === "chrono" ? <Chrono key={k} onEnd={() => go({ p: "train" })} /> : <Running go={go} />;
  const cur = PARENT[r.p] || r.p;
  return <div className={"shell at-" + r.p}><nav aria-label="Navigation principale"><span className="logo"><Mark /> KineCards</span>{TABS.map(([p, t, I]) => <button key={p} aria-current={cur === p ? "page" : undefined} onClick={() => go({ p } as Route)}><I size={22} strokeWidth={cur === p ? 2.4 : 1.8} aria-hidden /><span>{t}</span></button>)}</nav><main key={r.p}>{r.p === "home" ? <Home go={go} /> : r.p === "atlas" ? <Atlas key={k} go={go} start={r.id} /> : r.p === "train" ? <Train go={go} /> : r.p === "exam" ? <Exams go={go} /> : r.p === "coll" ? <Collection go={go} /> : r.p === "profil" ? <Profile go={go} /> : r.p === "classeur" ? <Binder go={go} /> : r.p === "erreurs" ? <Errors go={go} /> : r.p === "bilan" ? <Result id={r.id} go={go} /> : null}</main></div>;
}
