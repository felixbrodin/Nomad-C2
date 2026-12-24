// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { parseGpx } from "./gpx";
import { courseDeg, distanceNm, formatDuration, loadRoutes, routeLengthNm } from "./route";

const gpx = (body: string) => `<?xml version="1.0"?><gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;

describe("route maths", () => {
  const a = { lat: 59, lon: 18 }, north = { lat: 60, lon: 18 };
  it("measures a degree of latitude as about 60 nm", () => {
    expect(distanceNm(a, north)).toBeCloseTo(60, 0);
    expect(routeLengthNm([a, north, a])).toBeCloseTo(120, 0);
  });
  it("gives true courses", () => {
    expect(courseDeg(a, north)).toBeCloseTo(0);
    expect(courseDeg(north, a)).toBeCloseTo(180);
    expect(courseDeg(a, { lat: 59, lon: 18.01 })).toBeCloseTo(90, 1);
  });
  it("writes times", () => {
    expect(formatDuration(0.5)).toBe("30 min");
    expect(formatDuration(2.0833)).toBe("2 h 05 min");
  });
});

describe("GPX import", () => {
  it("reads routes and keeps every point", () => {
    const r = parseGpx(gpx('<rte><name> Sandhamn </name><rtept lat="59.1" lon="18.1"/><rtept lat="59.2" lon="18.2"/><rtept lat="59.3" lon="18.3"/></rte>'), "file");
    expect(r).toHaveLength(1);
    expect(r[0].name).toBe("Sandhamn");
    expect(r[0].points).toHaveLength(3);
  });
  it("keeps track segments apart and uses the file name", () => {
    const seg = '<trkseg><trkpt lat="59" lon="18"/><trkpt lat="59.1" lon="18"/></trkseg>';
    const r = parseGpx(gpx(`<trk>${seg}${seg}</trk>`), "tur");
    expect(r.map((x) => x.name)).toEqual(["tur", "tur"]);
  });
  it("refuses bad files", () => {
    expect(() => parseGpx("hello", "x")).toThrow("Not a GPX file");
    expect(() => parseGpx(gpx('<wpt lat="59" lon="18"/>'), "x")).toThrow("No route or track");
    expect(() => parseGpx(gpx('<rte><rtept lat="59" lon="18"/><rtept lat="abc" lon="18"/></rte>'), "x")).toThrow("damaged");
  });
});

describe("stored routes", () => {
  it("drops damaged entries", () => {
    const good = { id: "1", name: "A", points: [{ lat: 59, lon: 18 }, { lat: 60, lon: 18 }] };
    expect(loadRoutes(JSON.stringify([good, { id: "2", name: "B", points: [] }, null]))).toEqual([good]);
    expect(loadRoutes("{")).toEqual([]);
  });
});
