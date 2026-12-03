(() => {
  "use strict";

  const DATA = Array.isArray(window.ENTREVISTAS) ? window.ENTREVISTAS : [];
  const SUMMARY = window.AGREGADOS || {};
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [
    ...root.querySelectorAll(selector),
  ];

  const escapeHTML = (value) =>
    String(value ?? "").replace(
      /[&<>"']/g,
      (char) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[char],
    );

  const validText = (value) =>
    value && String(value).trim() && String(value).trim() !== "—";
  const countBy = (items, getter) => {
    const counts = new Map();
    items.forEach((item) => {
      const raw = getter(item);
      if (!validText(raw)) return;
      const key = String(raw).trim();
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"),
    );
  };
  const mean = (items) => {
    const values = items
      .map((item) => Number(item.difficulty))
      .filter(Number.isFinite);
    return values.length
      ? values.reduce((sum, value) => sum + value, 0) / values.length
      : null;
  };
  const numberES = (value, digits = 1) =>
    new Intl.NumberFormat("es-CL", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  const formatTime = (minutes) =>
    `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  const parseTime = (value) => {
    if (!value || !/^\d{1,2}:\d{2}$/.test(value)) return null;
    const [hours, minutes] = value.split(":").map(Number);
    return hours * 60 + minutes;
  };
  const byCountry = (country) =>
    DATA.filter((item) => item.country === country);

  function setTotals() {
    $$("[data-total]").forEach((node) => {
      node.textContent = String(SUMMARY.total || DATA.length);
    });
  }

  function horizontalRow(label, value, max, suffix = "") {
    const pct = max > 0 ? Math.max(0, Math.min(100, (value / max) * 100)) : 0;
    return `<div class="horizontal-row">
      <span class="horizontal-row-label">${escapeHTML(label)}</span>
      <span class="horizontal-row-track" aria-hidden="true"><span class="horizontal-row-fill" style="display:block;width:${pct.toFixed(1)}%"></span></span>
      <span class="horizontal-row-value">${escapeHTML(value)}${suffix}</span>
    </div>`;
  }

  function renderModel() {
    const compareTarget = $("#difficulty-comparison");
    if (!compareTarget) return;

    const countries = ["Chile", "Argentina"];
    const countryStats = countries.map((country) => {
      const items = byCountry(country);
      return { country, items, average: mean(items), count: items.length };
    });
    const maxAverage = Math.max(
      1,
      ...countryStats.map((item) => item.average || 0),
    );
    compareTarget.innerHTML = countryStats
      .map((item) => {
        const pct = item.average ? (item.average / 5) * 100 : 0;
        return `<div class="country-bar" data-country="${item.country}">
        <span class="country-bar-label">${item.country}</span>
        <span class="bar-track" role="img" aria-label="${item.country}: ${numberES(item.average || 0, 2)} sobre 5"><span class="bar-fill" style="display:block;width:${pct.toFixed(1)}%"></span></span>
        <span class="country-bar-value">${numberES(item.average || 0, 2)}</span>
      </div>`;
      })
      .join("");

    const allScores = [1, 2, 3, 4, 5].map(
      (score) =>
        DATA.filter((item) => Number(item.difficulty) === score).length,
    );
    const maxScore = Math.max(1, ...allScores);
    const distTarget = $("#difficulty-distribution");
    distTarget.innerHTML = allScores
      .map((value, index) => {
        const pct = (value / maxScore) * 100;
        return `<div class="difficulty-mini">${face(index + 1)}<strong>${value}</strong><span>Nivel ${index + 1}</span><span class="difficulty-mini-bar" style="display:block;margin-top:8px;height:4px;background:linear-gradient(90deg,var(--deep-mint) ${pct}%,#e7eceb ${pct}%)" aria-hidden="true"></span></div>`;
      })
      .join("");

    const ages = Object.entries(SUMMARY.ageRanges || {})
      .filter(([label]) => label !== "Sin dato")
      .sort((a, b) => b[1] - a[1]);
    $("#age-bars").innerHTML = ages
      .map(([label, value]) =>
        horizontalRow(
          label === "-60" ? "Menos de 60" : label,
          value,
          Math.max(...ages.map((entry) => entry[1])),
        ),
      )
      .join("");

    const env = Object.entries(SUMMARY.environmentMentions || {});
    $("#environment-bars").innerHTML = env
      .map(([label, value]) =>
        horizontalRow(label, value, SUMMARY.validEnvironmentResponses || 79),
      )
      .join("");

    const finding = (country) => {
      const items = byCountry(country);
      const topEmotion = countBy(items, (item) => item.emotion)[0];
      const avg = mean(items);
      const topCategory = countBy(items, (item) => item.category).find(
        ([name]) => name !== "Sin dato",
      );
      const pieces = [`Dificultad media: ${numberES(avg || 0, 2)} / 5.`];
      if (topEmotion?.[1] === 1)
        pieces.push("Cada expresión de emoción registrada aparece una vez.");
      else if (topEmotion)
        pieces.push(
          `Expresión más repetida: “${topEmotion[0]}” (×${topEmotion[1]}).`,
        );
      if (topCategory)
        pieces.push(
          `Categoría más frecuente con dato: ${topCategory[0]} (×${topCategory[1]}).`,
        );
      return pieces.join(" ");
    };
    $("#chile-finding").textContent = finding("Chile");
    $("#argentina-finding").textContent = finding("Argentina");
  }

  setTotals();
  renderModel();
})();
