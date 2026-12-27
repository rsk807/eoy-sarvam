/**
 * The backgrounds, drawn by the graphics chip for every pixel. `uv` runs from 0 to 1, down from the top left,
 * `asp` is the width over the height, `t` is in seconds, and `dark` is 0 in the light theme and 1 in the dark one.
 */
const COMMON = `
float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
float hash2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise1(float x) { float i = floor(x); float f = fract(x); return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
float wrap(float n) { return n - 289.0 * floor((n + 0.5) / 289.0); }
float shuffle(float n) { return wrap((n * 34.0 + 1.0) * n); }
// Only whole numbers. With fractions, chips round a corner differently for each cell around it, and the sky gets blocks.
float corner(vec2 cell) { return shuffle(wrap(shuffle(wrap(cell.x)) + cell.y)) / 289.0; }
float noise2(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(corner(i), corner(i + vec2(1.0, 0.0)), f.x), mix(corner(i + vec2(0.0, 1.0)), corner(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fbm(vec2 p) { return 0.5 * noise2(p) + 0.27 * noise2(p * 2.1 + 7.3) + 0.15 * noise2(p * 4.3 + 3.1) + 0.08 * noise2(p * 8.7 + 1.7); }
float ridge(float x, float seed) {
  return 0.55 * noise1(x + seed) + 0.27 * noise1(x * 2.3 + seed * 1.7) + 0.12 * noise1(x * 5.1 + seed * 2.3) + 0.06 * noise1(x * 13.0 + seed);
}
vec3 ramp(float y, vec3 a, vec3 b, vec3 c, float m) { return y < m ? mix(a, b, smoothstep(0.0, m, y)) : mix(b, c, smoothstep(m, 1.0, y)); }
float stars(vec2 p, float t) {
  vec2 g = p * 46.0; vec2 id = floor(g); float r = hash2(id);
  vec2 c = fract(g) - 0.5 - 0.35 * (vec2(hash2(id + 3.1), hash2(id + 8.7)) * 2.0 - 1.0);
  float size = 0.035 + 0.075 * hash2(id + 5.5);
  return step(0.86, r) * smoothstep(size, 0.0, length(c)) * (0.55 + 0.45 * sin(t * (0.8 + 2.0 * r) + r * 90.0));
}
float shooting(vec2 p, float t) {
  float n = floor(t / 9.0); float k = fract(t / 9.0) * 9.0;
  vec2 a = vec2(0.05 + 0.2 * hash1(n), 0.05 + 0.14 * hash1(n + 4.0)); vec2 d = normalize(vec2(1.0, 0.42));
  vec2 q = p - a - d * k * 0.42; float along = dot(q, d); float off = abs(dot(q, vec2(-d.y, d.x)));
  return step(k, 1.3) * smoothstep(0.0022, 0.0, off) * smoothstep(-0.13, 0.0, along) * step(along, 0.0) * smoothstep(1.3, 0.6, k);
}
`;

/** The mountain picture with moving water, fog and stars. It is the only one that needs a picture. */
const LAKE = `
uniform shader picture;
vec3 photo(vec2 q) { return picture.eval(clamp(q, 0.001, 0.999) * size).rgb; }
vec3 scene(vec2 uv, float asp, float t, float dark) {
  vec2 q = uv; vec2 p = vec2(uv.x * asp, uv.y);
  vec3 base = photo(q); float lum = dot(base, vec3(0.3, 0.6, 0.1));
  float water = smoothstep(0.602, 0.63, uv.y) * smoothstep(0.84, 0.70, uv.y) * mix(smoothstep(0.80, 0.85, lum), smoothstep(0.17, 0.27, lum), dark);
  float d = uv.y - 0.60; float rip = noise2(vec2(p.x * 9.0 + t * 0.12, d * 190.0 / (1.0 + 5.0 * d) - t * 0.8)) - 0.5;
  vec3 col = mix(base, photo(q + vec2(rip * 0.045 * (0.35 + 4.0 * d), rip * 0.006)), water);
  float glint = smoothstep(0.60, 0.88, noise2(vec2(p.x * 20.0 - t * 0.15, d * 330.0 / (1.0 + 4.0 * d) + t * 1.1)));
  col += water * glint * mix(vec3(0.05), vec3(0.17, 0.13, 0.14), dark);
  float f1 = fbm(vec2(p.x * 4.2 - t * 0.045, uv.y * 13.0 + t * 0.008)); float f2 = fbm(vec2(p.x * 3.0 + t * 0.03 + 9.0, uv.y * 17.0));
  float fog = smoothstep(0.42, 0.72, f1) * smoothstep(0.49, 0.555, uv.y) * smoothstep(0.635, 0.57, uv.y) + 0.7 * smoothstep(0.45, 0.75, f2) * smoothstep(0.58, 0.62, uv.y) * smoothstep(0.70, 0.64, uv.y);
  col = mix(col, mix(vec3(0.99, 0.98, 0.98), vec3(0.60, 0.60, 0.74), dark), clamp(fog, 0.0, 1.0) * mix(0.75, 0.5, dark));
  float cl = smoothstep(0.50, 0.76, fbm(vec2(p.x * 2.4 - t * 0.014 + 4.0, uv.y * 11.0))) * smoothstep(0.08, 0.2, uv.y) * smoothstep(0.46, 0.34, uv.y);
  col = mix(col, mix(vec3(1.0), vec3(0.50, 0.46, 0.62), dark), cl * mix(0.65, 0.22, dark));
  return col + dark * (stars(p, t) + shooting(p, t)) * smoothstep(0.40, 0.08, uv.y);
}
`;

