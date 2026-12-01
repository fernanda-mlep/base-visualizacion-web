/* === CONFIGURACIÓN TERRITORIAL === */
const CENTROS = {
  Chile: { coords: [-33.036583, -71.630583], zoom: 16 },      // 33°02'11.7"S 71°37'50.1"W
  Argentina: { coords: [-34.600687, -58.385172], zoom: 16 }   // Plaza Lavalle, Buenos Aires
};

const HITOS = {
  Chile: [
    { nombre: "Plaza Sotomayor", coords: [-33.0384, -71.6295] },
    { nombre: "Plaza Echaurren", coords: [-33.0352, -71.6317] },
    { nombre: "Barrio Puerto", coords: [-33.0366, -71.6306] }
  ],
  Argentina: [
    { nombre: "Plaza Lavalle", coords: [-34.6007, -58.3852] },
    { nombre: "Teatro Colón", coords: [-34.6011, -58.3831] },
    { nombre: "Palacio de Tribunales", coords: [-34.6019, -58.3867] }
  ]
};

// Coordenadas de calles mencionadas en Comparativa_Chile_Argentina_categorizada_v3.xlsx
const CALLES = {
  Chile: [
    ["echaurren", [-33.0352, -71.6317]],
    ["sotomayor", [-33.0384, -71.6295]],
    ["cochrane", [-33.0376, -71.6288]],
    ["serrano", [-33.0369, -71.6310]],
    ["prat", [-33.0392, -71.6277]],
    ["blanco", [-33.0373, -71.6274]],
    ["errázuriz", [-33.0367, -71.6267]],
    ["errazúriz", [-33.0367, -71.6267]],
    ["clave", [-33.0358, -71.6324]],
    ["goñi", [-33.0347, -71.6312]],
    ["muñoz", [-33.0349, -71.6315]],
    ["muños", [-33.0349, -71.6315]]
  ],
  Argentina: [
    ["talcahuano", [-34.6007, -58.3860]],
    ["libertad", [-34.6007, -58.3842]],
    ["tucumán", [-34.6006, -58.3851]],
    ["tucuman", [-34.6006, -58.3851]],
    ["viamonte", [-34.5996, -58.3851]],
    ["lavalle", [-34.6019, -58.3852]],
    ["córdoba", [-34.5986, -58.3851]],
    ["cordoba", [-34.5986, -58.3851]],
    ["corrientes", [-34.6033, -58.3851]],
    ["cerrito", [-34.6007, -58.3826]],
    ["uruguay", [-34.6007, -58.3872]]
  ]
};

const HORAS = [10, 11, 12, 13, 14, 15, 16, 17];
const EMOJIS_DIF = { 1: "😌", 2: "🙂", 3: "😐", 4: "😟", 5: "😣" };

/* === ESTADO GLOBAL === */
const estado = {
  datos: [],
  pais: "ambos",
  hora: null,         // null = las 8 horas activas
  dificultad: null,   // null = niveles 1 a 5 activos
  mostrarUsuarios: true,
  mostrarHitos: true,
  seleccionadoId: null
};

const mapas = {};
const capasUsuarios = {};
const capasHitos = {};

/* === INICIO === */
document.addEventListener("DOMContentLoaded", async () => {
  observarSecciones();
  iniciarMapas();
  enlazarControles();

  try {
    estado.datos = await cargarDatos();
    render();
  } catch (err) {
    document.getElementById("contador-datos").textContent =
      "No se encontró data/encuestas.json ni el archivo Excel en data/.";
    console.error(err);
  }
});

/* === CABECERA REACTIVA (BOLD + SUBRAYADO EN SECCIÓN ACTIVA) === */
function observarSecciones() {
  const enlaces = document.querySelectorAll(".cabecera .nav-link[data-section]");
  const activar = (id) => {
    enlaces.forEach((a) => a.classList.toggle("activo", a.dataset.section === id));
  };

  activar("inicio");

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) activar(e.target.id);
      });
    },
    { threshold: 0.55 }
  );

  document.querySelectorAll(".slide").forEach((s) => observer.observe(s));
}

/* === CARGA DESDE JSON O EXCEL === */
async function cargarDatos() {
  try {
    const res = await fetch("data/encuestas.json");
    if (res.ok) return normalizarRegistros(await res.json());
  } catch (_) {}

  const resXlsx = await fetch("data/Comparativa_Chile_Argentina_categorizada_v3.xlsx");
  if (!resXlsx.ok) throw new Error("Sin fuente de datos");
  const buffer = await resXlsx.arrayBuffer();
  const wb = XLSX.read(buffer, { type: "array" });
  const hoja = wb.Sheets[wb.SheetNames[0]];
  const filas = XLSX.utils.sheet_to_json(hoja, { defval: "" });
  return normalizarRegistros(filas);
}

