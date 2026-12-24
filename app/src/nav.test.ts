import { describe, expect, it } from "vitest";
import { DEFAULT_BOAT } from "./config/boat";
import { formatCourse, formatPosition, loadBoat, msToKnots, positionCaption, requiredClearance, requiredDepth, stepBoat } from "./nav";

describe("boat limits", () => {
  it("adds the margins", () => {
    expect(requiredDepth(DEFAULT_BOAT)).toBeCloseTo(2.3);
    expect(requiredClearance(DEFAULT_BOAT)).toBeCloseTo(18.2);
  });
  it("falls back to defaults and clamps stored values", () => {
    expect(loadBoat(null)).toEqual(DEFAULT_BOAT);
    expect(loadBoat("not json")).toEqual(DEFAULT_BOAT);
    expect(loadBoat("null")).toEqual(DEFAULT_BOAT);
    expect(loadBoat('{"draft": 99, "airHeight": "x"}')).toEqual({ ...DEFAULT_BOAT, draft: 3 });
  });
});

describe("formatting", () => {
  it("writes positions in degrees and minutes", () => {
    expect(formatPosition(59.3293, 18.0686)).toBe("59°19.758′N 018°04.116′E");
    expect(formatPosition(-0.5, -0.5)).toBe("00°30.000′S 000°30.000′W");
  });
  it("never shows 60 minutes or 360 degrees", () => {
    expect(formatPosition(59.999999, 10)).toBe("60°00.000′N 010°00.000′E");
    expect(formatCourse(359.7)).toBe("000°");
  });
  it("converts speed", () => expect(msToKnots(1)).toBeCloseTo(1.944, 3));
});

describe("caption and steps", () => {
  it("shows the position when there is no course", () => {
    expect(positionCaption(59.5, 18.5, null, 8.4)).toEqual({ title: "59°30.000′N 018°30.000′E", detail: "Accuracy ±8 m", isPosition: true });
    expect(positionCaption(59.5, 18.5, 90, 8).title).toBe("Course 090°");
  });
  it("steps without rounding drift and stops at the limits", () => {
    expect(stepBoat(1.8, 1, [0.5, 3, 0.1])).toBe(1.9);
    expect(stepBoat(1.8, -1, [0.5, 3, 0.1])).toBe(1.7);
    expect(stepBoat(3, 1, [0.5, 3, 0.1])).toBe(3);
    expect(stepBoat(5, 1, [2, 9, 0.5])).toBe(5.5);
  });
});
