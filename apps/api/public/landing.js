const $ = (query, root = document) => root.querySelector(query);
const $$ = (query, root = document) => [...root.querySelectorAll(query)];
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from, to, part) => from + (to - from) * part;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const narrow = matchMedia("(max-width: 860px)");
const wait = (ms) =>
  new Promise((done) => {
    setTimeout(done, ms);
  });

/* Text that comes in word by word */
const wordsOf = (element) => element.textContent.trim().split(/\s+/);
for (const heading of $$("[data-split]")) {
  const words = wordsOf(heading);
  heading.setAttribute("aria-label", words.join(" "));
  heading.replaceChildren(
    ...words.flatMap((text, index) => {
      const word = document.createElement("span");
      const inner = document.createElement("span");
      word.className = "word";
      word.ariaHidden = "true";
      word.style.setProperty("--n", index);
      inner.textContent = text;
      word.append(inner);
      return index ? [" ", word] : [word];
    }),
  );
}
const counts = $("[data-words]");
const countWords = wordsOf(counts).map((text) => {
  const word = document.createElement("span");
  word.textContent = text;
  return word;
});
counts.replaceChildren(...countWords.flatMap((word) => [word, " "]));

for (const place of $$("[data-cat]")) {
  place.append($("#cat").content.cloneNode(true));
}
const cats = $$(".cat");
const wave = async (cat) => {
  if (cat.classList.contains("is-waving")) {
    return;
  }
  cat.classList.add("is-waving");
  await wait(3000);
  cat.classList.remove("is-waving");
};