function normalizarRegistros(filas) {
  return filas.map((r, i) => {
    const pais = String(r["País"] || "").trim();
    const horaRaw = String(r["Hora"] || "").trim();
    const horaNum = parseInt(horaRaw.slice(0, 2), 10);
    const dif = Number(r["Dificultad percibida"]) || 3;
    const nombreRaw = String(r["Nombre usuario"] || "").trim();
    const nombre = !nombreRaw || nombreRaw.toLowerCase() === "sin especificar"
      ? `Persona encuestada #${i + 1}`
      : nombreRaw;
    const edad = String(r["Rango etario"] || "No especificado").trim() || "No especificado";
    const opinion = String(
      r["Comentarios extra"] || r["Opinión textual (original)"] || r["Otro aspecto"] || ""
    ).trim();
    const emocion = String(r["Emociones percibidas"] || "No declarada").trim();
    const lugarTexto = `${r["Lugares con mayor dificultad"] || ""} ${r["Lugares con menor dificultad"] || ""}`.toLowerCase();

    return {
      id: i,
      pais,
      horaTexto: horaRaw || "—",
      horaBloque: Number.isNaN(horaNum) ? null : horaNum,
      dia: String(r["Día"] || "").trim(),
      nombre,
      edad,
      dificultad: dif,
      emoji: EMOJIS_DIF[dif] || "😐",
      emocion,
      opinion: opinion || "Sin comentarios adicionales registrados.",
      movilidad: String(r["Movilidad normalizada"] || "Ninguna").trim(),
      coords: asignarCoordenadas(pais, lugarTexto, i)
    };
  });
}

function asignarCoordenadas(pais, textoLugar, idx) {
  const base = CENTROS[pais]?.coords || CENTROS.Chile.coords;
  const tabla = CALLES[pais] || [];
  let coord = base;

  for (const [clave, punto] of tabla) {
    if (textoLugar.includes(clave)) {
      coord = punto;
      break;
    }
  }

  // Pequeña dispersión determinística para evitar superposición exacta de emojis
  const angulo = (idx * 137.5 * Math.PI) / 180;
  const radio = 0.00018 + (idx % 4) * 0.00009;
  return [
    coord[0] + Math.sin(angulo) * radio,
    coord[1] + Math.cos(angulo) * radio
  ];
}

/* === MAPAS LEAFLET === */
function iniciarMapas() {
  const tiles = "https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png";

  ["Chile", "Argentina"].forEach((pais) => {
    const elId = pais === "Chile" ? "mapa-chile" : "mapa-argentina";
    const mapa = L.map(elId, { zoomControl: true, scrollWheelZoom: false })
      .setView(CENTROS[pais].coords, CENTROS[pais].zoom);

    L.tileLayer(tiles, {
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 19
    }).addTo(mapa);

    mapas[pais] = mapa;
    capasHitos[pais] = L.layerGroup().addTo(mapa);
    capasUsuarios[pais] = L.layerGroup().addTo(mapa);

    HITOS[pais].forEach((h) => {
      L.circleMarker(h.coords, {
        radius: 5,
        color: "#486e6b",
        weight: 1.5,
        fillColor: "#e6f2f0",
        fillOpacity: 0.9
      })
        .bindTooltip(h.nombre, { direction: "top" })
        .addTo(capasHitos[pais]);
    });
  });
}

/* === EVENTOS DE INTERFAZ === */
function enlazarControles() {
  // Selector de país (Ambos / Chile / Argentina)
  document.querySelectorAll(".opcion-btn[data-pais]").forEach((btn) => {
    btn.addEventListener("click", () => {
      estado.pais = btn.dataset.pais;
      document.querySelectorAll(".opcion-btn").forEach((b) =>
        b.classList.toggle("activo", b === btn)
      );
      document.getElementById("contenedor-mapas").dataset.vista = estado.pais;
      render();
      setTimeout(() => Object.values(mapas).forEach((m) => m.invalidateSize()), 120);
    });
  });

  // Capas
  document.getElementById("capa-usuarios").addEventListener("change", (e) => {
    estado.mostrarUsuarios = e.target.checked;
    renderMarcadores(filtrarDatos());
  });

  document.getElementById("capa-referencias").addEventListener("change", (e) => {
    estado.mostrarHitos = e.target.checked;
    ["Chile", "Argentina"].forEach((pais) => {
      if (estado.mostrarHitos) capasHitos[pais].addTo(mapas[pais]);
      else mapas[pais].removeLayer(capasHitos[pais]);
    });
  });

  // Limpiar filtro de dificultad
  document.getElementById("btn-limpiar-dif").addEventListener("click", () => {
    estado.dificultad = null;
    render();
  });
}

