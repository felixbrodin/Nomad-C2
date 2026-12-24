import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import "./style.css";
import { initRoutes, ROUTE_LAYERS, ROUTE_SOURCE } from "./routes-ui";
import { CHART_LAYERS, START_VIEW } from "./config/charts";
import { BOAT_LIMITS, DEFAULT_BOAT, type Boat } from "./config/boat";
import { formatPosition, loadBoat, msToKnots, positionCaption, requiredClearance, requiredDepth, stepBoat } from "./nav";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

const icon = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;
const ICONS: Record<string, string> = {
  buoy: "M12 3v5M9 8h6l2 9H7zM4 20c2-1.500 3 1.500 5 0s3 1.500 5 0 3 1.500 6 0",
  chart: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  follow: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2v4M12 18v4M2 12h4M18 12h4",
  courseup: "M12 3l6 17-6-4-6 4z",
  night: "M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z",
  zoomin: "M12 5v14M5 12h14",
  zoomout: "M5 12h14",
};

/* Touch screens have no hover: a tapped tool says what it did. */
let toastTimer = 0;
function toast(text: string, action?: { label: string; run: () => void }) {
  const t = $("toast");
  t.textContent = text;
  if (action) {
    const b = document.createElement("button");
    b.textContent = action.label;
    b.onclick = () => { t.classList.remove("show", "acts"); action.run(); };
    t.append(b);
  }
  t.classList.toggle("acts", !!action);
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => t.classList.remove("show", "acts"), action ? 7000 : 2500);
}
const onOff = (name: string, on: boolean) => toast(`${name} ${on ? "on" : "off"}`);

/* Map */
const map = new maplibregl.Map({
  container: "map",
  center: START_VIEW.center,
  zoom: START_VIEW.zoom,
  attributionControl: false,
  pitchWithRotate: false,
  hash: true,
  style: {
    version: 8,
    sources: {
      ...Object.fromEntries(CHART_LAYERS.map((l) => [l.id, {
        type: "raster" as const, tiles: l.tiles, tileSize: 256, maxzoom: l.maxzoom,
        attribution: l.attribution, ...(l.bounds ? { bounds: l.bounds } : {}),
      }])),
      route: ROUTE_SOURCE,
    },
    layers: [
      ...CHART_LAYERS.map((l) => ({
        id: l.id, type: "raster" as const, source: l.id,
        layout: { visibility: l.base || l.visible ? "visible" as const : "none" as const },
      })),
      ...ROUTE_LAYERS,
    ],
  },
});
map.addControl(new maplibregl.AttributionControl({ compact: true }), "bottom-left");
map.addControl(new maplibregl.ScaleControl({ unit: "nautical", maxWidth: 120 }), "bottom-right");

for (const layer of CHART_LAYERS.filter((l) => !l.base)) {
  const b = document.createElement("button");
  b.dataset.tip = layer.name;
  b.setAttribute("aria-label", layer.name);
  b.innerHTML = icon(ICONS[layer.icon ?? "chart"]);
  b.classList.toggle("on", !!layer.visible);
  b.onclick = () => {
    const on = b.classList.toggle("on");
    map.setLayoutProperty(layer.id, "visibility", on ? "visible" : "none");
    onOff(layer.name, on);
  };
  $("layers").append(b);
}
for (const id of ["follow", "courseup", "night", "zoomin", "zoomout"]) $(id).innerHTML = icon(ICONS[id]);

/* Own position */
const boatEl = document.createElement("div");
boatEl.className = "boatmark nocourse";
boatEl.innerHTML = `<svg viewBox="0 0 32 32"><path d="M16 3l9 25-9-6-9 6z"/><circle cx="16" cy="16" r="7"/></svg>`;
const marker = new maplibregl.Marker({ element: boatEl, rotationAlignment: "map" });

let follow = true;
let courseUp = false;
let fix: { lngLat: [number, number]; course: number | null } | null = null;

function recentre() {
  if (!fix || !follow) return;
  map.easeTo({
    center: fix.lngLat,
    zoom: Math.max(map.getZoom(), 12),
    bearing: courseUp && fix.course !== null ? fix.course : 0,
    duration: 500,
  });
}

function setFollow(on: boolean) {
  follow = on;
  $("follow").classList.toggle("on", on);
  if (on) { recentre(); keepAwake(); }
}

async function keepAwake() {
  try { await navigator.wakeLock?.request("screen"); } catch { /* not allowed: the screen may sleep */ }
}
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && follow) keepAwake();
});

function noPosition(title: string, detail: string) {
  $("course").classList.remove("position");
  $("course").textContent = title;
  $("position").textContent = detail;
  $("sog").textContent = "–";
  boatEl.classList.add("stale");
}

