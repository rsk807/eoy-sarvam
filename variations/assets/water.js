// The one thing that works in every preview: logging a glass. Glasses 1 to 6 earn Health, 8 is the daily target.
let glasses = 5;
let health = 4;
const show = (name, value) => {
  for (const node of document.querySelectorAll(`[data-${name}]`)) {
    node.textContent = value;
  }
};
for (const button of document.querySelectorAll("[data-drink]")) {
  button.addEventListener("click", () => {
    if (glasses >= 8) {
      return;
    }
    glasses += 1;
    if (glasses <= 6) {
      health += 1;
    }
    show("glasses", glasses);
    show("next", Math.min(glasses + 1, 8));
    show("litres", (glasses * 0.3).toFixed(1));
    show("health", health);
    show("earned", Math.min(glasses, 6));
    show("need", Math.max(0, 6 - health));
    document
      .querySelectorAll("[data-glass]")
      .forEach((node, index) => node.classList.toggle("full", index < glasses));
    if (glasses >= 8) {
      for (const other of document.querySelectorAll("[data-drink]")) {
        other.disabled = true;
      }
    }
  });
}
