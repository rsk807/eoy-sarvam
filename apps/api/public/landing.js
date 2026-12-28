const $ = (query, root = document) => root.querySelector(query);
const $$ = (query, root = document) => [...root.querySelectorAll(query)];
const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (from, to, part) => from + (to - from) * part;
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const stackedQuery = matchMedia("(max-width: 860px) and (max-aspect-ratio: 11/10), (max-width: 560px)");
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
const gl = canvas.getContext("webgl", {
  alpha: false,
  antialias: false,
  powerPreference: "low-power",
  preserveDrawingBuffer: true,
});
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
const initGl = () => {
  if (!gl) {
    return;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
};
initGl();
canvas.addEventListener("webglcontextlost", (event) => {
  event.preventDefault();
});
canvas.addEventListener("webglcontextrestored", () => {
  for (const key of Object.keys(programs)) {
    delete programs[key];
  }
  initGl();
  lastPainted.scene = "";
  fit();
});
const view = {
  scene: "aurora",
  before: "aurora",
  beforeTime: 24,
  fade: 1,
  dark: 1,
  wantDark: 1,
  dim: 0.12,
  wantDim: 0.12,
};
const paint = (name, alpha, seconds) => {
  const { program, uniforms } = programOf(name);
  gl.useProgram(program);
  gl.uniform2f(uniforms.size, canvas.width, canvas.height);
  gl.uniform1f(uniforms.time, seconds);
  gl.uniform1f(uniforms.dark, view.dark);
  gl.uniform1f(uniforms.alpha, alpha);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
// Soft shapes hide the missing pixels, and stepping down keeps weak GPUs responsive.
const DETAIL_STEPS = [0.75, 0.45, 0.3];
const FRAME_STEPS = [1000 / 30, 1000 / 20, 1000 / 15];
const detectSoftGpu = () => {
  if (!gl) {
    return false;
  }
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  if (!info) {
    return false;
  }
  const renderer = String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL) ?? "");
  return /swiftshader|llvmpipe|software|basic render|warp/i.test(renderer);
};
let quality = detectSoftGpu() ? 1 : 0;
let slowFrames = 0;
if (quality > 0) {
  document.documentElement.classList.add("is-soft-gpu");
}
const fit = () => {
  const detail = DETAIL_STEPS[quality];
  const width = Math.max(1, Math.ceil(innerWidth * detail));
  const height = Math.max(1, Math.ceil(canvas.clientHeight * detail));
  if (gl && (canvas.width !== width || canvas.height !== height)) {
    canvas.width = width;
    canvas.height = height;
    gl.viewport(0, 0, width, height);
  }
};

const sections = $$("[data-scene]");
const counting = $(".counts");
const placeFrom = (box) => ({ box, part: clamp(-box.top / Math.max(1, box.height - innerHeight)) });
const chooseScene = (sectionBoxes) => {
  let picked = 0;
  for (let i = sections.length - 1; i >= 0; i -= 1) {
    // Night has to fall before the first white words after the snow come up.
    const line = innerHeight * ("early" in sections[i].dataset ? 0.98 : 0.55);
    if (sectionBoxes[i].top <= line) {
      picked = i;
      break;
    }
  }
  const section = sections[picked];
  let day = section.dataset.tone === "day";
  if (section.dataset.dayAt) {
    day = placeFrom(sectionBoxes[picked]).part > Number(section.dataset.dayAt);
  }
  const scene = section === stage ? STEPS[step].scene : section.dataset.scene;
  view.wantDark = day ? 0 : 1;
  view.wantDim = day ? 0 : section === stage ? STEPS[step].dim : Number(section.dataset.dim);
  document.body.classList.toggle("is-day", day);
  if (scene !== view.scene) {
    view.before = view.scene;
    view.beforeTime = lastSeconds;
    view.scene = scene;
    view.fade = 0;
  }
};

/* The phone's story */
const stage = $(".stage");
const stageView = $(".stage-view");
const rig = $(".rig");
const rigCat = $(".rig-cat");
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
let poseDirty = true;
let lookDirty = false;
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
let readScrollRange = 0;

const CAT_ASPECT = 685 / 690;
const layout = {
  stacked: stackedQuery.matches,
  targets: STEPS.map((goal) => ({ ...goal, minTop: goal.top, topOver: goal.top })),
};