/* The background. One canvas for the whole page, and two scenes are drawn only while one fades into the other. */
const canvas = $(".scene canvas");
const dim = $(".scene-dim");
const gl = canvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "low-power" });
const programs = {};
const compile = (type, source) => {
  const shader = gl.createShader(type);
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};
const programOf = (name) => {
  if (programs[name]) {
    return programs[name];
  }
  const program = gl.createProgram();
  gl.attachShader(
    program,
    compile(gl.VERTEX_SHADER, "attribute vec2 at; void main() { gl_Position = vec4(at, 0.0, 1.0); }"),
  );
  gl.attachShader(program, compile(gl.FRAGMENT_SHADER, window.SCENES[name]));
  gl.bindAttribLocation(program, 0, "at");
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    throw new Error(`The ${name} background does not compile`);
  }
  const uniforms = Object.fromEntries(
    ["size", "time", "dark", "alpha"].map((key) => [key, gl.getUniformLocation(program, key)]),
  );
  return (programs[name] = { program, uniforms });
};
if (gl) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
}
const view = { scene: "aurora", before: "aurora", fade: 1, dark: 1, wantDark: 1, dim: 0.12, wantDim: 0.12 };
const paint = (name, alpha, seconds) => {
  const { program, uniforms } = programOf(name);
  gl.useProgram(program);
  gl.uniform2f(uniforms.size, canvas.width, canvas.height);
  gl.uniform1f(uniforms.time, seconds);
  gl.uniform1f(uniforms.dark, view.dark);
  gl.uniform1f(uniforms.alpha, alpha);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
// Soft shapes hide the missing pixels, and it saves battery.
const DETAIL = 0.75;
const fit = () => {
  const width = Math.ceil(innerWidth * DETAIL);
  const height = Math.ceil(canvas.clientHeight * DETAIL);
  if (gl && (canvas.width !== width || canvas.height !== height)) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
};

const sections = $$("[data-scene]");
const counting = $(".counts");
const placeOf = (section) => {
  const box = section.getBoundingClientRect();
  return { box, part: clamp(-box.top / Math.max(1, box.height - innerHeight)) };
};
const chooseScene = () => {
  const section =
    sections.findLast((each) => {
      // Night has to fall before the first white words after the snow come up.
      const line = innerHeight * ("early" in each.dataset ? 0.98 : 0.55);
      return each.getBoundingClientRect().top <= line;
    }) ?? sections[0];
  let day = section.dataset.tone === "day";
  if (section.dataset.dayAt) {
    day = placeOf(section).part > Number(section.dataset.dayAt);
  }
  const scene = section === stage ? STEPS[step].scene : section.dataset.scene;
  view.wantDark = day ? 0 : 1;
  view.wantDim = day ? 0 : section === stage ? STEPS[step].dim : Number(section.dataset.dim);
  document.body.classList.toggle("is-day", day);
  if (scene !== view.scene) {
    view.before = view.scene;
    view.scene = scene;
    view.fade = 0;
  }
};

/* The phone's story */
const stage = $(".stage");
const rig = $(".rig");
const stageCat = $(".rig-cat .cat");
// x: where the phone stands, from the left (-1) to the right (1). top: its top as a part of the screen height.
const STEPS = [
  { screen: "lock", scene: "aurora", dim: 0.1, x: 0.52, top: 0.44, turn: -8, duck: 0 },
  { screen: "lock", scene: "aurora", dim: 0.35, x: 0.42, top: 0.2, turn: -4, duck: 53 },
  { screen: "read", scene: "ocean", dim: 0.35, x: -0.42, top: 0.2, turn: 6, duck: 53 },
  { screen: "buy", scene: "desert", dim: 0.35, x: 0.42, top: 0.2, turn: -6, duck: 53 },
  { screen: "timer", scene: "aurora", dim: 0.25, x: -0.42, top: 0.36, turn: 5, duck: 0 },
];
let step = 0;
const pose = { ...STEPS[0] };
const screens = $$("[data-screen]");
const panels = $$("[data-panel]");
const readText = $(".read-text");
const readWindow = $(".read-window");
const readDone = $(".read-done");
const readPage = $(".read-page");
const wallet = $(".wallet");
const buyButton = $(".buy-button");
const timer = $(".screen-timer");
const timerText = $(".timer-text");

const setStep = (next) => {
  if (next === step) {
    return;
  }
  step = next;
  for (const panel of panels) {
    const index = Number(panel.dataset.panel);
    panel.classList.toggle("is-on", index === step);
    panel.classList.toggle("is-past", index < step);
  }
  for (const screen of screens) {
    screen.classList.toggle("is-on", screen.dataset.screen === STEPS[step].screen);
  }
  if (step === 0) {
    void wave(stageCat);
  }
};
/** `part` runs from 0 to 1 while this step is on screen. */
const playStep = (part) => {
  if (step === 2) {
    const read = clamp((part - 0.1) / 0.62);
    readText.style.transform = `translateY(${-read * Math.max(0, readText.offsetHeight - readWindow.offsetHeight * 0.82)}px)`;
    rig.style.setProperty("--read", read);
    readPage.textContent = `${1 + Math.round(read * 8)} / 9`;
    readDone.classList.toggle("is-on", read === 1);
  }
  if (step === 3) {
    const paid = part > 0.68;
    buyButton.classList.toggle("is-pressed", paid);
    wallet.textContent = paid ? "0" : "4";
  }
  if (step === 4) {
    const left = 1 - clamp((part - 0.04) / 0.5);
    const seconds = Math.round(left * 300);
    rig.style.setProperty("--left", left);
    timerText.textContent = `0${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    const over = left === 0;
    if (over && !timer.classList.contains("is-over")) {
      void wave(stageCat);
    }
    timer.classList.toggle("is-over", over);
  }
};
const placePhone = (part) => {
  const goal = STEPS[step];
  const speed = calm.matches ? 1 : 0.09;
  const small = narrow.matches;
  // The cat stays down until the timer runs out.
  const duck = step === 4 && !timer.classList.contains("is-over") ? 53 : goal.duck;
  const target = small
    ? { x: 0, top: [0.68, 0.43, 0.43, 0.39, 0.53][step], turn: goal.turn / 2, duck }
    : { x: goal.x, top: goal.top, turn: goal.turn, duck };
  if (step === 0) {
    target.top -= part * 0.05;
  }
  for (const key of ["x", "top", "turn", "duck"]) {
    pose[key] = mix(pose[key], target[key], speed);
  }
  const tilt = small ? 0 : look.x * 2;
  rig.style.transform = `translate3d(${pose.x * innerWidth * 0.5}px, ${pose.top * innerHeight}px, 0) rotateY(${pose.turn + tilt}deg)`;
  stageCat.style.setProperty("--duck", `${pose.duck}%`);
};

/* The cats look at the pointer */
const look = { x: 0, y: 0, wantX: 0, wantY: 0 };
addEventListener("pointermove", ({ clientX, clientY }) => {
  const cat = cats.find((each) => {
    const { top, bottom } = each.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
  });
  if (!cat) {
    return;
  }
  const box = cat.getBoundingClientRect();
  look.wantX = clamp((clientX - box.left - box.width / 2) / (innerWidth * 0.4), -1, 1);
  look.wantY = clamp((clientY - box.top - box.height / 2) / (innerHeight * 0.4), -1, 1);
});

/* Scrolling */
const shelf = $(".shelf-row");
const nav = $(".nav");
let lastTop = scrollY;
const onScroll = () => {
  if (Math.abs(scrollY - lastTop) > 6) {
    nav.classList.toggle("is-away", scrollY > lastTop && scrollY > 120);
    nav.classList.toggle("is-solid", scrollY > 120);
    lastTop = scrollY;
  }
  const stagePlace = placeOf(stage);
  const at = stagePlace.part * STEPS.length;
  setStep(Math.min(STEPS.length - 1, Math.floor(at)));
  playStep(at - step);
  stagePart = at - step;
  stageVisible = stagePlace.box.bottom > 0;

  const { part } = placeOf(counting);
  const lit = part * 1.25 * countWords.length;
  countWords.forEach((word, index) => word.style.setProperty("--lit", clamp(lit - index, 0.16, 1)));

  const shelfTop = shelf.getBoundingClientRect().top;
  shelf.style.setProperty("--slide", `${-60 - clamp(1 - shelfTop / innerHeight, 0, 1.4) * 320}px`);
  chooseScene();
};
let stagePart = 0;
let stageVisible = true;
addEventListener("scroll", onScroll, { passive: true });
addEventListener("resize", () => {
  fit();
  onScroll();
});

const FRAME_MS = 1000 / 30;
let lastPaint = 0;
let settled = false;
const frame = (now) => {
  requestAnimationFrame(frame);
  if (stageVisible) {
    placePhone(stagePart);
  }
  look.x = mix(look.x, look.wantX, 0.12);
  look.y = mix(look.y, look.wantY, 0.12);
  for (const cat of cats) {
    cat.style.setProperty("--look-x", look.x.toFixed(3));
    cat.style.setProperty("--look-y", look.y.toFixed(3));
  }
  const since = now - lastPaint;
  if (since < FRAME_MS - 2) {
    return;
  }
  lastPaint = now;
  const share = calm.matches ? 1 : clamp(since / 260);
  view.dark =
    Math.abs(view.dark - view.wantDark) < 0.004 ? view.wantDark : mix(view.dark, view.wantDark, share);
  view.dim = mix(view.dim, view.wantDim, share);
  view.fade = calm.matches ? 1 : clamp(view.fade + since / 900);
  dim.style.opacity = view.dim.toFixed(3);
  if (!gl) {
    return;
  }
  const still = calm.matches && view.fade === 1 && view.dark === view.wantDark;
  if (still && settled) {
    return;
  }
  settled = still;
  const seconds = calm.matches ? 24 : 24 + now / 1000;
  if (view.fade < 1) {
    paint(view.before, 1, seconds);
  }
  paint(view.scene, view.fade, seconds);
};

/* Things that play when they come into view */
const seen = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) {
        continue;
      }
      target.classList.add("in");
      seen.unobserve(target);
      const cat = $(".cat", target);
      if (cat) {
        setTimeout(() => void wave(cat), 1000);
      }
    }
  },
  { threshold: 0.2 },
);
for (const element of $$("[data-split], .reveal, .get-cat")) {
  seen.observe(element);
}

/* Books and languages */
const COVERS = ["pride", "sherlock", "wallpaper", "dorian", "alice", "gitanjali", "frankenstein"];
for (const name of [...COVERS, ...COVERS]) {
  const cover = new Image(148, 220);
  cover.src = `covers/${name}.webp`;
  cover.alt = "";
  shelf.append(cover);
}
$(".wave").append(
  ...Array.from({ length: 18 }, (_, index) => {
    const bar = document.createElement("i");
    bar.style.setProperty("--n", (index * 7) % 18);
    return bar;
  }),
);
const LANGUAGES = [
  "English",
  "हिन्दी",
  "বাংলা",
  "मराठी",
  "తెలుగు",
  "தமிழ்",
  "ગુજરાતી",
  "ಕನ್ನಡ",
  "ଓଡ଼ିଆ",
  "മലയാളം",
  "ਪੰਜਾਬੀ",
];
const voice = $(".voice-name");
let language = 0;
const nextLanguage = async () => {
  voice.classList.add("is-out");
  await wait(250);
  language = (language + 1) % LANGUAGES.length;
  voice.textContent = LANGUAGES[language];
  voice.classList.remove("is-out");
};
setInterval(() => void nextLanguage(), 1900);

const drop = (place, text, kind = "") => {
  const coin = document.createElement("span");
  coin.className = `coin ${kind}`;
  coin.textContent = text;
  coin.addEventListener("animationend", () => coin.remove());
  place.append(coin);
};

/* Water */
const glass = $(".glass");
const waterCount = $(".water-count");
const GLASSES_PAID = 6;
let glasses = 2;
glass.addEventListener("click", () => {
  if (glasses === GLASSES_PAID) {
    glasses = 0;
  } else {
    glasses += 1;
    drop(glass, "+1 Health");
  }
  glass.style.setProperty("--full", glasses);
  waterCount.textContent =
    glasses === GLASSES_PAID ? "All 6 paid. More is still good for you." : `${glasses} of ${GLASSES_PAID}`;
});

/* Sums */
const SUMS = [
  ["47 + 38", 85, [75, 85, 95, 81]],
  ["14 × 7", 98, [98, 88, 94, 108]],
  ["92 − 57", 35, [45, 33, 35, 39]],
  ["23 × 17", 391, [371, 401, 381, 391]],
  ["64 ÷ 4", 16, [14, 16, 18, 12]],
];
const sumText = $(".maths-sum");
const answers = $(".maths-answers");
const mathsNote = $(".maths-note");
let sum = 0;
let startedAt = 0;
const answer = async (button, right) => {
  if (answers.dataset.busy) {
    return;
  }
  if (!right) {
    button.classList.remove("is-wrong");
    // Reading the width makes the shake start over.
    void button.offsetWidth;
    button.classList.add("is-wrong");
    mathsNote.textContent = "Not that one";
    return;
  }
  answers.dataset.busy = "yes";
  button.classList.add("is-right");
  mathsNote.textContent = startedAt
    ? `Right, in ${((performance.now() - startedAt) / 1000).toFixed(1)} seconds`
    : "Right. Now you're on the clock";
  await wait(700);
  sumText.classList.add("is-out");
  await wait(180);
  sum += 1;
  startedAt = performance.now();
  delete answers.dataset.busy;
  showSum();
};
const showSum = () => {
  const [text, right, choices] = SUMS[sum % SUMS.length];
  sumText.textContent = text;
  sumText.classList.remove("is-out");
  answers.replaceChildren(
    ...choices.map((choice) => {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = choice;
      button.addEventListener("click", () => void answer(button, choice === right));
      return button;
    }),
  );
};
showSum();

/* Photo task, which plays again and again while it is on screen */
const task = $(".task");
let taskSeen = false;
new IntersectionObserver(([entry]) => (taskSeen = entry.isIntersecting), { threshold: 0.4 }).observe(task);
let taskAt = 0;
if (calm.matches) {
  task.dataset.at = 3;
} else {
  setInterval(() => {
    if (!taskSeen) {
      return;
    }
    // It rests a while on the finished one.
    taskAt = (taskAt + 1) % 6;
    task.dataset.at = Math.min(3, taskAt);
  }, 1300);
}

/* Prices while Claude works */
const roll = async (element, text) => {
  element.classList.add("is-out");
  await wait(200);
  element.textContent = text;
  element.classList.replace("is-out", "is-in");
  void element.offsetWidth;
  element.classList.remove("is-in");
};
const agent = $(".agent-show");
const PRICE = 4;
const WORK = ["Reading 14 files", "Editing login.ts", "Running the tests", "Fixing one more thing"];
let working = true;
let work = 0;
const setAgent = (next) => {
  if (next === working) {
    return;
  }
  working = next;
  agent.classList.toggle("is-idle", !working);
  $(".terminal-status").textContent = working ? WORK[0] : "Done, all tests pass";
  $(".terminal-sent b").textContent = working ? "working" : "idle";
  for (const button of $$("[data-agent]")) {
    button.setAttribute("aria-pressed", String((button.dataset.agent === "working") === working));
  }
  void roll($("[data-roll]"), working ? PRICE * 2 : PRICE);
};
for (const button of $$("[data-agent]")) {
  button.addEventListener("click", () => setAgent(button.dataset.agent === "working"));
}
setInterval(() => {
  if (!working) {
    return;
  }
  work = (work + 1) % WORK.length;
  $(".terminal-status").textContent = WORK[work];
}, 2200);

/* A friend's challenge */
const clock = $(".duel-clock b");
const duelResult = $(".duel-result");
let duelRun = 0;
const countTo = (from, to) => {
  const run = ++duelRun;
  const start = performance.now();
  const tick = (now) => {
    if (run !== duelRun) {
      return;
    }
    const part = calm.matches ? 1 : clamp((now - start) / 700);
    const seconds = Math.round(mix(from, to, 1 - (1 - part) ** 3));
    clock.textContent = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    if (part < 1) {
      requestAnimationFrame(tick);
    }
  };
  requestAnimationFrame(tick);
};
for (const button of $$("[data-duel]")) {
  button.addEventListener("click", () => {
    if (button.dataset.duel === "do") {
      countTo(240, 240);
      duelResult.textContent = "You keep your break, and you both get 1 Health";
      drop($(".duel"), "+1 Health each");
    } else {
      countTo(240, 120);
      duelResult.textContent = "Two minutes gone";
    }
  });
}

fit();
onScroll();
if (calm.matches || narrow.matches) {
  Object.assign(pose, { x: 0, top: 0.68 });
}
requestAnimationFrame(frame);
setTimeout(() => void wave(stageCat), 1500);
