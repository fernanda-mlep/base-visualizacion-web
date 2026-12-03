const heroFaces = document.getElementById("hero-faces");
if (heroFaces) {
  heroFaces.innerHTML = [1, 2, 3, 4, 5]
    .map((n, i) => '<span style="--i:' + i + '">' + face(n) + "</span>")
    .join("");
}
document
  .querySelectorAll(".mini-faces")
  .forEach((el) => (el.innerHTML = [1, 2, 3, 4, 5].map(face).join("")));
const summary = document.getElementById("emotion-total");
if (summary) {
  const complete = window.ENTREVISTAS.filter((r) => r.emotion?.trim()).length;
  summary.textContent =
    "De las 80 entrevistas, " +
    complete +
    " consignan una emoción. Algunas respuestas reúnen más de una, como alegría y melancolía. El filtro de emoción conserva la expresión de la ficha.";
}
const slides = [...document.querySelectorAll(".slide")];
const navLinks = [...document.querySelectorAll(".header-nav a")];
const observer = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      entry.target.classList.toggle("in-view", entry.isIntersecting);
      if (!entry.isIntersecting) continue;
      const id = entry.target.id;
      const current =
        document.body.dataset.page === "modelo"
          ? "Ver más"
          : id === "modelo"
            ? "Modelo"
            : "Inicio";
      navLinks.forEach((link) => {
        if (link.textContent === current)
          link.setAttribute("aria-current", "page");
        else link.removeAttribute("aria-current");
      });
    }
  },
  { threshold: 0.5 },
);
slides.forEach((slide) => observer.observe(slide));
