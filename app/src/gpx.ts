/* GPX 1.0/1.1 import. The line is never simplified: cutting a corner could cut across a shoal. */
import { validPoint, type Point } from "./route";

export const MAX_POINTS = 20000;

export interface Imported { name: string; points: Point[] }

const children = (el: Element, name: string) => Array.from(el.children).filter((c) => c.localName === name);

export function parseGpx(text: string, fallbackName: string): Imported[] {
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const root = doc.documentElement;
  if (!root || root.localName !== "gpx" || doc.getElementsByTagName("parsererror").length) {
    throw new Error("Not a GPX file");
  }
  const found: Imported[] = [];
  let total = 0;
  const add = (el: Element, elements: Element[]) => {
    const points = elements.map((p) => ({
      lat: Number.parseFloat(p.getAttribute("lat") ?? ""),
      lon: Number.parseFloat(p.getAttribute("lon") ?? ""),
    }));
    if (points.length < 2) return;
    // Dropping a bad point would silently change the route, so refuse the file instead.
    if (!points.every(validPoint)) throw new Error("The file has a damaged position");
    total += points.length;
    if (total > MAX_POINTS) throw new Error("The file has too many points");
    const name = children(el, "name")[0]?.textContent?.trim();
    found.push({ name: (name || fallbackName).slice(0, 60), points });
  };
  for (const rte of children(root, "rte")) add(rte, children(rte, "rtept"));
  // Each track segment is kept apart: joining them would draw a leg nobody sailed.
  for (const trk of children(root, "trk")) {
    for (const seg of children(trk, "trkseg")) add(trk, children(seg, "trkpt"));
  }
  if (!found.length) throw new Error("No route or track in the file");
  return found;
}