/** The light on the water lines up with the sun or moon, which scene.tsx draws near the right edge. */
const OCEAN = `
vec3 scene(vec2 uv, float asp, float t, float dark) {
  vec2 p = vec2(uv.x * asp, uv.y); float h = 0.56; float mx = 0.88 * asp;
  float s = clamp(uv.y / h, 0.0, 1.0);
  vec3 night = ramp(s, vec3(0.025, 0.04, 0.11), vec3(0.13, 0.19, 0.40), vec3(0.78, 0.53, 0.52), 0.62);
  vec3 day = ramp(s, vec3(0.60, 0.77, 0.90), vec3(0.83, 0.89, 0.94), vec3(1.0, 0.90, 0.80), 0.6);
  vec3 sky = mix(day, night, dark);
  float cl = fbm(vec2(p.x * 3.2 - t * 0.012, uv.y * 15.0 + t * 0.004));
  float band = smoothstep(0.18, 0.42, uv.y) * smoothstep(h, 0.46, uv.y);
  vec3 cloud = mix(vec3(1.0, 0.98, 0.96), mix(vec3(0.30, 0.30, 0.50), vec3(0.92, 0.62, 0.58), s * s), dark);
  sky = mix(sky, cloud, smoothstep(0.48, 0.74, cl) * band * mix(0.8, 0.55, dark));
  sky += dark * stars(p, t) * smoothstep(0.42, 0.05, uv.y);
  if (uv.y < h) { return sky; }
  float d = (uv.y - h) / (1.0 - h); float z = 1.0 / (d + 0.05);
  float deep = log(d + 0.035); float fx = p.x * (7.0 + 2.6 * z);
  float w = noise2(vec2(fx * 0.8 + t * 0.10, deep * 13.0 - t * 0.5)) * 0.6 + noise2(vec2(fx * 2.1 - t * 0.16, deep * 27.0 - t * 0.8)) * 0.4;
  vec3 far = mix(vec3(0.86, 0.87, 0.88), vec3(0.47, 0.38, 0.50), dark);
  vec3 near = mix(vec3(0.60, 0.76, 0.84), vec3(0.03, 0.06, 0.14), dark);
  vec3 sea = mix(far, near, smoothstep(0.0, 0.55, d));
  sea += (w - 0.5) * mix(0.10, 0.16, dark) * (1.0 - 0.5 * d);
  float path = exp(-pow((p.x - mx) / (0.035 + 0.20 * d), 2.0));
  float glint = smoothstep(0.52, 0.80, noise2(vec2((p.x - mx) * (22.0 + 5.0 * z) + t * 0.25, deep * 30.0 - t * 1.3)));
  sea += path * (glint * 0.75 + 0.12) * mix(vec3(0.35, 0.28, 0.18), vec3(1.0, 0.85, 0.74), dark) * (1.0 - 0.72 * d);
  float shore = 0.90 + 0.018 * sin(p.x * 7.0 + 1.0) + 0.014 * sin(t * 0.45);
  float foam = noise2(vec2(p.x * 38.0, t * 0.5)) * 0.012;
  vec3 sand = mix(vec3(0.93, 0.88, 0.80), vec3(0.06, 0.06, 0.10), dark);
  sea = mix(sea, sand, smoothstep(shore, shore + 0.006, uv.y));
  sea = mix(sea, mix(vec3(1.0), vec3(0.50, 0.55, 0.70), dark), smoothstep(0.012, 0.0, abs(uv.y - shore + foam)) * 0.7);
  sea = mix(sea, mix(vec3(1.0), vec3(0.32, 0.36, 0.50), dark), smoothstep(0.007, 0.0, abs(uv.y - shore + 0.045 - foam * 1.4 - 0.012 * sin(t * 0.45 + 1.6))) * 0.4);
  return sea;
}
`;

