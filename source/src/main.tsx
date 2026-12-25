import "@fontsource-variable/manrope/index.css";
import "./styles.css";
import { createRoot } from "react-dom/client";
import { App } from "./ui/App";
import { boot } from "./ui/kit";
const h = document.documentElement; h.dataset.host = h.dataset.theme || "";
boot().then(() => createRoot(document.getElementById("app")!).render(<App />)).catch(e => { document.getElementById("app")!.textContent = "KineCards n'a pas pu démarrer. Recharge la page. Détail : " + e; });
if (import.meta.env.PROD && "serviceWorker" in navigator && location.protocol === "https:" && !/claudeusercontent|claude\.ai/.test(location.host) || location.hostname === "localhost" && import.meta.env.PROD) navigator.serviceWorker?.register("sw.js").catch(() => {});
navigator.storage?.persist?.().catch(() => {});
