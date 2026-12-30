/* Site shell helpers after build-time partial inlining */

export function initLayoutExtras() {
  const yearNode = document.querySelector('[data-year]');
  if (yearNode) {
    yearNode.textContent = String(new Date().getFullYear());
  }
}