/** Snow falls in both themes. The northern lights are only there at night. */
const AURORA = `
vec3 curtain(vec2 p, float t) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float base = 0.30 + 0.055 * k + 0.055 * sin(p.x * (5.0 + k) + t * (0.16 + 0.05 * k) + k * 2.1) + 0.07 * (noise1(p.x * 5.0 + t * 0.10 + k * 9.0) - 0.5);
    float up = base - p.y;
    float a = up > 0.0 ? exp(-up * (6.5 + 2.0 * k)) : exp(up * 55.0);
    float rays = 0.45 + 0.55 * noise1(p.x * 42.0 + 5.0 * sin(t * 0.12 + p.x * 4.0) + k * 17.0);
    float slow = 0.5 + 0.5 * noise1(p.x * 4.0 - t * 0.22 + k * 5.0);
    sum += a * rays * slow * mix(vec3(0.16, 0.95, 0.62), vec3(0.50, 0.28, 0.95), smoothstep(0.02, 0.26, up)) * (0.75 - 0.16 * k);
  }
  return sum * 0.72;
}
float snow(vec2 p, float t) {
  float s = 0.0;
  for (int i = 0; i < 3; i++) {
    float k = float(i); float sc = 9.0 + 7.0 * k;
    vec2 g = p * sc + vec2(0.35 * sin(t * 0.35 + k * 2.0), -t * (0.75 - 0.08 * k)); vec2 id = floor(g); float r = hash2(id + k * 13.0);
    vec2 c = fract(g) - 0.5 - 0.3 * vec2(sin(r * 60.0 + t * 0.7), cos(r * 40.0));
    s += step(0.62, r) * smoothstep(0.075 + 0.02 * k, 0.0, length(c)) * (0.75 - 0.18 * k);
  }
  return s;
}
float pines(vec2 p, float ground, float size, float gap, float seed, float asp, float clear) {
  if (p.y > ground || p.y < ground - size * 1.1) { return 0.0; }
  float x = p.x / gap; float hit = 0.0;
  for (int i = -1; i < 2; i++) {
    float id = floor(x) + float(i); float r = hash1(id + seed); float tall = size * (0.5 + 0.6 * r);
    float cx = (id + 0.5 + 0.5 * (hash1(id + seed + 7.0) - 0.5)) * gap; float v = (ground - p.y) / tall;
    float tier = 1.0 - fract(v * 8.0); float wide = tall * 0.17 * (1.02 - v) * (0.5 + 0.5 * tier) + 0.0012;
    hit = max(hit, step(0.0, v) * step(v, 1.0) * smoothstep(wide + 0.0012, wide - 0.0012, abs(p.x - cx)) * step(0.15, r) * step(clear, abs(cx / asp - 0.5)));
  }
  return hit;
}
vec3 peak(vec3 col, vec2 p, vec2 top, float lean, float slope, float dark, float far) {
  float y = p.y - top.y; float rough = 0.016 * (noise1(p.y * 46.0 + top.x * 90.0) - 0.5) + 0.007 * (noise1(p.y * 130.0 + top.x * 50.0) - 0.5);
  float spine = top.x + y * lean + rough * 1.8; float edge = 0.010 * (noise1(p.x * 70.0 + top.y * 30.0) - 0.5) + 0.004 * (noise1(p.x * 190.0) - 0.5);
  float inside = y - abs(p.x - top.x) * slope + edge;
  float left = smoothstep(0.0015, -0.0015, p.x - spine);
  float rib = smoothstep(0.50, 0.58, noise2(vec2((p.x - top.x) * 42.0 + y * 30.0 * (left * 2.0 - 1.0), y * 16.0 + top.x * 40.0))) * smoothstep(0.015, 0.07, y);
  vec3 lit = mix(vec3(0.99, 0.985, 0.98), vec3(0.42, 0.66, 0.68), dark); vec3 shade = mix(vec3(0.74, 0.81, 0.90), vec3(0.10, 0.22, 0.30), dark);
  vec3 rock = mix(vec3(0.62, 0.70, 0.81), vec3(0.055, 0.13, 0.19), dark);
  vec3 m = mix(mix(shade, lit, left), rock, rib * mix(0.75, 0.45, left));
  vec3 mist = mix(vec3(0.90, 0.93, 0.97), vec3(0.07, 0.20, 0.25), dark);
  m = mix(m, mist, clamp(far + smoothstep(0.47, 0.62, p.y) * 0.85, 0.0, 1.0));
  return mix(col, m, smoothstep(0.0, 0.002, inside));
}
vec3 backdrop(vec2 p, float asp, float t, float dark) {
  float s = clamp(p.y / 0.62, 0.0, 1.0);
  vec3 col = mix(ramp(s, vec3(0.70, 0.80, 0.91), vec3(0.85, 0.89, 0.95), vec3(0.98, 0.94, 0.94), 0.6), ramp(s, vec3(0.012, 0.03, 0.075), vec3(0.03, 0.10, 0.17), vec3(0.09, 0.24, 0.30), 0.6), dark);
  if (dark > 0.0 && p.y < 0.56) { col += dark * (stars(p, t) * smoothstep(0.55, 0.1, p.y) + curtain(p, t)); }
  if (p.y < 0.42) { return col; }
  col = peak(col, p, vec2(0.03, 0.505), 0.2, 0.72, dark, 0.45); col = peak(col, p, vec2(0.30, 0.490), -0.2, 0.80, dark, 0.45);
  col = peak(col, p, vec2(0.145, 0.445), 0.25, 0.95, dark, 0.12); col = peak(col, p, vec2(0.405, 0.462), -0.12, 1.0, dark, 0.12);
  col = peak(col, p, vec2(0.255, 0.530), 0.3, 0.70, dark, 0.0);
  vec3 wood = mix(vec3(0.66, 0.75, 0.84), vec3(0.018, 0.055, 0.08), dark);
  float hill = 0.612 - 0.022 * ridge(p.x * 9.0, 21.0) * smoothstep(0.1, 0.45, abs(p.x / asp - 0.5)) ;
  col = mix(col, wood, max(pines(p, hill + 0.002, 0.040, 0.0085, 3.0, asp, 0.0), smoothstep(hill, hill + 0.002, p.y)));
  return col;
}
vec3 scene(vec2 uv, float asp, float t, float dark) {
  vec2 p = vec2(uv.x * asp, uv.y); float h = 0.62; vec3 col;
  if (p.y < h) { col = backdrop(p, asp, t, dark); }
  else {
    float d = p.y - h; float rip = (noise2(vec2(p.x * 14.0, log(d + 0.02) * 26.0 - t * 0.7)) - 0.5) * (0.004 + 0.06 * d);
    col = backdrop(vec2(p.x + rip, h - d * 1.15), asp, t, dark) * mix(0.97, 0.66, dark);
    col = mix(col, mix(vec3(0.84, 0.90, 0.95), vec3(0.02, 0.06, 0.10), dark), smoothstep(0.0, 0.36, d) * 0.7);
  }
  if (p.y > 0.62) {
    vec3 tree = mix(vec3(0.50, 0.61, 0.73), vec3(0.010, 0.030, 0.048), dark);
    float shore = 0.865 + 0.03 * sin(uv.x * 4.0 + 0.6) + 0.006 * noise1(p.x * 30.0);
    col = mix(col, mix(tree, col, 0.35), pines(p, shore + 0.012, 0.15, 0.040, 11.0, asp, 0.26));
    col = mix(col, tree, pines(p, shore + 0.016, 0.21, 0.066, 44.0, asp, 0.34));
    col = mix(col, mix(vec3(0.95, 0.97, 0.99), vec3(0.03, 0.075, 0.10), dark), smoothstep(shore, shore + 0.004, p.y));
  }
  return mix(col, vec3(1.0), snow(p, t) * mix(0.9, 0.5, dark));
}
`;