const measureStage = () => {
  layout.stacked = stackedQuery.matches;
  stageView.style.removeProperty("--ph");
  const vh = Math.max(1, stageView.clientHeight || innerHeight);
  const vw = Math.max(1, innerWidth);
  const navBottom = Math.max(48, nav.getBoundingClientRect().bottom);
  const basePh = rig.offsetHeight || Math.min(vh * 0.77, 780);
  const basePw = rig.offsetWidth || basePh / 2.08;
  const catRatio = basePw > 0 ? rigCat.offsetWidth / basePw : 1;
  const catPeekOf = (ph, duck) => Math.max(0, (ph / 2.08) * catRatio * CAT_ASPECT * (1 - duck / 100) - 10);

  const panelBounds = panels.map((panel) => ({
    top: panel.offsetTop,
    bottom: panel.offsetTop + panel.offsetHeight,
    left: panel.offsetLeft,
    right: panel.offsetLeft + panel.offsetWidth,
  }));

  let ph;
  if (layout.stacked) {
    const gap = Math.max(14, Math.min(24, vh * 0.025));
    let maxPh = Math.min(basePh, (vw - 24) * 2.08);
    for (let i = 0; i < STEPS.length; i += 1) {
      const duck = i === 0 ? 0 : 53;
      const room = vh - panelBounds[i].bottom - gap;
      const minPhoneShare = i === 0 ? 0.35 : 0.62;
      const catFactor = (catRatio * CAT_ASPECT * (1 - duck / 100)) / 2.08;
      if (room > 60) {
        maxPh = Math.min(maxPh, (room + 10) / (minPhoneShare + catFactor));
      }
    }
    ph = Math.max(Math.min(200, vh * 0.38), Math.min(basePh, maxPh));
  } else {
    const hGap = Math.max(16, Math.min(36, vw * 0.03));
    const edgePad = Math.max(14, Math.min(40, vw * 0.03));
    let maxPw = (vw - edgePad * 2) * 0.48;
    for (let i = 0; i < STEPS.length; i += 1) {
      const b = panelBounds[i];
      const corridor = STEPS[i].x > 0 ? vw - edgePad - (b.right + hGap) : b.left - hGap - edgePad;
      if (corridor > 100) {
        maxPw = Math.min(maxPw, corridor);
      }
    }
    const vertRoom = Math.max(180, vh - navBottom - 16);
    const catMidFactor = (catRatio * CAT_ASPECT * 0.47) / 2.08;
    const maxPhVert = (vertRoom + 10) / (0.86 + catMidFactor);
    ph = Math.max(Math.min(180, vh * 0.45), Math.min(basePh, maxPw * 2.08, maxPhVert));
  }

  if (ph < basePh - 1) {
    stageView.style.setProperty("--ph", `${Math.round(ph)}px`);
  }

  const pw = ph / 2.08;
  const targets = [];
  if (layout.stacked) {
    const gap = Math.max(14, Math.min(24, vh * 0.025));
    for (let i = 0; i < STEPS.length; i += 1) {
      const goal = STEPS[i];
      const duck = i === 0 ? 0 : 53;
      const minTop = panelBounds[i].bottom + gap + catPeekOf(ph, duck);
      let topPx;
      if (i === 0) {
        const preferred = vh - ph * 0.56;
        topPx = Math.max(minTop, preferred);
      } else {
        const slack = Math.max(0, vh - minTop - ph * 0.92);
        topPx = minTop + slack * 0.35;
      }
      const topOverPx = i === 4 ? Math.max(panelBounds[i].bottom + gap + catPeekOf(ph, 0), topPx) : topPx;
      targets.push({
        x: 0,
        top: topPx / vh,
        minTop: minTop / vh,
        topOver: topOverPx / vh,
        turn: goal.turn / 2,
        duck: goal.duck,
      });
    }
  } else {
    const hGap = Math.max(16, Math.min(36, vw * 0.03));
    const edgePad = Math.max(14, Math.min(40, vw * 0.03));
    for (let i = 0; i < STEPS.length; i += 1) {
      const goal = STEPS[i];
      const b = panelBounds[i];
      const cLeft = goal.x > 0 ? b.right + hGap : edgePad;
      const cRight = goal.x > 0 ? vw - edgePad : b.left - hGap;
      const minCenter = cLeft + pw / 2;
      const maxCenter = Math.max(minCenter, cRight - pw / 2);
      const wantCenter = vw * 0.5 + goal.x * vw * 0.5;
      const center = clamp(wantCenter, minCenter, maxCenter);
      const duck = i === 4 ? 53 : goal.duck;
      const minTop = navBottom + 10 + catPeekOf(ph, duck);
      const topPx = Math.max(minTop, goal.top * vh);
      const topOverPx = i === 4 ? Math.max(navBottom + 10 + catPeekOf(ph, 0), goal.top * vh) : topPx;
      targets.push({
        x: (center - vw * 0.5) / (vw * 0.5),
        top: topPx / vh,
        minTop: minTop / vh,
        topOver: topOverPx / vh,
        turn: goal.turn,
        duck: goal.duck,
      });
    }
  }
  layout.targets = targets;
  readScrollRange = Math.max(0, readText.offsetHeight - readWindow.offsetHeight * 0.82);
  poseDirty = true;
};

