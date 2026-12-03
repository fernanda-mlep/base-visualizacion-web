"use strict";

const $ = (id) => document.getElementById(id);
const escapeText = (value) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        char
      ],
  );
const normalize = (value) =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replaceAll("tucumasn", "tucuman")
    .replaceAll("munos", "munoz");
const names = {
  Chile: ["Valparaíso", "Barrio Puerto"],
  Argentina: ["Buenos Aires", "San Nicolás · Plaza Lavalle"],
};
const fields = {
  emotion: "Emoción",
  mobilityProfile: "Perfil de movilidad",
  category: "Categoría",
  day: "Día",
};
const levels = ["Muy fácil", "Fácil", "Intermedio", "Difícil", "Muy difícil"];
let level = 0,
  hours = [];
function setLevel(value) {
  level = value;
  document
    .querySelectorAll("#scale button")
    .forEach((b, i) => b.setAttribute("aria-pressed", String(i === level)));
}
$("scale").innerHTML = ["Todas", ...levels]
  .map(
    (name, i) =>
      '<button type="button" aria-label="' +
      name +
      '" title="' +
      name +
      '">' +
      (i ? face(i) : "Todas") +
      "</button>",
  )
  .join("");
document.querySelectorAll("#scale button").forEach(
  (b, i) =>
    (b.onclick = () => {
      setLevel(i === level ? 0 : i);
      filter();
    }),
);
$("hour").oninput = filter;
const map = L.map("map", {
  zoomControl: true,
  scrollWheelZoom: false,
  zoomSnap: 0.25,
  minZoom: 15,
  maxZoom: 20,
  attributionControl: true,
});
map.attributionControl.addAttribution(
  '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
);
const pins = L.layerGroup().addTo(map);
let base,
  country,
  rows = [],
  visible = [],
  active,
  markers = new Map();
