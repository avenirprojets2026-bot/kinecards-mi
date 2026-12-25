import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { acceleratedRaycast, MeshBVH } from "three-mesh-bvh";
import { S, THIN, type Layer } from "../data/structures";
let cache: Promise<Map<string, { g: T.BufferGeometry; p: T.Vector3; s: number }>> | null = null;
const part = (file: string, onp?: (r: number) => void) => new Promise<[string, { g: T.BufferGeometry; p: T.Vector3; s: number }][]>((ok, no) => new GLTFLoader().load(new URL("models/" + file, document.baseURI).href, gl => {
  const out: [string, any][] = []; gl.scene.updateMatrixWorld(true);
  gl.scene.traverse(o => { const x = o as T.Mesh; if (!x.isMesh) return;
    const src = x.geometry.getAttribute("position"), pos = new Float32Array(src.count * 3); for (let i = 0; i < src.count; i++) { pos[i * 3] = src.getX(i); pos[i * 3 + 1] = src.getY(i); pos[i * 3 + 2] = src.getZ(i); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.BufferAttribute(pos, 3)); g.setIndex(x.geometry.index); g.computeVertexNormals();
    // Nerfs et vaisseaux sont épaissis (0,9 et 0,4 mm) pour rester lisibles sur un téléphone.
    const id = x.name || x.parent!.name, lay = S[id]?.layer, fat = lay === "nerf" ? 0.009 : lay === "artere" || lay === "veine" ? 0.004 : 0; if (fat) { const n = g.getAttribute("normal"), k = fat / x.getWorldScale(new T.Vector3()).x; for (let i = 0; i < src.count; i++) { pos[i * 3] += n.getX(i) * k; pos[i * 3 + 1] += n.getY(i) * k; pos[i * 3 + 2] += n.getZ(i) * k; } }
    g.computeBoundingSphere(); (g as any).boundsTree = new MeshBVH(g);
    out.push([x.name || x.parent!.name, { g, p: x.getWorldPosition(new T.Vector3()), s: x.getWorldScale(new T.Vector3()).x }]); });
  ok(out);
}, e => e.total && onp?.(e.loaded / e.total), no));
/** Os et muscles sont indispensables ; si le fichier des nerfs et vaisseaux manque, l'atlas fonctionne sans lui. */
export const loadModel = (onp?: (r: number) => void) => cache ||= Promise.all([part("membre-inferieur.glb", onp), part("nerfs-vaisseaux.glb").catch(() => []), part("insertions-ligaments.glb").catch(() => [])]).then(([a, b, c]) => new Map([...a, ...b, ...c]), e => { cache = null; throw e; });
const COL: Record<Layer, number> = { crete: 0xff9f43, zone: 0xff5252, os: 0xf0e4cf, lien: 0xdcd3bd, sup: 0xd2505f, prof: 0xa93a4e, nerf: 0xffce4a, artere: 0xff2b22, veine: 0x3f7df0 };
const lay = (id: string): Layer => id[1] === "-" ? "zone" : S[id].layer;
const LIP: Record<string, number> = { crete_externe: 0xff7b3a, crete_intermediaire: 0xffd23f, crete_interne: 0x2fd9a8 };
/** Origines en rouge, terminaisons en bleu, avec une nuance par muscle pour distinguer deux zones voisines. */
const tone = (id: string) => { let h = 0; for (const c of id.slice(2)) h = (h * 31 + c.charCodeAt(0)) >>> 0; const k = (h % 5) / 4; return new T.Color().setHSL(id[0] === "o" ? 0.95 + k * 0.05 : 0.56 + k * 0.08, 0.86, 0.45 + ((h >> 3) % 4) * 0.055).getHex(); };
const base = (id: string) => lay(id) === "zone" ? tone(id) : LIP[id] ?? COL[S[id].layer];
export const VIEWS = { ant: ["Antérieure", 0, 0], post: ["Postérieure", Math.PI, 0], med: ["Médiale", Math.PI / 2, 0], lat: ["Latérale", -Math.PI / 2, 0], sup: ["Supérieure", 0, 1.45], inf: ["Inférieure", 0, -1.45] } as Record<string, [string, number, number]>;
export type ViewId = keyof typeof VIEWS;
export class Viewer {
  scene = new T.Scene(); cam = new T.PerspectiveCamera(32, 1, 0.1, 200); r: T.WebGLRenderer; ctl: OrbitControls; mesh = new Map<string, T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>>();
  hidden = new Set<string>(); layers = new Set<Layer>(["os", "lien", "prof", "sup", ...THIN]); only: Set<string> | null = null; sel: string | null = null; ghost = 0; zones = new Set<string>(); fade = new Map<string, number>(); minSpan = 0; tint: ((id: string) => number | null) | null = null; accent = 0x00d4c7;
  spin = false; dead = false; onPick?: (id: string | null) => void; onLabel?: (x: number, y: number, on: boolean) => void;
  private need = true; private raf = 0; private ro: ResizeObserver; private ray = Object.assign(new T.Raycaster(), { firstHitOnly: true }); private fly: { a: T.Spherical; b: T.Spherical; ta: T.Vector3; tb: T.Vector3; t: number } | null = null; private down = [0, 0, 0]; private motion: boolean;
  constructor(public el: HTMLElement, o: { eco?: boolean; motion?: boolean; controls?: boolean } = {}) {
    this.motion = o.motion !== false; this.r = new T.WebGLRenderer({ antialias: !o.eco, alpha: true, powerPreference: o.eco ? "low-power" : "default" });
    this.r.setPixelRatio(Math.min(devicePixelRatio, o.eco ? 1 : 2)); this.r.toneMapping = T.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.12; el.append(this.r.domElement); this.r.domElement.style.cssText = "display:block;width:100%;height:100%;touch-action:none";
    this.scene.add(new T.HemisphereLight(0xdfeaff, 0x3a2a30, 1.5)); const k = new T.DirectionalLight(0xfff3e0, 2.6), f = new T.DirectionalLight(0x7fd8ff, 0.9); k.position.set(-4, 6, 8); f.position.set(6, 1, -7); this.cam.add(k, f); this.scene.add(this.cam);
    this.ctl = new OrbitControls(this.cam, this.r.domElement); Object.assign(this.ctl, { enableDamping: true, dampingFactor: 0.09, minDistance: 1.2, maxDistance: 42, rotateSpeed: 0.8, enabled: o.controls !== false });
    if (o.controls === false) this.r.domElement.style.touchAction = "pan-y";
    this.ctl.addEventListener("change", () => this.need = true); this.ctl.addEventListener("start", () => { this.fly = null; this.spin = false; });
    const c = this.r.domElement; c.addEventListener("pointerdown", e => this.down = [e.clientX, e.clientY, Date.now()]);
    c.addEventListener("pointerup", e => { if (this.onPick && Math.hypot(e.clientX - this.down[0], e.clientY - this.down[1]) < 8 && Date.now() - this.down[2] < 600) { const b = c.getBoundingClientRect(); this.onPick(this.touch(e.clientX - b.left, e.clientY - b.top, b.width, b.height)); } });
    c.addEventListener("webglcontextlost", e => { e.preventDefault(); this.dead = true; }); 
    this.ro = new ResizeObserver(() => this.size()); this.ro.observe(el); this.size(); this.loop();
  }
  async init(onp?: (r: number) => void) {
    const m = await loadModel(onp); if (this.dead) return this;
    for (const [id, x] of m) { if (!S[id] && id[1] !== "-") continue; const flat = lay(id) === "zone" || lay(id) === "crete", me = new T.Mesh(x.g, new T.MeshStandardMaterial({ color: base(id), roughness: S[id]?.layer === "os" || flat ? 0.62 : 0.48, metalness: 0.02, side: flat ? T.DoubleSide : T.FrontSide, polygonOffset: flat, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); me.raycast = acceleratedRaycast; me.position.copy(x.p); me.scale.setScalar(x.s); me.name = id; me.updateMatrixWorld(); this.scene.add(me); this.mesh.set(id, me); }
    this.apply(); return this;
  }
  size() { const w = this.el.clientWidth || 1, h = this.el.clientHeight || 1; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.need = true; }
  visible(id: string) { return id[1] === "-" ? this.zones.has(id) : !this.hidden.has(id) && (this.only ? this.only.has(id) : this.layers.has(S[id].layer)); }
  apply() {
    for (const [id, m] of this.mesh) {
      const on = this.visible(id), s = id === this.sel, hi = THIN.includes(lay(id)) ? 0xff5fd2 : this.accent, t = S[id] ? this.tint?.(id) : null, fd = this.fade.get(id), g = !s && this.sel && this.ghost > 0; m.visible = on;
      m.material.color.setHex(s ? hi : t ?? base(id)); m.material.emissive.setHex(s ? hi : 0); m.material.emissiveIntensity = s ? (hi === this.accent ? 0.22 : 0.6) : 0;
      const tr = !!g || fd !== undefined; if (m.material.transparent !== tr) { m.material.transparent = tr; m.material.needsUpdate = true; } m.material.opacity = fd ?? (g ? 1 - this.ghost : 1); m.material.depthWrite = fd === undefined && (!g || this.ghost < 0.5); m.renderOrder = tr ? 1 : 0;
    } this.need = true;
  }
  pick(x: number, y: number) { this.ray.setFromCamera(new T.Vector2(x, y), this.cam); const h = this.ray.intersectObjects([...this.mesh.values()].filter(m => m.visible && !this.fade.has(m.name)), false)[0]; return h ? h.object.name : null; }
  /** Un nerf ou un vaisseau est plus fin que le doigt : on accepte 9 px d'écart. */
  touch(x: number, y: number, w: number, h: number) { const at = (a: number, b: number) => this.pick(a / w * 2 - 1, 1 - b / h * 2), c = at(x, y); if (c && THIN.includes(lay(c))) return c; for (const r of [4, 9]) for (let i = 0; i < 8; i++) { const p = at(x + r * Math.cos(i * Math.PI / 4), y + r * Math.sin(i * Math.PI / 4)); if (p && THIN.includes(lay(p))) return p; } return c; }
  box(ids: string[]) { const b = new T.Box3(); ids.forEach(i => { const m = this.mesh.get(i); if (m) b.expandByObject(m); }); return b; }
  /** Cadre les structures, vues sous un azimut et une élévation donnés. */
  frame(ids: string[], az = 0, el = 0, zoom = 1, now = false) {
    const b = this.box(ids); if (b.isEmpty()) return; const c = b.getCenter(new T.Vector3()), s = b.getSize(new T.Vector3()).max(new T.Vector3(this.minSpan, this.minSpan, this.minSpan)), f = Math.tan(this.cam.fov * Math.PI / 360), w = Math.abs(Math.cos(az)) * s.x + Math.abs(Math.sin(az)) * s.z, h = Math.abs(Math.cos(el)) * s.y + Math.abs(Math.sin(el)) * Math.max(s.x, s.z);
    const d = Math.max(h / 2 / f, w / 2 / f / this.cam.aspect) * 1.12 / zoom + Math.max(s.x, s.z) / 2, to = new T.Spherical(d, Math.PI / 2 - el, az);
    if (now || !this.motion) { this.ctl.target.copy(c); this.cam.position.setFromSpherical(to).add(c); this.ctl.update(); this.fly = null; }
    else { const a = new T.Spherical().setFromVector3(this.cam.position.clone().sub(this.ctl.target)); let dt = to.theta - a.theta; dt = ((dt + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI; to.theta = a.theta + dt; this.fly = { a, b: to, ta: this.ctl.target.clone(), tb: c, t: 0 }; } this.need = true;
  }
  /** Part de la cible réellement visible depuis la caméra actuelle (0 à 1). */
  seen(id: string, n = 24) { const m = this.mesh.get(id); if (!m) return 0; const p = m.geometry.getAttribute("position"), v = new T.Vector3(); this.cam.updateMatrixWorld(); let ok = 0; for (let i = 0; i < n; i++) { v.fromBufferAttribute(p as T.BufferAttribute, Math.floor((i + 0.5) / n * p.count)).applyMatrix4(m.matrixWorld).project(this.cam); if (Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98 && this.pick(v.x, v.y) === id) ok++; } return ok / n; }
  /** Surface apparente d'une zone plaquée sur l'os : nulle si elle est cachée ou vue par la tranche. */
  facing(id: string, n = 40) {
    const m = this.mesh.get(id); if (!m) return 0; const g = m.geometry, p = g.getAttribute("position") as T.BufferAttribute, ix = g.index, tri = (ix ? ix.count : p.count) / 3, step = Math.max(1, tri / n); this.cam.updateMatrixWorld(); let sum = 0;
    const q = [0, 1, 2].map(() => new T.Vector3());
    for (let i = 0; i < tri; i += step) { const f = Math.floor(i) * 3; q.forEach((v, j) => v.fromBufferAttribute(p, ix ? ix.getX(f + j) : f + j).applyMatrix4(m.matrixWorld).project(this.cam)); const x = (q[0].x + q[1].x + q[2].x) / 3, y = (q[0].y + q[1].y + q[2].y) / 3, ar = ((q[1].x - q[0].x) * (q[2].y - q[0].y) - (q[2].x - q[0].x) * (q[1].y - q[0].y)) / 2; if (ar > 0 && Math.abs(x) < 0.95 && Math.abs(y) < 0.95 && this.pick(x, y) === id) sum += ar * step; } return sum;
  }
  /** Orientation tirée au sort parmi celles où la cible est visible : l'angle de départ ne trahit donc pas la réponse. */
  randomView(target: string, around: string[], rnd = Math.random) {
    const c: [number, number, number][] = [], zone = /^[ot]-/.test(target); for (let i = 0; i < (zone ? 32 : 16); i++) { const az = i / 16 * Math.PI * 2 + rnd() * 0.3, el = zone ? (i < 16 ? 0.35 : -0.35) + (rnd() - 0.5) * 0.4 : (rnd() - 0.4) * 0.7; this.frame(around, az, el, 1, true); c.push([az, el, zone ? this.facing(target) : this.seen(target)]); }
    const max = Math.max(...c.map(x => x[2])), good = c.filter(x => zone ? x[2] >= max * 0.7 : x[2] >= Math.max(0.08, max * 0.45)), v = (good.length ? good : c)[Math.floor(rnd() * (good.length || c.length))]; this.frame(around, v[0], v[1], 1, true); return max;
  }
  /** Meilleur angle pour voir une structure : part de l'angle préféré, tourne seulement si elle est cachée. */
  bestView(id: string, az: number, el: number, zoom: number, now = false) {
    const pos = this.cam.position.clone(), tg = this.ctl.target.clone(); const thin = THIN.includes(lay(id)); let best = az, top = -1; for (const d of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, Math.PI]) { this.frame([id], az + d, el, zoom, true); const v = this.seen(id, 20); if (v > top + (thin ? 0.04 : 0.12)) { top = v; best = az + d; } if (top > (thin ? 0.8 : 0.45)) break; }
    if (!now) { this.cam.position.copy(pos); this.ctl.target.copy(tg); this.ctl.update(); } this.frame([id], best, el, zoom, now); return best;
  }
  private loop = () => {
    if (this.dead) return; this.raf = requestAnimationFrame(this.loop); if (!this.el.isConnected || document.hidden) return;
    if (this.fly) { const f = this.fly; f.t = Math.min(1, f.t + 1 / 38); const e = 1 - Math.pow(1 - f.t, 3), sp = new T.Spherical(T.MathUtils.lerp(f.a.radius, f.b.radius, e), T.MathUtils.lerp(f.a.phi, f.b.phi, e), T.MathUtils.lerp(f.a.theta, f.b.theta, e)).makeSafe(); this.ctl.target.lerpVectors(f.ta, f.tb, e); this.cam.position.setFromSpherical(sp).add(this.ctl.target); this.need = true; if (f.t >= 1) this.fly = null; }
    if (this.spin && this.motion && !this.fly) { const o = this.cam.position.clone().sub(this.ctl.target).applyAxisAngle(new T.Vector3(0, 1, 0), 0.0035); this.cam.position.copy(this.ctl.target).add(o); this.need = true; }
    this.ctl.update(); if (!this.need) return; this.need = false; this.r.render(this.scene, this.cam);
    if (this.onLabel) { const m = this.sel && this.mesh.get(this.sel); if (m && m.visible) { const v = this.box([this.sel!]).getCenter(new T.Vector3()).project(this.cam); this.onLabel((v.x + 1) / 2 * this.el.clientWidth, (1 - v.y) / 2 * this.el.clientHeight, v.z < 1); } else this.onLabel(0, 0, false); }
  };
  redraw() { this.need = true; }
  shot() { this.r.render(this.scene, this.cam); return this.r.domElement.toDataURL("image/webp", 0.86); }
  dispose() { this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect(); this.ctl.dispose(); this.mesh.forEach(m => m.material.dispose()); this.r.dispose(); this.r.forceContextLoss(); this.r.domElement.remove(); }
}
export const hasGL = (() => { let r: boolean | null = null; return () => { if (r === null) try { const c = document.createElement("canvas"); r = !!c.getContext("webgl2"); } catch { r = false; } return r; }; })();
