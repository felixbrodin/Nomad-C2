export interface Boat {
  name: string;
  draft: number;        // m
  depthMargin: number;  // m
  airHeight: number;    // m above the waterline
  heightMargin: number; // m
  cruiseSpeed: number;  // kn
}

export const DEFAULT_BOAT: Boat = {
  name: "Laurin 32",
  draft: 1.8,
  depthMargin: 0.5,
  airHeight: 17.2,
  heightMargin: 1.0,
  cruiseSpeed: 5,
};

export const BOAT_LIMITS: Record<Exclude<keyof Boat, "name">, [number, number, number]> = {
  draft: [0.5, 3, 0.1],
  depthMargin: [0, 3, 0.1],
  airHeight: [5, 25, 0.1],
  heightMargin: [0, 3, 0.1],
  cruiseSpeed: [2, 9, 0.5],
};
