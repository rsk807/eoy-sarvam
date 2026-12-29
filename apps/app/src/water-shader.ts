// Draws the water of the water screen and of its card on Home: a picture of the desert, the number of glasses, the cat,
// and the water that covers and bends all of them. `surface` is the same as `surfaceAt` in water-float.ts.
import { MAX_BUBBLES, MAX_DROPS, MAX_RIPPLES } from "@/water-float";

/** Pixels per unit in the pictures of the digits, and the size of one digit in units. */
const DIGIT = { detail: 2, width: 136, above: 108, height: 164 };
/** How wide one picture of the cat is. The happy one is to the right of the other. */
const CAT_PIXELS = 256;

const float = (value: number) => value.toFixed(1);

export const WATER_SHADER = `
uniform shader scene; uniform shader cat; uniform shader numbers;
uniform float2 sky; uniform float lift; uniform float scale; uniform float time; uniform float level; uniform float tilt; uniform float swell; uniform float murk;
uniform float3 ripples[${MAX_RIPPLES}]; uniform float4 drops[${MAX_DROPS}]; uniform float3 bubbles[${MAX_BUBBLES}];
uniform float4 catAt; uniform float catFace; uniform float smile; uniform float4 straw;
uniform float4 tens; uniform float4 ones;
uniform float3 light; uniform float3 middle; uniform float3 deep;
uniform float3 digitTop; uniform float3 digitFoot; uniform float3 digitSide;

float surface(float x) {
  float y = level + tilt * (x / 360.0 - 0.5) + swell * (sin(x * 0.021 + time * 1.5) + 0.6 * sin(x * 0.043 - time * 1.1) + 0.3 * sin(x * 0.09 + time * 2.3));
  for (int i = 0; i < ${MAX_RIPPLES}; i++) {
    float3 r = ripples[i];
    if (r.z != 0.0) {
      float away = abs(x - r.x); float front = away - 170.0 * r.y; float spread = front / (26.0 + 60.0 * r.y);
      y += r.z * (exp(-2.4 * r.y - away * away / 900.0) * cos(9.0 * r.y) + 0.45 * min(1.0, 6.0 * r.y) * exp(-1.3 * r.y - spread * spread) * cos(front * 0.085));
    }
  }
  return y;
}
float2 turned(float2 p, float angle) { float c = cos(angle); float s = sin(angle); return float2(c * p.x + s * p.y, c * p.y - s * p.x); }

/* One digit, a little thick so that it looks solid. at: x, y, angle, digit. */
float4 digit(float2 p, float4 at) {
  if (at.w < 0.0) { return float4(0.0); }
  float2 q = turned(p - at.xy, at.z);
  if (abs(q.x) > ${float(DIGIT.width / 2 - 2)} || q.y < -${float(DIGIT.above)} || q.y > ${float(DIGIT.height - DIGIT.above - 1)}) { return float4(0.0); }
  float2 pixel = float2(at.w * ${float(DIGIT.width)} + q.x + ${float(DIGIT.width / 2)}, q.y + ${float(DIGIT.above)}) * ${float(DIGIT.detail)};
  float face = numbers.eval(pixel).a;
  float side = numbers.eval(pixel - float2(6.0, 6.0)).a;
  float3 color = mix(digitTop, digitFoot, clamp((q.y + 100.0) / 150.0, 0.0, 1.0));
  float a = max(face, side);
  return float4(mix(digitSide * a, color * a, a > 0.0 ? face / a : 0.0), a);
}
float4 digits(float2 p) {
  if (abs(p.y - level) > 190.0) { return float4(0.0); }
  float4 front = digit(p, ones);
  return front + digit(p, tens) * (1.0 - front.a);
}
float3 behind(float2 p) {
  float3 c = scene.eval(clamp((p + float2(0.0, lift)) * scale, float2(0.5), sky - 0.5)).rgb; float4 d = digits(p);
  return c * (1.0 - d.a) + d.rgb;
}
/* A striped straw from the mouth of the cat to the air. straw: x and y of the top, y of the mouth, how much shows. */
float4 theStraw(float2 p) {
  if (straw.w <= 0.0 || p.x > straw.x + 6.0 || p.x < straw.x - 26.0 || p.y < straw.y - 6.0 || p.y > straw.z + 6.0) { return float4(0.0); }
  float2 way = float2(20.0, straw.y - straw.z); float2 e = p - float2(straw.x - 20.0, straw.z);
  float along = clamp(dot(e, way) / dot(way, way), 0.0, 1.0);
  float a = smoothstep(3.9, 2.7, length(e - way * along)) * straw.w;
  float3 color = mix(float3(0.85, 0.33, 0.42), float3(1.0), smoothstep(6.0, 7.0, mod(along * length(way), 14.0)));
  return float4(color * a, a);
}
float4 theCat(float2 p) {
  float4 front = theStraw(p);
  float2 away = abs(p - catAt.xy);
  if (away.x > catAt.w * 0.72 || away.y > catAt.w * 0.72) { return front; }
  float2 q = turned(p - catAt.xy, catAt.z) / catAt.w; q.x /= catFace; q += 0.5;
  if (q.x < 0.01 || q.y < 0.01 || q.x > 0.99 || q.y > 0.99) { return front; }
  return front + cat.eval((q + float2(smile, 0.0)) * ${float(CAT_PIXELS)}) * (1.0 - front.a);
}
/* The net of light on the bottom of a pool. */
float net(float2 uv, float t) {
  float2 p = mod(uv * 6.2832, 6.2832) - 250.0; float2 i = p; float c = 1.0;
  for (int n = 0; n < 4; n++) {
    float k = t * (1.0 - 3.5 / float(n + 1));
    i = p + float2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x));
    c += 1.0 / length(float2(p.x / (sin(i.x + k) / 0.005), p.y / (cos(i.y + k) / 0.005)));
  }
  c = 1.17 - pow(c / 4.0, 1.4);
  return min(pow(abs(c), 8.0), 1.4);
}
/* away: how far inside the water, below zero. out: which way is out of it. */
float3 water(float2 p, float away, float2 outward, float depth) {
  float lens = pow(clamp(1.0 + away / 11.0, 0.0, 1.0), 2.0);
  float2 wobble = float2(sin(p.y * 0.05 + time * 1.7) + 0.5 * sin(p.y * 0.12 - time * 1.2), cos(p.x * 0.045 + time)) * min(depth * 0.05, 3.2);
  float2 seen = p - outward * lens * 20.0 + wobble;
  float4 c = theCat(seen); float3 b = behind(seen) * (1.0 - c.a) + c.rgb;
  float a = 1.0 - exp(-depth / murk);
  float3 tint = mix(mix(light, middle, smoothstep(0.0, 0.6, a)), deep, smoothstep(0.45, 1.0, a));
  float3 color = mix(b * mix(float3(1.0), tint * 1.35, 0.72), tint, mix(0.4, 1.0, a * 0.62));
  float4 d = digits(seen);
  if (d.a > 0.02) { color = mix(color, d.rgb / d.a, d.a * 0.42); }
  float fade = exp(-depth / (murk * 1.1)) * smoothstep(0.0, 14.0, depth);
  color += 0.24 * net(p / 170.0 + float2(time * 0.01, 0.0), time * 0.55) * fade * mix(light, float3(1.0), 0.4);
  float ray = (sin((p.x + depth * 0.42) * 0.045 + time * 0.35) * 0.5 + 0.5) * (sin((p.x + depth * 0.3) * 0.083 - time * 0.27) * 0.5 + 0.5);
  color += 0.13 * ray * exp(-depth / (murk * 1.5)) * smoothstep(0.0, 40.0, depth) * light;
  for (int i = 0; i < ${MAX_BUBBLES}; i++) {
    float3 q = bubbles[i];
    if (q.z > 0.0) {
      float2 e = p - q.xy; float r = length(e);
      color += 0.75 * (0.55 * smoothstep(1.1, 0.0, abs(r - q.z)) + 0.5 * smoothstep(q.z * 0.4, 0.0, length(e + q.z * 0.35)));
    }
  }
  float drop = step(depth, 0.01);
  color *= 1.0 - 0.2 * lens * (1.0 - clamp(-outward.y, 0.0, 1.0)) * drop;
  color = mix(color, mix(light, float3(1.0), 0.75), 0.85 * smoothstep(-2.6, -0.5, away) * (0.35 + 0.65 * abs(outward.y)));
  return color + 0.5 * smoothstep(0.72, 1.0, dot(outward, float2(-0.6, -0.8))) * lens * drop;
}
half4 main(float2 pixel) {
  float2 p = pixel / scale; float soft = 1.0 / scale;
  float top = surface(p.x); float slope = (surface(p.x + 2.0) - top) / 2.0;
  float bent = sqrt(1.0 + slope * slope);
  float away = (top - p.y) / bent; float2 outward = float2(slope, -1.0) / bent;
  for (int i = 0; i < ${MAX_DROPS}; i++) {
    float4 q = drops[i];
    if (q.z > 0.0) {
      float2 e = p - q.xy;
      if (abs(e.x) < 60.0 && abs(e.y) < 90.0) {
        float fast = q.w;
        if (e.y < 0.0) { e.x /= 1.0 - 0.82 * clamp(-e.y / (q.z * (2.0 + 0.75 * fast)), 0.0, 1.0) * fast; e.y /= 1.0 + 1.48 * fast; }
        float r = length(e); float near = min(16.0, q.z * 1.6); float other = r - q.z;
        float mixed = clamp(0.5 + 0.5 * (other - away) / near, 0.0, 1.0);
        away = mix(other, away, mixed) - near * mixed * (1.0 - mixed);
        outward = normalize(mix(e / max(r, 0.001), outward, mixed) + 0.0001);
      }
    }
  }
  float3 color = behind(p);
  /* The surface behind the cat, seen from a little above. */
  if (p.y > level - 90.0 && p.y < top + 2.0) {
    float far = mix(surface(360.0 - p.x) + 2.0 * tilt * (p.x / 360.0 - 0.5), top, 0.35) - 14.0;
    float band = smoothstep(far - soft, far + soft, p.y);
    if (band > 0.0) {
      float down = clamp((p.y - far) / max(top - far, 1.0), 0.0, 1.0);
      float3 mirrored = behind(float2(p.x + 4.0 * sin(p.y * 0.8 + time * 2.0), 2.0 * far - p.y - 6.0));
      float3 c = mix(mix(mirrored, light, 0.45), middle, down * 0.55);
      c += 0.35 * smoothstep(1.4, 0.0, abs(p.y - far - 0.6));
      c += 0.13 * pow(0.5 + 0.5 * sin(p.x * 0.11 + sin(p.y * 0.7 + time) * 1.6 + time * 1.3), 8.0);
      color = mix(color, c, band * 0.93);
    }
  }
  float4 c = theCat(p); color = color * (1.0 - c.a) + c.rgb;
  float wet = smoothstep(soft, -soft, away);
  if (wet > 0.0) { color = mix(color, water(p, away, outward, max(0.0, p.y - top)), wet); }
  return half4(half3(color), 1.0);
}
`;
