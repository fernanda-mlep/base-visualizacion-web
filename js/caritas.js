const color = ["#c9ead4", "#d7e5ab", "#f2dd96", "#f2b78e", "#e69d9d"];
const mouths = [
  "M8 14 Q12 21 16 14",
  "M8 15 Q12 18 16 15",
  "M8 16 H16",
  "M8 17 Q12 13 16 17",
  "M8 18 Q12 11 16 18",
];
function face(score) {
  return (
    '<svg class="face" viewBox="0 0 26 26" aria-hidden="true"><circle cx="13" cy="13" r="11.5" fill="' +
    color[score - 1] +
    '" stroke="#26483a"/><g fill="#26483a"><circle cx="9" cy="10" r="1.2"/><circle cx="16" cy="10" r="1.2"/></g><path d="' +
    mouths[score - 1] +
    '" fill="none" stroke="#26483a" stroke-width="1.5"/></svg>'
  );
}