let lastFix = 0;
if ("geolocation" in navigator) {
  navigator.geolocation.watchPosition(
    ({ coords }) => {
      lastFix = Date.now();
      const course = coords.heading !== null && Number.isFinite(coords.heading) && (coords.speed ?? 0) > 0.5
        ? coords.heading : null;
      fix = { lngLat: [coords.longitude, coords.latitude], course };
      boatEl.classList.remove("stale");
      boatEl.classList.toggle("nocourse", course === null);
      marker.setLngLat(fix.lngLat).setRotation(course ?? 0).addTo(map);
      $("sog").textContent = coords.speed === null ? "–" : msToKnots(coords.speed).toFixed(1);
      const caption = positionCaption(coords.latitude, coords.longitude, course, coords.accuracy);
      $("course").textContent = caption.title;
      $("course").classList.toggle("position", caption.isPosition);
      $("position").textContent = caption.detail;
      recentre();
    },
    (err) => noPosition("No position", err.code === err.PERMISSION_DENIED ? "Allow location access" : "Searching for satellites"),
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 },
  );
  setInterval(() => {
    if (lastFix && Date.now() - lastFix > 30000) noPosition("Position lost", "Showing the last known position");
  }, 5000);
} else {
  noPosition("No position", "This device has no location service");
}

/* Tools */
$("follow").classList.add("on");
$("follow").onclick = () => { setFollow(!follow); onOff("Follow boat", follow); };
$("courseup").onclick = () => {
  courseUp = $("courseup").classList.toggle("on");
  onOff("Course up", courseUp);
  if (courseUp) setFollow(true);
  else map.easeTo({ bearing: 0 });
};
$("night").onclick = () => {
  const on = $("night").classList.toggle("on");
  document.body.classList.toggle("night", on);
  onOff("Night", on);
};
$("zoomin").onclick = () => map.zoomIn();
$("zoomout").onclick = () => map.zoomOut();
map.on("dragstart", () => setFollow(false));

/* Computer view: position under the mouse pointer. */
map.on("mousemove", (e) => { $("cursor").textContent = `Pointer ${formatPosition(e.lngLat.lat, e.lngLat.wrap().lng)}`; });
map.on("mouseout", () => { $("cursor").textContent = ""; });

/* Stored boat: the routes use its cruising speed. */
let boat = loadBoat(read());

/* Screens */
function show(screen: string) {
  document.body.dataset.screen = screen;
  if (screen === "routes") routes.render(); // the cruising speed may have changed
  document.querySelectorAll("#nav button").forEach((b) =>
    b.classList.toggle("on", (b as HTMLElement).dataset.go === screen));
}
const routes = initRoutes({ map, show, toast, stopFollow: () => setFollow(false), speed: () => boat.cruiseSpeed });
document.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => { b.onclick = () => show(b.dataset.go!); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") show("chart"); });

/* Boat sheet */
const KEY = "nomad.boat";
const LABELS: Record<keyof typeof BOAT_LIMITS, [string, string]> = {
  draft: ["Draft", "m"],
  depthMargin: ["Depth margin", "m"],
  airHeight: ["Height above water", "m"],
  heightMargin: ["Height margin", "m"],
  cruiseSpeed: ["Cruising speed", "kn"],
};

function read(): string | null { try { return localStorage.getItem(KEY); } catch { return null; } }
function save(b: Boat) { try { localStorage.setItem(KEY, JSON.stringify(b)); } catch { /* private mode */ } }


function renderBoat() {
  $("boatname").textContent = boat.name;
  $("fields").replaceChildren(...(Object.keys(LABELS) as (keyof typeof BOAT_LIMITS)[]).map((key) => {
    const [label, unit] = LABELS[key];
    const [min, max, step] = BOAT_LIMITS[key];
    const field = document.createElement("div");
    field.className = "field";
    field.innerHTML = `<div><span>${label}</span><output></output></div>
      <div class="adjust">
        <button type="button" aria-label="${label}: less">−</button>
        <input type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}">
        <button type="button" aria-label="${label}: more">+</button>
      </div>`;
    const out = field.querySelector("output")!;
    const input = field.querySelector("input")!;
    const [less, more] = Array.from(field.querySelectorAll("button"));
    const set = (v: number) => {
      boat[key] = v;
      input.value = String(v);
      out.textContent = `${v.toFixed(1)} ${unit}`;
      paintLimits();
    };
    input.oninput = () => { set(Number(input.value)); save(boat); };
    less.onclick = () => { set(stepBoat(boat[key], -1, BOAT_LIMITS[key])); save(boat); };
    more.onclick = () => { set(stepBoat(boat[key], 1, BOAT_LIMITS[key])); save(boat); };
    set(boat[key]);
    return field;
  }));
  paintLimits();
}
function paintLimits() {
  $("needdepth").textContent = `${requiredDepth(boat).toFixed(1)} m`;
  $("needheight").textContent = `${requiredClearance(boat).toFixed(1)} m`;
}
$("defaults").onclick = () => { boat = { ...DEFAULT_BOAT }; save(boat); renderBoat(); };
renderBoat();

if (import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js");