function placeFor(record) {
  // Keep one reference per interview, in the order given by the participant.
  for (const field of ["difficultPlaces", "easierPlaces"]) {
    const words = normalize(record[field] || "").split(/[^a-z]+/);
    for (const word of words) {
      const place = Object.keys(anchors[country]).find(
        (key) => normalize(key) === word,
      );
      if (place) return place;
    }
  }
  return "";
}
function fieldValue(row, key) {
  return key === "hour" ? row.time.slice(0, 2) + ":00" : String(row[key] ?? "");
}
function buildFilters() {
  const container = $("filter-fields");
  container.replaceChildren();
  for (const [key, title] of Object.entries(fields)) {
    const label = document.createElement("label");
    label.textContent = title;
    const select = document.createElement("select");
    select.dataset.field = key;
    select.add(new Option("Todos", ""));
    [...new Set(rows.map((row) => fieldValue(row, key)))]
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, "es"))
      .forEach((v) => select.add(new Option(v, v)));
    select.onchange = filter;
    label.append(select);
    container.append(label);
  }
  const reset = document.createElement("button");
  reset.textContent = "Limpiar";
  reset.onclick = () => {
    container.querySelectorAll("select").forEach((s) => (s.value = ""));
    setLevel(0);
    $("hour").value = 0;
    filter();
  };
  container.append(reset);
}
function centerMap() {
  const coordinates = visible
    .filter((r) => r.place)
    .map((r) => anchors[country][r.place]);
  const bounds = L.latLngBounds(
    coordinates.length ? coordinates : Object.values(anchors[country]),
  );
  map.fitBounds(bounds, { padding: [55, 65], maxZoom: 18, animate: false });
}
function choose(record, fromMap = false) {
  active = record?.id;
  $("voices").value = active || "";
  markers.forEach((marker, id) => {
    const selected = id === active;
    marker.getElement()?.classList.toggle("selected", selected);
    marker.getElement()?.setAttribute("aria-pressed", String(selected));
    marker.setZIndexOffset(selected ? 1000 : 0);
  });
  const card = $("card");
  if (!record) {
    card.textContent = "No hay entrevistas con estos filtros.";
    return;
  }
  const r = record,
    e = escapeText;
  const aspect =
    r.otherAspect && r.otherAspect !== r.comment
      ? "<p>" + e(r.otherAspect) + "</p>"
      : "";
  card.innerHTML =
    '<div class="emotion-head">' +
    face(r.difficulty) +
    "<div><small>Emoción registrada</small><h3>" +
    e(r.emotion || "Sin registro") +
    "</h3></div></div><h4>" +
    e(r.name || "Persona entrevistada") +
    "</h4><p>" +
    e(
      [r.age === "-60" ? "Menos de 60 años" : r.age, r.mobilityProfile]
        .filter(Boolean)
        .join(" · "),
    ) +
    "</p>" +
    "<blockquote>" +
    e(r.comment || "Sin comentario textual registrado.") +
    "</blockquote>" +
    aspect +
    "<p><strong>Mayor dificultad</strong> · " +
    e(r.difficultPlaces || "Sin registro") +
    "</p><p><strong>Menor dificultad</strong> · " +
    e(r.easierPlaces || "Sin registro") +
    '</p><p class="meta">' +
    e(r.place || "Sin lugar identificado") +
    " · " +
    e(r.day) +
    " · " +
    e(r.time) +
    " · Dificultad " +
    r.difficulty +
    "/5</p>";
  card.scrollTop = 0;
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches)
    card.animate([{ opacity: 0.45 }, { opacity: 1 }], { duration: 180 });
}
function drawPins() {
  pins.clearLayers();
  markers.clear();
  const occupied = [];
  const size = map.getSize();
  const fits = (point) =>
    point.x > 17 &&
    point.x < size.x - 17 &&
    point.y > 17 &&
    point.y < size.y - 17 &&
    !(point.y < 85 && point.x < 58) &&
    !(point.y < 55 && point.x > size.x - 125);
  for (const row of visible.filter((r) => r.place)) {
    const anchor = anchors[country][row.place];
    const p = map.latLngToContainerPoint(anchor);
    let slot = p;
    // Space overlapping faces near their street while keeping controls accessible.
    const inside = p.x >= 0 && p.x <= size.x && p.y >= 0 && p.y <= size.y;
    for (
      let i = 1;
      i < 1500 &&
      ((inside && !fits(slot)) ||
        occupied.some((q) => q.distanceTo(slot) < 31));
      i++
    ) {
      const angle = i * 2.39996,
        radius = 6 * Math.sqrt(i);
      slot = p.add([Math.cos(angle) * radius, Math.sin(angle) * radius]);
    }
    occupied.push(slot);
    const pos = map.containerPointToLatLng(slot);
    const title =
      (row.name || row.id) +
      " · " +
      row.place +
      " · Dificultad " +
      row.difficulty +
      " · " +
      (row.emotion || "Sin emoción registrada");
    const marker = L.marker(pos, {
      title,
      alt: title,
      icon: L.divIcon({
        className: "map-pin",
        html: face(row.difficulty),
        iconSize: [30, 30],
        iconAnchor: [15, 15],
      }),
    }).addTo(pins);
    marker.on("click", () => choose(row, true));
    const el = marker.getElement();
    if (!el) continue;
    el.setAttribute("aria-label", title);
    el.setAttribute("aria-pressed", String(row.id === active));
    el.classList.toggle("selected", row.id === active);
    marker.setZIndexOffset(row.id === active ? 1000 : 0);
    markers.set(row.id, marker);
  }
}
function filter() {
  const selects = [...$("filter-fields").querySelectorAll("select")];
  const hour = hours[Number($("hour").value) - 1];
  const hourText = hour ? hour + ":00–" + hour + ":59" : "Todo el día";
  $("hour-label").textContent = hourText;
  $("hour").setAttribute("aria-valuetext", hourText);
  visible = rows.filter(
    (r) =>
      (!level || r.difficulty === level) &&
      (!hour || r.time.slice(0, 2) === hour) &&
      selects.every(
        (s) => !s.value || fieldValue(r, s.dataset.field) === s.value,
      ),
  );
  const options = visible.map(
    (r) =>
      new Option(
        (r.name || r.id) +
          " · " +
          r.time +
          " · " +
          (r.place || "Sin lugar identificado"),
        r.id,
      ),
  );
  $("voices").replaceChildren(...options);
  $("voices").disabled = !visible.length;
  $("count").textContent =
    visible.length +
    " de " +
    rows.length +
    " entrevistas · " +
    visible.filter((r) => r.place).length +
    " en el mapa";
  centerMap();
  drawPins();
  choose(
    visible.find((r) => r.id === active) ||
      visible.find((r) => r.place && r.name && r.comment) ||
      visible.find((r) => r.place) ||
      visible[0],
  );
}
function switchCountry(next) {
  country = next;
  active = null;
  rows = window.ENTREVISTAS.filter((r) => r.country === country).map((r) => ({
    ...r,
    name: r.name === "Sin especificar" ? "" : r.name,
    place: placeFor(r),
  }));
  document
    .querySelectorAll("[data-country]")
    .forEach((b) =>
      b.setAttribute("aria-pressed", String(b.dataset.country === country)),
    );
  [$("city").textContent, $("sector").textContent] = names[country];
  if (base) base.remove();
  map.setMaxBounds(null);
  base = L.imageOverlay("assets/" + country + ".svg", mapBounds[country], {
    alt: "Cartografía del sector",
  }).addTo(map);
  map.setMaxBounds(mapBounds[country]);
  hours = [...new Set(rows.map((r) => r.time.slice(0, 2)))].sort();
  $("hour").max = hours.length;
  $("hour").value = 0;
  setLevel(0);
  buildFilters();
  filter();
}
$("center").onclick = centerMap;
$("voices").onchange = () => {
  const row = visible.find((r) => r.id === $("voices").value);
  if (row?.place && !map.getBounds().contains(anchors[country][row.place]))
    centerMap();
  choose(row);
};
document
  .querySelectorAll("[data-country]")
  .forEach((b) => (b.onclick = () => switchCountry(b.dataset.country)));
map.on("zoomend", drawPins);
switchCountry(
  new URLSearchParams(location.search).get("pais") === "argentina"
    ? "Argentina"
    : "Chile",
);
