/* The Routes sheet, the route on the chart and drawing by tapping. */
import maplibregl, { type GeoJSONSource, type Map as ChartMap } from "maplibre-gl";
import { parseGpx } from "./gpx";
import { formatCourse } from "./nav";
import { courseDeg, distanceNm, formatDuration, loadRoutes, routeLengthNm, type Point, type Route } from "./route";

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const KEY = "nomad.routes";
const MAX_FILE = 5_000_000;
const MAX_LEGS = 60;

interface Host {
  map: ChartMap;
  speed: () => number;
  show: (screen: string) => void;
  stopFollow: () => void;
  toast: (text: string, action?: { label: string; run: () => void }) => void;
}

/* Put these in the map style so the route is there from the first frame. */
export const ROUTE_SOURCE = { type: "geojson" as const, data: { type: "FeatureCollection" as const, features: [] } };
export const ROUTE_LAYERS = [
  { id: "route-casing", type: "line" as const, source: "route", filter: ["==", ["geometry-type"], "LineString"] as ["==", ["geometry-type"], string],
    paint: { "line-color": "#0b0b0a", "line-width": 6 }, layout: { "line-cap": "round" as const, "line-join": "round" as const } },
  { id: "route-line", type: "line" as const, source: "route", filter: ["==", ["geometry-type"], "LineString"] as ["==", ["geometry-type"], string],
    paint: { "line-color": "#ffb838", "line-width": 3 }, layout: { "line-cap": "round" as const, "line-join": "round" as const } },
  { id: "route-points", type: "circle" as const, source: "route", filter: ["==", ["geometry-type"], "Point"] as ["==", ["geometry-type"], string],
    paint: { "circle-radius": ["match", ["get", "kind"], "mid", 4, 7] as ["match", ["get", "kind"], string, number, number],
      "circle-color": ["match", ["get", "kind"], "start", "#86d9c4", "end", "#ff6f59", "#ffb838"] as ["match", ["get", "kind"], string, string, string, string, string],
      "circle-stroke-color": "#0b0b0a", "circle-stroke-width": 2 } },
];

