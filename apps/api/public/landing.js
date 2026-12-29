import { cat } from "./cat.js";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

for (const place of $$("[data-cat]")) {
  place.innerHTML = cat(JSON.parse(place.dataset.cat));
}

/* The page stays locked until three sums are right. It is locked from here, not in the HTML, so nobody is stuck if this file does not load. */
const SUMS = 3;
const lock = $(".lock");
const foot = $(".foot");
const rest = [$("main"), $("footer")];
let solved = 0;
let answer = 0;

const between = (low, high) => low + Math.floor(Math.random() * (high - low + 1));
const isLocked = () => document.body.classList.contains("locked");
const setLocked = (locked) => {
  document.body.classList.toggle("locked", locked);
  for (const part of rest) {
    part.inert = locked;
  }
};
const pose = (look) => {
  lock.querySelector(".kitty").innerHTML = cat(look);
};

const ask = () => {
  const first = between(6, 14);
  const second = between(5, solved ? 18 : 9);
  answer = first + second;
  const choices = new Set([answer]);
  while (choices.size < 3) {
    choices.add(answer + [-10, -2, -1, 1, 2, 3, 10][between(0, 6)]);
  }
  $(".question").textContent = `${first} + ${second}`;
  $(".count").textContent = `${solved + 1} of ${SUMS}`;
  $(".answers").innerHTML = [...choices]
    .sort((a, b) => a - b)
    .map((choice) => `<button type="button">${choice}</button>`)
    .join("");
};

const open = () => {
  if (!isLocked()) {
    return;
  }
  const cameFromCard = foot.contains(document.activeElement);
  setLocked(false);
  lock.classList.add("open");
  pose({ eyes: "happy" });
  const [first, second] = $$(".big span");
  first.textContent = "Go";
  second.textContent = "on";
  if (cameFromCard) {
    $(".down a").focus({ preventScroll: true });
  }
};

let nudgedAt = 0;
const nudge = () => {
  if (!isLocked() || Date.now() - nudgedAt < 420) {
    return;
  }
  nudgedAt = Date.now();
  foot.classList.remove("nudge");
  void lock.offsetWidth;
  foot.classList.add("nudge");
};

$(".answers").addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (!button) {
    return;
  }
  if (Number(button.textContent) !== answer) {
    button.classList.add("wrong");
    nudge();
    return;
  }
  solved += 1;
  if (solved === SUMS) {
    open();
    return;
  }
  pose({ arm: "stop", eyes: solved === 1 ? "wink" : "happy" });
  ask();
});
$(".skip").addEventListener("click", open);
addEventListener("wheel", nudge, { passive: true });
addEventListener("touchmove", nudge, { passive: true });
addEventListener("keydown", ({ key, target }) => {
  if (target === document.body && ["ArrowDown", "PageDown", "End", " "].includes(key)) {
    nudge();
  }
});

history.scrollRestoration = "manual";
setLocked(true);
ask();
/* A link to a section further down goes straight there. */
const linked = /^#[\w-]+$/.test(location.hash) && location.hash !== "#top" && $(location.hash);
if (linked) {
  open();
  linked.scrollIntoView();
}

/* What a break costs: two different coins for 5 minutes, three for 10. Tap a coin to swap it. */
const COINS = [
  { price: "2 Mind", ink: "#3f5fe0" },
  { price: "2 Health", ink: "#0b8577" },
  { price: "1 Strength", ink: "#b86e00" },
  { price: "1 Charisma", ink: "#7a45d6" },
];
const picked = [0, 3, 2];
let coins = 2;

const showPrice = () => {
  const parts = picked
    .slice(0, coins)
    .map(
      (coin, place) =>
        `<button type="button" data-place="${place}" style="color:${COINS[coin].ink}">${COINS[coin].price}</button>`,
    );
  $(".equation").innerHTML =
    `${parts.join("<span>+</span>")}<span class="total">= ${coins === 2 ? 5 : 10} minutes</span>`;
};
$(".equation").addEventListener("click", ({ target }) => {
  const button = target.closest("button");
  if (!button) {
    return;
  }
  const place = Number(button.dataset.place);
  const used = new Set(picked.slice(0, coins));
  let next = picked[place];
  do {
    next = (next + 1) % COINS.length;
  } while (used.has(next));
  const spare = picked.indexOf(next);
  if (spare >= 0) {
    picked[spare] = picked[place];
  }
  picked[place] = next;
  showPrice();
  $(`.equation [data-place="${place}"]`).focus({ preventScroll: true });
});
for (const button of $$(".minutes button")) {
  button.addEventListener("click", () => {
    coins = Number(button.dataset.coins);
    for (const other of $$(".minutes button")) {
      other.setAttribute("aria-pressed", String(other === button));
    }
    showPrice();
  });
}
showPrice();

$(".dare .do").addEventListener("click", () => {
  $(".dare output").textContent = "Nice. One coin for each of you.";
});
$(".dare .pass").addEventListener("click", () => {
  $(".dare output").textContent = "Two minutes gone. Priya saw that.";
});

const arrivedAt = Date.now();
setInterval(() => {
  const seconds = Math.floor((Date.now() - arrivedAt) / 1000);
  $(".time b").textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}, 1000);