/** Five rows of dunes, from the far ones to the near ones. */
const DESERT = `
vec3 scene(vec2 uv, float asp, float t, float dark) {
  vec2 p = vec2(uv.x * asp, uv.y); float s = clamp(uv.y / 0.62, 0.0, 1.0);
  vec3 col = mix(ramp(s, vec3(0.70, 0.82, 0.89), vec3(0.95, 0.90, 0.84), vec3(1.0, 0.85, 0.72), 0.62), ramp(s, vec3(0.045, 0.03, 0.10), vec3(0.24, 0.12, 0.29), vec3(0.88, 0.46, 0.36), 0.58), dark);
  col += dark * (stars(p, t) + shooting(p, t)) * smoothstep(0.50, 0.12, uv.y);
  float hz = smoothstep(0.55, 0.72, fbm(vec2(p.x * 2.6 - t * 0.010, uv.y * 20.0))) * smoothstep(0.24, 0.42, uv.y) * smoothstep(0.60, 0.48, uv.y);
  col = mix(col, mix(vec3(1.0, 0.96, 0.92), vec3(0.78, 0.38, 0.40), dark), hz * 0.45);
  for (int i = 0; i < 5; i++) {
    float k = float(i); float f = 3.4 + 0.5 * k;
    float x = p.x * f + k * 2.37 + 0.35 * sin(p.x * 4.0 + k);
    float wave = 0.5 + 0.5 * sin(x * 1.9); float sharp = 1.0 - pow(1.0 - wave, 1.6);
    float crest = 0.55 + 0.082 * k - (0.055 + 0.012 * k) * sharp - 0.014 * sin(x * 0.7 + k);
    float side = cos(x * 1.9 + (p.y - crest) * (9.0 - k));
    float lit = smoothstep(-0.25, 0.35, side + 0.15 * sin(p.y * 30.0 + x));
    vec3 light = mix(mix(vec3(0.98, 0.85, 0.72), vec3(0.95, 0.77, 0.61), k / 4.0), mix(vec3(0.74, 0.38, 0.35), vec3(0.30, 0.13, 0.20), k / 4.0), dark);
    vec3 shade = mix(mix(vec3(0.93, 0.77, 0.66), vec3(0.86, 0.66, 0.53), k / 4.0), mix(vec3(0.46, 0.22, 0.32), vec3(0.075, 0.035, 0.09), k / 4.0), dark);
    vec3 dune = mix(shade, light, lit);
    float rip = sin((p.y - crest) * 420.0 / (1.0 + k * 0.35) + 9.0 * noise1(p.x * 22.0 + k) + p.x * 26.0);
    dune *= 1.0 + 0.022 * rip * smoothstep(0.0, 0.03, p.y - crest);
    float blow = noise2(vec2(p.x * 24.0 - t * (1.1 + 0.2 * k), (p.y - crest) * 130.0 + k * 7.0));
    float wisp = smoothstep(0.5, 0.95, blow) * smoothstep(0.022, 0.0, crest - p.y) * step(p.y, crest) * smoothstep(0.35, 0.75, noise1(p.x * 5.0 - t * 0.35 + k * 3.0));
    col = mix(col, light, wisp * 0.55);
    if (p.y < crest) { continue; }
    col = mix(col, dune, smoothstep(crest, crest + 0.0022, p.y));
    float stream = smoothstep(0.62, 0.95, noise2(vec2(p.x * 7.0 - t * 0.75, p.y * 120.0 + k * 11.0))) * step(crest, p.y);
    col = mix(col, light * 1.08, stream * 0.10);
  }
  return mix(col, mix(vec3(0.95, 0.83, 0.72), vec3(0.055, 0.03, 0.075), dark), smoothstep(0.80, 1.0, uv.y) * 0.6);
}
`;

const MAIN = `
half4 main(vec2 pixel) {
  vec2 uv = pixel / size;
  vec3 col = scene(uv, size.x / size.y, time, dark);
  // Hides the steps in the slow gradients.
  col += (hash2(pixel) - 0.5) / 200.0;
  // Keeps white text readable over the ground.
  col *= mix(1.0, 0.55 + 0.45 * smoothstep(1.0, 0.66, uv.y), dark);
  return half4(half3(col), 1.0);
}
`;

const UNIFORMS = "uniform vec2 size; uniform float time; uniform float dark;";
const sourceOf = (scene: string) => `${UNIFORMS}${COMMON}${scene}${MAIN}`;

export const SHADERS = {
  lake: sourceOf(LAKE),
  ocean: sourceOf(OCEAN),
  aurora: sourceOf(AURORA),
  desert: sourceOf(DESERT),
};
