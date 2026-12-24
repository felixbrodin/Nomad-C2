/* Every chart source is defined here. To change chart supplier, edit this file only. */
export interface ChartLayer {
  id: string;
  name: string;
  tiles: string[];
  attribution: string;
  maxzoom: number;
  bounds?: [number, number, number, number]; // west, south, east, north
  base?: boolean;       // always on, drawn first
  visible?: boolean;    // initial state for switchable layers
  icon?: "buoy" | "chart";
}

export const CHART_LAYERS: ChartLayer[] = [
  {
    id: "base",
    name: "Map",
    base: true,
    tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
    attribution: "© OpenStreetMap contributors",
    maxzoom: 19,
  },
  {
    id: "kartverket",
    name: "Norwegian sea chart",
    tiles: ["https://cache.kartverket.no/v1/wmts/1.0.0/sjokartraster/default/webmercator/{z}/{y}/{x}.png"],
    attribution: "© Kartverket (not for navigation)",
    maxzoom: 18,
    bounds: [2, 57.5, 33, 72],
    visible: false,
    icon: "chart",
  },
  {
    id: "seamarks",
    name: "Sea marks",
    tiles: ["https://tiles.openseamap.org/seamark/{z}/{x}/{y}.png"],
    attribution: "© OpenSeaMap",
    maxzoom: 18,
    visible: true,
    icon: "buoy",
  },
];

/* Start view before the first position fix. */
export const START_VIEW = { center: [14, 60.5] as [number, number], zoom: 4.6 };
