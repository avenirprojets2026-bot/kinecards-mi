import fs from "node:fs"; import path from "node:path"; import { createHash } from "node:crypto";
const D = "dist", files = fs.readdirSync(D, { recursive: true }).map(f => f.replaceAll(path.sep, "/")).filter(f => fs.statSync(path.join(D, f)).isFile() && !/^sw\.js$|\.map$/.test(f)).sort(), h = createHash("sha256"); files.forEach(f => h.update(f).update(fs.readFileSync(path.join(D, f)))); const v = h.digest("hex").slice(0, 10);
fs.writeFileSync(D + "/sw.js", `const V="kinecards-${v}",F=${JSON.stringify(["./", ...files.filter(f => f !== "index.html" && !/woff2$/.test(f) || /latin-wght/.test(f))])};
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(V).then(c=>c.addAll(F)))});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith("kinecards-")&&x!==V).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
const put=(r,q)=>{if(r.ok){const c=r.clone();caches.open(V).then(x=>x.put(q,c))}return r};
// Page : réseau d'abord, pour recevoir les mises à jour. Fichiers : cache d'abord, car leur nom change à chaque version.
self.addEventListener("fetch",e=>{const q=e.request;if(q.method!=="GET"||new URL(q.url).origin!==location.origin)return;
e.respondWith(q.mode==="navigate"?fetch(q).then(r=>put(r,"./")).catch(()=>caches.match("./")):caches.match(q).then(r=>r||fetch(q).then(r=>put(r,q))))});
`); console.log("sw", v, files.length, "fichiers", Math.round(files.reduce((t, f) => t + fs.statSync(path.join(D, f)).size, 0) / 1024), "Ko");