const setStep = (next) => {
  if (next === step) {
    return;
  }
  step = next;
  poseDirty = true;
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
    readText.style.transform = `translateY(${-read * readScrollRange}px)`;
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
    const wasOver = timer.classList.contains("is-over");
    if (over !== wasOver) {
      poseDirty = true;
      if (over) {
        void wave(stageCat);
      }
    }
    timer.classList.toggle("is-over", over);
  }
};
const placePhone = (part, snap = false) => {
  const goal = layout.targets[step];
  const speed = snap || calm.matches ? 1 : 0.09;
  const small = layout.stacked;
  // The cat stays down until the timer runs out.
  const over = step === 4 && timer.classList.contains("is-over");
  const duck = step === 4 && !over ? 53 : goal.duck;
  const baseTop = over ? goal.topOver : goal.top;
  const target = { x: goal.x, top: baseTop, turn: goal.turn, duck };
  if (step === 0) {
    target.top = Math.max(goal.minTop, goal.top - part * 0.05);
  }
  let moving = false;
  for (const key of ["x", "top", "turn", "duck"]) {
    const diff = Math.abs(target[key] - pose[key]);
    if (diff > 0.0005) {
      pose[key] = mix(pose[key], target[key], speed);
      if (Math.abs(target[key] - pose[key]) > 0.0005) {
        moving = true;
      } else {
        pose[key] = target[key];
      }
    } else {
      pose[key] = target[key];
    }
  }
  const tilt = small ? 0 : look.x * 2;
  rig.style.transform = `translate3d(${pose.x * innerWidth * 0.5}px, ${pose.top * innerHeight}px, 0) rotateY(${pose.turn + tilt}deg)`;
  stageCat.style.setProperty("--duck", `${pose.duck}%`);
  poseDirty = moving || (!small && lookDirty);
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
  lookDirty = true;
  if (!layout.stacked) {
    poseDirty = true;
  }
});

/* Scrolling */
const shelf = $(".shelf-row");
const nav = $(".nav");
let lastTop = scrollY;
const onScroll = () => {
  // Batch all DOM reads before any style or class writes to avoid layout thrashing.
  const y = scrollY;
  const stageBox = stage.getBoundingClientRect();
  const countingBox = counting.getBoundingClientRect();
  const shelfBox = shelf.getBoundingClientRect();
  const sectionBoxes = sections.map((each) => each.getBoundingClientRect());

  if (Math.abs(y - lastTop) > 6) {
    nav.classList.toggle("is-away", y > lastTop && y > 120);
    nav.classList.toggle("is-solid", y > 120);
    lastTop = y;
  }
  const stagePlace = placeFrom(stageBox);
  const at = stagePlace.part * STEPS.length;
  setStep(Math.min(STEPS.length - 1, Math.floor(at)));
  playStep(at - step);
  stagePart = at - step;
  stageVisible = stageBox.bottom > 0;
  if (stageVisible && step === 0) {
    poseDirty = true;
  }

  if (countingBox.bottom > 0 && countingBox.top < innerHeight) {
    const { part } = placeFrom(countingBox);
    const lit = part * 1.25 * countWords.length;
    countWords.forEach((word, index) => word.style.setProperty("--lit", clamp(lit - index, 0.16, 1)));
  }

  if (shelfBox.bottom > 0 && shelfBox.top < innerHeight) {
    shelf.style.setProperty("--slide", `${-60 - clamp(1 - shelfBox.top / innerHeight, 0, 1.4) * 320}px`);
  }
  chooseScene(sectionBoxes);
};
let stagePart = 0;
let stageVisible = true;
let lastWidth = innerWidth;
addEventListener("scroll", onScroll, { passive: true });
const onResize = () => {
  const widthChanged = innerWidth !== lastWidth;
  lastWidth = innerWidth;
  fit();
  measureStage();
  onScroll();
  if (widthChanged) {
    placePhone(stagePart, true);
  }
};
addEventListener("resize", onResize);
addEventListener("orientationchange", onResize);
void document.fonts?.ready.then(onResize);

