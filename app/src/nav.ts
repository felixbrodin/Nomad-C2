import { BOAT_LIMITS, DEFAULT_BOAT, type Boat } from "./config/boat";

export const msToKnots = (ms: number) => ms * 1.943844;

export const requiredDepth = (b: Boat) => b.draft + b.depthMargin;
export const requiredClearance = (b: Boat) => b.airHeight + b.heightMargin;

/* 59.3293, 18.0686 -> 59°19.758′N 018°04.116′E */
export function formatPosition(lat: number, lon: number): string {
  const part = (v: number, width: number, pos: string, neg: string) => {
    const total = Math.round(Math.abs(v) * 60000); // thousandths of a minute
    const deg = Math.floor(total / 60000);
    const min = (total - deg * 60000) / 1000;
    return `${String(deg).padStart(width, "0")}°${min.toFixed(3).padStart(6, "0")}′${v < 0 ? neg : pos}`;
  };
  return `${part(lat, 2, "N", "S")} ${part(lon, 3, "E", "W")}`;
}

export const formatCourse = (deg: number) => `${String(Math.round(deg) % 360).padStart(3, "0")}°`;

/* What the bottom of the chart says: the course when moving, the position when not. */
export function positionCaption(lat: number, lon: number, course: number | null, accuracy: number) {
  const position = formatPosition(lat, lon);
  const within = `±${Math.round(accuracy)} m`;
  return course === null
    ? { title: position, detail: `Accuracy ${within}`, isPosition: true }
    : { title: `Course ${formatCourse(course)}`, detail: `${position} · ${within}`, isPosition: false };
}

/* One press of minus or plus: stays on the step grid and inside the limits. */
export function stepBoat(value: number, direction: 1 | -1, [min, max, step]: [number, number, number]) {
  const next = (Math.round(value / step) + direction) * step;
  return Math.min(max, Math.max(min, Number(next.toFixed(2))));
}

/* Stored boat data may be old or damaged: keep only finite numbers inside the limits. */
export function loadBoat(json: string | null): Boat {
  const boat = { ...DEFAULT_BOAT };
  try {
    const stored = JSON.parse(json ?? "{}") ?? {};
    for (const key of Object.keys(BOAT_LIMITS) as (keyof typeof BOAT_LIMITS)[]) {
      const v = stored[key];
      const [min, max] = BOAT_LIMITS[key];
      if (typeof v === "number" && Number.isFinite(v)) boat[key] = Math.min(max, Math.max(min, v));
    }
  } catch {
    /* unreadable: use the defaults */
  }
  return boat;
}
