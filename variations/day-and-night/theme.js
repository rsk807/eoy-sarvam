// "auto" follows the phone. The choice travels in the address, because each preview is its own page.
const phoneIsDark = matchMedia("(prefers-color-scheme: dark)");
const calm = matchMedia("(prefers-reduced-motion: reduce)");
let choice = new URLSearchParams(location.search).get("theme") ?? "auto";
const paint = () => {
  const dark = choice === "auto" ? phoneIsDark.matches : choice === "dark";
  document.documentElement.dataset.theme = dark ? "dark" : "light";
};
const setTheme = (next) => {
  choice = next;
  if (document.startViewTransition && !calm.matches) {
    document.startViewTransition(paint);
  } else {
    paint();
  }
};
paint();
phoneIsDark.addEventListener("change", () => setTheme(choice));
window.addEventListener("message", ({ data }) => {
  if (data?.theme) {
    setTheme(data.theme);
    showChoice();
  }
});

/** Rolls a number to its new value. */
const roll = (node, to, ms = 900) => {
  const from = Number(node.dataset.now ?? 0);
  node.dataset.now = to;
  if (calm.matches) {
    node.textContent = to;
    return;
  }
  const start = performance.now();
  const tick = (now) => {
    const done = Math.min(1, (now - start) / ms);
    node.textContent = Math.round(from + (to - from) * (1 - (1 - done) ** 3));
    if (done < 1) {
      requestAnimationFrame(tick);
    }
  };
  requestAnimationFrame(tick);
};

const pick = (seg, index) => {
  seg.style.setProperty("--i", index);
  [...seg.children].forEach((button, at) => button.setAttribute("aria-pressed", at === index));
};
const showChoice = () => {
  const seg = document.querySelector("[data-theme-choice]");
  if (seg) {
    pick(seg, ["auto", "light", "dark"].indexOf(choice));
  }
};

document.addEventListener("DOMContentLoaded", () => {
  for (const node of document.querySelectorAll("[data-count]")) {
    roll(node, Number(node.dataset.count));
  }
  for (const seg of document.querySelectorAll(".seg")) {
    [...seg.children].forEach((button, index) =>
      button.addEventListener("click", () => {
        pick(seg, index);
        seg.dispatchEvent(new CustomEvent("pick", { detail: index }));
      }),
    );
  }
  const themes = document.querySelector("[data-theme-choice]");
  themes?.addEventListener("pick", ({ detail }) => setTheme(["auto", "light", "dark"][detail]));
  showChoice();
  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href$='.html']");
    if (link) {
      event.preventDefault();
      location.href = `${link.getAttribute("href")}?theme=${choice}`;
    }
  });
});