let lastPaint = 0;
let lastSeconds = 24;
let skipSample = true;
const lastPainted = { scene: "", dark: -1, width: 0, height: 0 };
let rafId = 0;
const frame = (now) => {
  if (document.hidden) {
    rafId = 0;
    return;
  }
  rafId = requestAnimationFrame(frame);
  if (lookDirty) {
    look.x = mix(look.x, look.wantX, 0.12);
    look.y = mix(look.y, look.wantY, 0.12);
    if (Math.abs(look.x - look.wantX) < 0.001 && Math.abs(look.y - look.wantY) < 0.001) {
      look.x = look.wantX;
      look.y = look.wantY;
      lookDirty = false;
    }
    const lx = look.x.toFixed(3);
    const ly = look.y.toFixed(3);
    for (const cat of cats) {
      cat.style.setProperty("--look-x", lx);
      cat.style.setProperty("--look-y", ly);
    }
  }
  if (stageVisible && poseDirty) {
    placePhone(stagePart);
  }
  const since = now - lastPaint;
  if (since < FRAME_STEPS[quality] - 2) {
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
  const unchanged =
    lastPainted.scene === view.scene &&
    lastPainted.dark === view.dark &&
    lastPainted.width === canvas.width &&
    lastPainted.height === canvas.height;
  if (calm.matches && view.fade === 1 && view.dark === view.wantDark && unchanged) {
    return;
  }
  const seconds = calm.matches ? 24 : 24 + now / 1000;
  lastSeconds = seconds;
  if (view.fade < 1) {
    paint(view.before, 1, view.beforeTime);
  }
  paint(view.scene, view.fade, seconds);
  lastPainted.scene = view.scene;
  lastPainted.dark = view.dark;
  lastPainted.width = canvas.width;
  lastPainted.height = canvas.height;
  // Time the actual gap between painted frames rather than command submission.
  if (skipSample) {
    skipSample = false;
  } else if (!calm.matches && quality < DETAIL_STEPS.length - 1) {
    if (since > FRAME_STEPS[quality] * 2.2) {
      slowFrames += 1;
      if (slowFrames >= 6) {
        quality += 1;
        slowFrames = 0;
        skipSample = true;
        document.documentElement.classList.add("is-soft-gpu");
        fit();
      }
    } else if (slowFrames > 0) {
      slowFrames -= 1;
    }
  }
};
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    skipSample = true;
    if (!rafId) {
      lastPaint = performance.now();
      rafId = requestAnimationFrame(frame);
    }
  }
});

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

/* Pause infinite CSS animations and timers while scrolled off-screen */
const cardRead = $(".card-read");
const cardWater = $(".card-water");
const cardTask = $(".card-task");
const agentShow = $(".agent-show");
const getCat = $(".get-cat");
let readVisible = false;
let agentVisible = false;
const visibility = new IntersectionObserver(
  (entries) => {
    for (const { target, isIntersecting } of entries) {
      target.classList.toggle("is-offscreen", !isIntersecting);
      if (target === cardRead) {
        readVisible = isIntersecting;
      }
      if (target === agentShow) {
        agentVisible = isIntersecting;
      }
    }
  },
  { rootMargin: "100px 0px" },
);
for (const element of [stage, cardRead, cardWater, cardTask, agentShow, getCat]) {
  element.classList.add("is-offscreen");
  visibility.observe(element);
}

/* Books and languages */
const COVERS = ["pride", "sherlock", "wallpaper", "dorian", "alice", "gitanjali", "frankenstein"];
for (const name of [...COVERS, ...COVERS]) {
  const cover = new Image(148, 220);
  cover.loading = "lazy";
  cover.decoding = "async";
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
  if (!readVisible || document.hidden) {
    return;
  }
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

/* Coins while Claude works */
const roll = async (element, text) => {
  element.classList.add("is-out");
  await wait(200);
  element.textContent = text;
  element.classList.replace("is-out", "is-in");
  void element.offsetWidth;
  element.classList.remove("is-in");
};
const agent = $(".agent-show");
const REWARD = 2;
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
  void roll($("[data-roll]"), working ? REWARD * 2 : REWARD);
};
for (const button of $$("[data-agent]")) {
  button.addEventListener("click", () => setAgent(button.dataset.agent === "working"));
}
setInterval(() => {
  if (!working || !agentVisible || document.hidden) {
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
measureStage();
onScroll();
placePhone(stagePart, true);
rafId = requestAnimationFrame(frame);
setTimeout(() => void wave(stageCat), 1500);
