/* Routes: plain data and calculations, no screen code. */
export interface Point { lat: number; lon: number }
export interface Route { id: string; name: string; points: Point[] }

const RAD = Math.PI / 180;
const EARTH_NM = 3440.065;

export const validPoint = (p: Point) =>
  Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180;

/* Great-circle distance in nautical miles. */
export function distanceNm(a: Point, b: Point): number {
  const h = Math.sin(((b.lat - a.lat) * RAD) / 2) ** 2 +
    Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(((b.lon - a.lon) * RAD) / 2) ** 2;
  return 2 * EARTH_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/* Initial true course from a to b, 0–360. */
export function courseDeg(a: Point, b: Point): number {
  const dLon = (b.lon - a.lon) * RAD;
  const y = Math.sin(dLon) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos(dLon);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}

export const routeLengthNm = (points: Point[]) =>
  points.slice(1).reduce((sum, p, i) => sum + distanceNm(points[i], p), 0);

export function formatDuration(hours: number): string {
  const minutes = Math.round(hours * 60);
  return minutes < 60 ? `${minutes} min` : `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")} min`;
}

/* Stored routes may be old or damaged: keep only complete ones. */
export function loadRoutes(json: string | null): Route[] {
  try {
    const stored: unknown = JSON.parse(json ?? "[]");
    if (!Array.isArray(stored)) return [];
    return stored.filter((r): r is Route =>
      typeof r?.id === "string" && typeof r.name === "string" &&
      Array.isArray(r.points) && r.points.length >= 2 && r.points.every((p: Point) => p && validPoint(p)));
  } catch {
    return [];
  }
}