/* === FILTRADO Y RENDERIZADO === */
function filtrarDatos(ignorarDificultad = false, ignorarHora = false) {
  return estado.datos.filter((d) => {
    if (estado.pais !== "ambos" && d.pais !== estado.pais) return false;
    if (!ignorarHora && estado.hora !== null && d.horaBloque !== estado.hora) return false;
    if (!ignorarDificultad && estado.dificultad !== null && d.dificultad !== estado.dificultad) return false;
    return true;
  });
}

function render() {
  const activos = filtrarDatos();
  renderBarraHoras();
  renderTablaDificultad();
  renderMarcadores(activos);

  const labelPais = estado.pais === "ambos" ? "Chile y Argentina" : estado.pais;
  const labelHora = estado.hora !== null ? ` · ${estado.hora}:00` : " · 10:00–17:00";
  document.getElementById("contador-datos").textContent =
    `${activos.length} de ${estado.datos.length} encuestas (${labelPais}${labelHora})`;

  // Si el usuario seleccionado quedó fuera del filtro, limpiar ficha
  if (estado.seleccionadoId !== null && !activos.some((d) => d.id === estado.seleccionadoId)) {
    estado.seleccionadoId = null;
    renderFicha(null);
  }
}

function renderBarraHoras() {
  const baseHora = filtrarDatos(false, true);
  const cont = document.getElementById("barra-horas");
  cont.innerHTML = HORAS.map((h) => {
    const n = baseHora.filter((d) => d.horaBloque === h).length;
    const activo = estado.hora === h ? "activo" : "";
    return `
      <button type="button" class="hora-btn ${activo}" data-hora="${h}">
        <span>${h}:00</span>
        <small>${n}</small>
      </button>`;
  }).join("");

  cont.querySelectorAll(".hora-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const h = Number(btn.dataset.hora);
      estado.hora = estado.hora === h ? null : h;
      render();
    });
  });
}

function renderTablaDificultad() {
  const baseDif = filtrarDatos(true, false);
  const total = baseDif.length || 1;
  const cont = document.getElementById("tabla-dificultad");

  document.getElementById("btn-limpiar-dif").hidden = estado.dificultad === null;

  cont.innerHTML = [1, 2, 3, 4, 5].map((nivel) => {
    const n = baseDif.filter((d) => d.dificultad === nivel).length;
    const pct = Math.round((n / total) * 100);
    const activo = estado.dificultad === nivel ? "activo" : "";
    return `
      <button type="button" class="dif-fila ${activo}" data-dif="${nivel}">
        <span>${EMOJIS_DIF[nivel]}</span>
        <span>${nivel}</span>
        <span class="dif-barra-track"><span class="dif-barra-fill" style="width:${pct}%"></span></span>
        <span class="dif-cuenta">${n}</span>
      </button>`;
  }).join("");

  cont.querySelectorAll(".dif-fila").forEach((btn) => {
    btn.addEventListener("click", () => {
      const nivel = Number(btn.dataset.dif);
      estado.dificultad = estado.dificultad === nivel ? null : nivel;
      render();
    });
  });
}

function renderMarcadores(lista) {
  ["Chile", "Argentina"].forEach((pais) => capasUsuarios[pais].clearLayers());
  if (!estado.mostrarUsuarios) return;

  lista.forEach((d) => {
    const capa = capasUsuarios[d.pais];
    if (!capa) return;

    const sel = d.id === estado.seleccionadoId ? "seleccionado" : "";
    const icono = L.divIcon({
      className: "",
      html: `<div class="emoji-marker ${sel}" title="${d.nombre} (${d.horaTexto})">${d.emoji}</div>`,
      iconSize: [30, 30],
      iconAnchor: [15, 15]
    });

    const marker = L.marker(d.coords, { icon: icono }).addTo(capa);
    marker.on("click", () => {
      estado.seleccionadoId = d.id;
      renderFicha(d);
      renderMarcadores(lista);
    });
  });
}

function renderFicha(d) {
  const ficha = document.getElementById("ficha-usuario");
  if (!d) {
    ficha.innerHTML = `
      <div class="ficha-vacia">
        Toca un rostro en cualquiera de los mapas para ver su reacción, edad, nombre y comentarios.
      </div>`;
    return;
  }

  ficha.innerHTML = `
    <div class="ficha-grid">
      <div class="ficha-emoji" aria-hidden="true">${d.emoji}</div>
      <div class="ficha-identidad">
        <h3>${d.nombre}</h3>
        <p>${d.edad} · ${d.pais}</p>
        <p>Dificultad ${d.dificultad}/5 · ${d.horaTexto}</p>
      </div>
      <div class="ficha-opinion">
        <blockquote>“${d.opinion}”</blockquote>
        <div class="ficha-meta">
          <span><strong>Emoción:</strong> ${d.emocion}</span>
          <span><strong>Movilidad:</strong> ${d.movilidad}</span>
          ${d.dia ? `<span><strong>Día:</strong> ${d.dia}</span>` : ""}
        </div>
      </div>
    </div>`;
}