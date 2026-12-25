import { createEmptyCard, fsrs, Rating, type Card as FCard, type Grade } from "ts-fsrs";
// FSRS (bibliothèque ts-fsrs). Rétention visée 90 % ; 94 % à l'approche d'un examen.
const make = (r: number) => fsrs({ request_retention: r, maximum_interval: 365, enable_fuzz: false });
const std = make(0.9), exam = make(0.94);
export type Srs = Omit<FCard, "due" | "last_review"> & { due: number; last_review?: number };
export { Rating };
export type { Grade };
const engine = (daysToExam: number | null) => (daysToExam !== null && daysToExam >= 0 && daysToExam <= 14 ? exam : std);
const thaw = (c?: Srs, now = Date.now()): FCard => c ? { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined } as FCard : createEmptyCard(new Date(now));
const freeze = (c: FCard): Srs => ({ ...c, due: +c.due, last_review: c.last_review ? +c.last_review : undefined }) as Srs;
export function review(c: Srs | undefined, g: Grade, now = Date.now(), dte: number | null = null): Srs {
  const n = freeze(engine(dte).next(thaw(c, now), new Date(now), g).card);
  // Jamais d'échéance au-delà de la veille de l'examen.
  if (dte !== null && dte > 1) n.due = Math.min(n.due, now + (dte - 1) * 864e5);
  return n;
}
export const preview = (c: Srs | undefined, now = Date.now(), dte: number | null = null) => ([Rating.Again, Rating.Hard, Rating.Good, Rating.Easy] as Grade[]).map(g => review(c, g, now, dte).due - now);
export const recall = (c: Srs | undefined, now = Date.now()) => !c || !c.last_review ? 0 : std.get_retrievability(thaw(c, now), new Date(now), false) as number;
export function delay(ms: number) {
  const m = ms / 6e4; if (m < 60) return `${Math.max(1, Math.round(m))} min`;
  if (m < 1440) return `${Math.round(m / 60)} h`; const d = Math.round(m / 1440);
  return d < 31 ? `${d} j` : `${Math.round(d / 30.4)} mois`;
}