export function initRoutes(host: Host) {
  const { map } = host;
  let routes = loadRoutes(read());
  let shown: string | null = null;
  let draft: Point[] | null = null;

  function read() { try { return localStorage.getItem(KEY); } catch { return null; } }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(routes)); }
    catch { host.toast("Could not save on this device"); }
  }
  const newId = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

  function draw(points: Point[]) {
    const coords = points.map((p) => [p.lon, p.lat]);
    (map.getSource("route") as GeoJSONSource | undefined)?.setData({
      type: "FeatureCollection",
      features: [
        ...(coords.length > 1 ? [{ type: "Feature" as const, properties: {}, geometry: { type: "LineString" as const, coordinates: coords } }] : []),
        ...coords.map((c, i) => ({ type: "Feature" as const,
          properties: { kind: i === 0 ? "start" : i === coords.length - 1 ? "end" : "mid" },
          geometry: { type: "Point" as const, coordinates: c } })),
      ],
    });
  }

  function fit(points: Point[]) {
    const box = points.reduce((b, p) => b.extend([p.lon, p.lat]), new maplibregl.LngLatBounds());
    host.stopFollow();
    const narrow = window.innerWidth <= 700;
    // Leave room for the sheet, so the whole route stays visible beside or above it.
    const padding = narrow
      ? { top: 110, left: 30, right: 30, bottom: Math.round(window.innerHeight * 0.55) }
      : { top: 100, left: 60, right: Math.min(520, window.innerWidth * 0.6), bottom: 80 };
    map.fitBounds(box, { padding, maxZoom: 15, duration: 600 });
  }

  const current = () => routes.find((r) => r.id === shown);

  function summary(points: Point[]) {
    const nm = routeLengthNm(points);
    return `${nm.toFixed(1)} nm · ${formatDuration(nm / host.speed())}`;
  }

  function el(tag: string, className: string, text = "") {
    const e = document.createElement(tag);
    e.className = className;
    e.textContent = text;
    return e;
  }
  function button(label: string, run: () => void, className = "ghost") {
    const b = el("button", className, label) as HTMLButtonElement;
    b.type = "button";
    b.onclick = run;
    return b;
  }

  function details(route: Route) {
    const box = el("div", "details");
    const name = document.createElement("input");
    name.className = "name";
    name.value = route.name;
    name.maxLength = 60;
    name.setAttribute("aria-label", "Route name");
    name.onchange = () => { route.name = name.value.trim() || route.name; save(); render(); };
    const actions = el("div", "actions");
    actions.append(
      button("Reverse", () => { route.points.reverse(); save(); draw(route.points); render(); }),
      button("Hide", () => { shown = null; draw([]); render(); }),
      button("Delete", () => remove(route)),
    );
    const legs = el("ol", "legs");
    for (let i = 1; i < route.points.length && i <= MAX_LEGS; i++) {
      const a = route.points[i - 1], b = route.points[i];
      const li = el("li", "");
      li.append(el("span", "", String(i)), el("b", "", `${formatCourse(courseDeg(a, b))} T`), el("span", "", `${distanceNm(a, b).toFixed(2)} nm`));
      legs.append(li);
    }
    box.append(name, actions, legs);
    const rest = route.points.length - 1 - MAX_LEGS;
    if (rest > 0) box.append(el("p", "note", `${rest} more legs`));
    return box;
  }

  function render() {
    $("routelist").replaceChildren(...routes.map((route) => {
      const item = el("div", "route");
      const head = button("", () => {
        shown = shown === route.id ? null : route.id;
        const r = current();
        draw(r?.points ?? []);
        if (r) fit(r.points);
        render();
      }, "head");
      head.append(el("strong", "", route.name), el("span", "", summary(route.points)));
      head.setAttribute("aria-expanded", String(shown === route.id));
      item.append(head);
      if (shown === route.id) item.append(details(route));
      return item;
    }));
    $("noroutes").hidden = routes.length > 0;
  }

  function remove(route: Route) {
    const index = routes.indexOf(route);
    routes.splice(index, 1);
    if (shown === route.id) { shown = null; draw([]); }
    save();
    render();
    host.toast(`${route.name} deleted`, { label: "Undo", run: () => { routes.splice(index, 0, route); save(); render(); } });
  }

  function open(route: Route) {
    shown = route.id;
    draw(route.points);
    host.show("routes");
    fit(route.points);
    render();
  }

  /* Import */
  const picker = $<HTMLInputElement>("gpxfile");
  $("import").onclick = () => picker.click();
  picker.onchange = async () => {
    const file = picker.files?.[0];
    picker.value = "";
    if (!file) return;
    try {
      if (file.size > MAX_FILE) throw new Error("The file is too large");
      const found = parseGpx(await file.text(), file.name.replace(/\.gpx$/i, ""));
      const added = found.map((r) => ({ id: newId(), ...r }));
      routes.unshift(...added);
      save();
      open(added[0]);
      host.toast(added.length === 1 ? `Imported ${added[0].points.length} points` : `Imported ${added.length} routes`);
    } catch (e) {
      host.toast(e instanceof Error ? e.message : "Could not read the file");
    }
  };

  /* Drawing */
  function paintDraft() {
    draw(draft ?? []);
    const n = draft?.length ?? 0;
    $("drawinfo").textContent = n === 0 ? "Tap the chart to set the start" : n === 1 ? "Tap the next point" : summary(draft!);
    $<HTMLButtonElement>("drawundo").disabled = n === 0;
    $<HTMLButtonElement>("drawsave").disabled = n < 2;
  }
  function endDraw() {
    draft = null;
    document.body.classList.remove("drawing");
    map.doubleClickZoom.enable();
    draw(current()?.points ?? []);
  }
  $("drawstart").onclick = () => {
    draft = [];
    host.show("chart");
    host.stopFollow();
    document.body.classList.add("drawing");
    map.doubleClickZoom.disable();
    paintDraft();
  };
  map.on("click", (e) => {
    if (!draft) return;
    const { lat, lng } = e.lngLat.wrap();
    draft.push({ lat, lon: lng });
    paintDraft();
  });
  $("drawundo").onclick = () => { draft?.pop(); paintDraft(); };
  $("drawcancel").onclick = () => { endDraw(); host.show("routes"); };
  $("drawsave").onclick = () => {
    if (!draft || draft.length < 2) return;
    let n = routes.length + 1;
    while (routes.some((r) => r.name === `Route ${n}`)) n++;
    const route = { id: newId(), name: `Route ${n}`, points: draft };
    routes.unshift(route);
    save();
    endDraw();
    open(route);
  };
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && draft) endDraw(); });

  render();
  return { render };
}
