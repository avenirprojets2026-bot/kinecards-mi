import { useEffect, useRef, useState } from "react";
import type { Viewer } from "../three/viewer";
import { get, still } from "./kit";
/** Charge le moteur 3D à la demande ; affiche une illustration si WebGL est indisponible. */
export function Stage({ setup, className = "", controls = true, fallback, k = "" }: { setup: (v: Viewer) => void | (() => void); className?: string; controls?: boolean; fallback?: string; k?: string }) {
  const el = useRef<HTMLDivElement>(null), vr = useRef<Viewer | null>(null), clean = useRef<void | (() => void)>(undefined), su = useRef(setup); su.current = setup;
  const [st, set] = useState<number | "ok" | "no">(0);
  useEffect(() => { let off = false; (async () => { try { const m = await import("../three/viewer"); if (!m.hasGL()) throw 0; if (off) return; const v = new m.Viewer(el.current!, { eco: get().settings.eco, motion: !still(), controls }); vr.current = v; await v.init(r => !off && set(r)); if (off) return; clean.current = su.current(v); set("ok"); } catch { if (!off) set("no"); } })(); return () => { off = true; clean.current?.(); vr.current?.dispose(); vr.current = null; }; }, []);
  useEffect(() => { if (st === "ok" && vr.current && k) { clean.current?.(); clean.current = su.current(vr.current); } }, [k]);
  return <div className={"stage " + className} ref={el} role="img" aria-label="Modèle anatomique 3D du membre inférieur droit">{st !== "ok" && <div className="wait">{st === "no" ? <>{fallback && <img src={`cards/${fallback}.webp`} alt="" />}<p>La 3D n'est pas disponible sur cet appareil. Les questions restent accessibles avec les illustrations.</p></> : <p>Chargement du modèle… {typeof st === "number" && st > 0 ? Math.round(st * 100) + " %" : ""}</p>}</div>}</div>;
}
