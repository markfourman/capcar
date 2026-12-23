// The look of the Puzzle courses: colour worlds, painted tiles, skies and scenery. All made in code.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { NOISE_GLSL } from '../look/sky.js';
import { surface, fbm, noise2, rng } from '../look/textures.js';

/**
 * One colour world per look. a/b: the floor checks. kind: how tiles are painted. fringe: what hangs off the edges.
 * tree: what grows on the islands. mote: what drifts in the air. sun: direction as x, up, back.
 */
export const LOOKS = {
  meadow: { a: '#4fd03c', b: '#1f9430', side: ['#a8703f', '#6e4526'], kerb: '#ffcc1a', zenith: 0x1b5fd0, horizon: 0xc4ecff, sun: 0xfff1b8, sunDir: [-0.45, 0.42, -0.78], cloud: 0xffffff, shade: 0x9db8e6, sea: 0x0d66b8, rock: 0x94694a, leaf: 0x2fa53a, light: 0xfff4dc, ground: 0x6a7a90, kind: 'grass', fringe: 'grass', tree: 'round', mote: 0xfff6c0, moteDrift: [1.2, 0.3, 0.5], hills: 0x7fb0dc },
  sunset: { a: '#f08a2a', b: '#a0480f', side: ['#7a3a1e', '#4f1f14'], kerb: '#ffe14a', zenith: 0x4a1d96, horizon: 0xffa27a, sun: 0xffe9a0, sunDir: [-0.5, 0.11, -0.86], cloud: 0xff8aa4, shade: 0x7c2f98, sea: 0x6a2688, rock: 0x6e2f4a, leaf: 0xd8486a, light: 0xffd2a4, ground: 0x8a4a80, kind: 'stone', fringe: 'rock', tree: 'round', mote: 0xffc27a, moteDrift: [0.8, 0.5, 0.3], hills: 0xa04a86 },
  bluehour: { a: '#2f5cf0', b: '#0d1e86', side: ['#4a5a86', '#232f56'], kerb: '#38f0ff', zenith: 0x081c58, horizon: 0x8fc2ea, sun: 0xffe6b0, sunDir: [-0.6, 0.2, -0.77], cloud: 0xbcd6ff, shade: 0x3c62a8, sea: 0x0a3570, rock: 0x3a4a68, leaf: 0x2a7a8a, light: 0xdfe9ff, ground: 0x405a90, kind: 'metal', fringe: 'none', tree: 'pine', mote: 0x9fe8ff, moteDrift: [0.4, 0.2, 0.4], hills: 0x35589c, stars: 0.8, rim: 1 },
  candy: { a: '#ff78c8', b: '#a53cc0', side: ['#fff0f8', '#ffb4dc'], kerb: '#4affd0', zenith: 0x1a7ac4, horizon: 0xffd8ec, sun: 0xfff6d0, sunDir: [0.45, 0.38, -0.8], cloud: 0xffffff, shade: 0xe79ad0, sea: 0x0fa0b0, rock: 0x8a5aa8, leaf: 0xff6fb0, light: 0xfff0f6, ground: 0x8a70b0, kind: 'candy', fringe: 'drip', tree: 'lolly', mote: 0xffffff, moteDrift: [0.6, -0.5, 0.4], hills: 0xc89ae0 },
  teal: { a: '#19c8b0', b: '#0a6e6a', side: ['#4a6a7c', '#263e50'], kerb: '#ff6a3a', zenith: 0x063a78, horizon: 0xa4ece0, sun: 0xf0fff0, sunDir: [-0.35, 0.55, -0.76], cloud: 0xeafffb, shade: 0x5aaeae, sea: 0x045a72, rock: 0x4a6a76, leaf: 0x2a9a6a, light: 0xeafcff, ground: 0x3a6a78, kind: 'metal', fringe: 'none', tree: 'palm', mote: 0xd8fff4, moteDrift: [1.4, 0.2, 0.2], hills: 0x4a94a8 },
  lava: { a: '#c8402a', b: '#4a1414', side: ['#4a333c', '#241820'], kerb: '#ffd21f', zenith: 0x12051c, horizon: 0xff6a20, sun: 0xffd070, sunDir: [-0.3, 0.16, -0.94], cloud: 0x8a2a3a, shade: 0x2c0a24, sea: 0x5a0e10, rock: 0x2e1c26, leaf: 0xff6a1a, light: 0xffc8a0, ground: 0x7a3050, kind: 'lava', fringe: 'rock', tree: 'crystal', mote: 0xff8a2a, moteDrift: [0.4, 2.2, 0.3], hills: 0x4a1424, rim: 1 },
  desert: { a: '#f2c063', b: '#c67f34', side: ['#c98a4c', '#8a5228'], kerb: '#ff5a3c', zenith: 0x1f7fd0, horizon: 0xffe2b0, sun: 0xfffbe0, sunDir: [0.35, 0.6, -0.72], cloud: 0xfff6e6, shade: 0xe0b48c, sea: 0x1aa2a8, rock: 0xb87444, leaf: 0x4a9a4a, light: 0xfff2d8, ground: 0xa88a70, kind: 'stone', fringe: 'rock', tree: 'cactus', mote: 0xffe6b0, moteDrift: [2.4, 0.1, 0.6], hills: 0xd8a070 },
  ice: { a: '#d8f4ff', b: '#7cc4ee', side: ['#a8d4ee', '#5a90bc'], kerb: '#ff4a78', zenith: 0x0a2a6a, horizon: 0xc4ecff, sun: 0xffffff, sunDir: [0.5, 0.3, -0.8], cloud: 0xffffff, shade: 0x8fb4dc, sea: 0x0c4a7a, rock: 0x7f9cba, leaf: 0x2e7a66, light: 0xf4fbff, ground: 0x7a9ac0, kind: 'ice', fringe: 'icicle', tree: 'pine', snow: 1, mote: 0xffffff, moteDrift: [0.7, -1.6, 0.4], hills: 0x9cc0e0, stars: 0.3, aurora: 1 },
  neon: { a: '#3a2a78', b: '#17103c', side: ['#2a2050', '#120c2a'], kerb: '#ff3fd0', zenith: 0x060318, horizon: 0x7a2ab4, sun: 0xff9ae0, sunDir: [0, 0.16, -0.98], cloud: 0x4a2a8a, shade: 0x1c0e44, sea: 0x12083a, rock: 0x241a48, leaf: 0x38f0ff, light: 0xd8c8ff, ground: 0x5a40a0, kind: 'neon', fringe: 'none', tree: 'tower', mote: 0x6af0ff, moteDrift: [0.2, 0.8, 0.2], hills: 0x32186a, stars: 1, rim: 1 },
};
export const BIT_COLOUR = { 1: 0xffd21f, 2: 0xc45cff };
export const SWAP_COLOUR = ['#ff2e5c', '#19a6ff'];
export const SEA = -40;
const TAU = Math.PI * 2;

const rgb = (h) => { const c = new THREE.Color(h); const o = {}; c.getRGB(o, THREE.SRGBColorSpace); return [o.r * 255, o.g * 255, o.b * 255]; };
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

const painted = new Map();
/** Two by two floor checks with worn, bevelled edges, in whatever the world is made of. Cached: painting takes a moment. */
export function floorSurface(name, look, size) {
  const key = `${name}:${size}`;
  if (painted.has(key)) return painted.get(key);
  const A = rgb(look.a), B = rgb(look.b), kind = look.kind;
  const big = fbm(11, 4, 4), fine = noise2(23, 128), blades = noise2(31, 64), r = rng(5);
  const tones = [r(), r(), r(), r()];
  const cracks = Array.from({ length: 26 }, () => [r(), r()]);
  const wrap = (d) => Math.abs(d - Math.round(d));
  const cell = (u, v) => {   // distance to the nearest crack line between random points
    let d1 = 9, d2 = 9;
    for (const [x, y] of cracks) { const d = Math.hypot(wrap(u - x), wrap(v - y)); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
    return d2 - d1;
  };
  const out = surface(size, size, (u, v) => {
    const i = u < 0.5 ? 0 : 1, j = v < 0.5 ? 0 : 1, dark = i === j;
    const base = dark ? B : A;
    const du = Math.min((u * 2) % 1, 1 - ((u * 2) % 1)), dv = Math.min((v * 2) % 1, 1 - ((v * 2) % 1)), edge = Math.min(du, dv);
    const n = big(u, v), f = fine(u * 128, v * 128);
    let k = 0.93 + tones[i * 2 + j] * 0.1, h = step(0, 0.035, edge) * 0.5, rough = 0.8, add = 0;
    if (kind === 'grass') {
      const g = blades(u * 64, v * 16) * 0.5 + fine(u * 128, v * 64) * 0.5;
      k *= 0.8 + 0.42 * g + 0.12 * (n - 0.5); h = g * 0.55 + step(0, 0.02, edge) * 0.12; rough = 0.95;
      add = g > 0.86 ? 26 : 0;
    } else if (kind === 'metal' || kind === 'neon') {
      const plate = step(0.045, 0.065, edge), bolt = Math.hypot(du - 0.11, dv - 0.11) < 0.022 ? 1 : 0;
      k *= 0.92 + 0.1 * fine(u * 8, v * 128) + 0.08 * (n - 0.5) - (1 - plate) * 0.22 + bolt * 0.2;
      h = plate * 0.5 + bolt * 0.35; rough = kind === 'neon' ? 0.24 : 0.36 + 0.2 * n;
    } else if (kind === 'ice') {
      const c = cell(u, v);
      k *= 0.95 + 0.1 * n; add = (1 - step(0.002, 0.02, c)) * 46 + f * 6; h = step(0, 0.03, edge) * 0.3 + (1 - step(0, 0.012, c)) * 0.12; rough = 0.12 + 0.25 * n;
    } else if (kind === 'lava') {
      const c = cell(u, v);
      k *= 0.72 + 0.5 * n; h = step(0.004, 0.03, c) * 0.6; rough = 0.85;
      if (c < 0.012 && !dark) return [255, 150 + 80 * n, 40, 0, 0.6];
    } else if (kind === 'candy') {
      const s = Math.sin((u + v) * TAU * 6) > 0.72 ? 1 : 0;
      k *= 0.98 + 0.04 * n; add = s * 26; h = step(0, 0.09, edge) * 0.7; rough = 0.22;
    } else {   // stone
      k *= 0.82 + 0.3 * n + 0.1 * (f - 0.5); h = step(0, 0.03, edge) * 0.55 + n * 0.25 + f * 0.08; rough = 0.85;
    }
    if (kind !== 'grass') k *= 0.72 + 0.28 * step(0.004, 0.03, edge);
    return [clamp(base[0] * k + add, 0, 255), clamp(base[1] * k + add, 0, 255), clamp(base[2] * k + add, 0, 255), h, rough];
  }, 3);
  if (kind === 'lava') {
    // only the cracks glow
    out.emissiveMap = maskTexture(size, (u, v) => { const i = u < 0.5 ? 0 : 1, j = v < 0.5 ? 0 : 1; return i !== j && cell(u, v) < 0.014 ? [255, 120, 20] : [0, 0, 0]; });
  } else if (kind === 'neon') {
    out.emissiveMap = maskTexture(size, (u, v) => { const du = Math.min((u * 2) % 1, 1 - ((u * 2) % 1)), dv = Math.min((v * 2) % 1, 1 - ((v * 2) % 1)); return Math.min(du, dv) < 0.018 ? [90, 60, 255] : [0, 0, 0]; });
  }
  painted.set(key, out);
  return out;
}

function maskTexture(n, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  const d = new ImageData(n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.data.set([...paint((x + 0.5) / n, (y + 0.5) / n), 255], (y * n + x) * 4);
  c.getContext('2d').putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
  return t;
}

/** The sides of a block: v = 1 is the top edge. Blocks of rock, darker towards the bottom, with turf or frost spilling over. */
export function sideSurface(name, look, size) {
  const key = `side:${name}:${size}`;
  if (painted.has(key)) return painted.get(key);
  const A = rgb(look.side[0]), B = rgb(look.side[1]), T = rgb(look.a), n = fbm(41, 4, 4), f = noise2(43, 64), lip = noise2(47, 16), r = rng(9);
  const tones = Array.from({ length: 64 }, r);
  const smooth = look.kind === 'metal' || look.kind === 'neon' || look.kind === 'candy';
  const spill = { grass: 0.24, icicle: 0.16, drip: 0.26 }[look.fringe] || 0;
  const out = surface(size, size, (u, v) => {
    const down = v;   // canvas rows run downwards from the top edge
    if (spill && down < spill * (0.55 + 0.75 * lip(u * 16, 3.5))) {
      const k = 0.78 + 0.35 * f(u * 64, v * 24) - down * 0.6;
      const c = look.fringe === 'drip' ? [255, 246, 252] : look.fringe === 'icicle' ? [240, 250, 255] : T;
      return [c[0] * k, c[1] * k, c[2] * k, 0.8, 0.8].map((x, i) => (i < 3 ? clamp(x, 0, 255) : x));
    }
    const rows = smooth ? 2 : 4, cols = smooth ? 2 : 4;
    const row = Math.floor(down * rows), shift = row % 2 ? 0.5 / cols : 0, col = Math.floor(((u + shift) % 1) * cols);
    const x = ((u + shift) * cols) % 1, y = (down * rows) % 1, edge = Math.min(x, 1 - x, (y * cols) / rows, ((1 - y) * cols) / rows);
    const tone = tones[(row * 7 + col * 3) % 64], h = step(0, smooth ? 0.05 : 0.09, edge);
    const k = (0.84 + 0.24 * (n(u, v) - 0.5) + 0.12 * f(u * 64, v * 64)) * (0.62 + 0.38 * h) * (1.08 - 0.5 * down);
    return [0, 1, 2].map((i) => clamp((B[i] + (A[i] - B[i]) * (0.35 + 0.65 * tone)) * k, 0, 255)).concat([h * 0.6 + n(u, v) * 0.2, smooth ? 0.35 : 0.88]);
  }, 2.5);
  painted.set(key, out);
  return out;
}

/** A painted sky with soft clouds and far hills, over a sea that reflects it. */
export function makeSky(look) {
  const c = (h) => new THREE.Color(h);
  const uniforms = {
    zenith: { value: c(look.zenith) }, horizon: { value: c(look.horizon) }, sunColor: { value: c(look.sun) }, sunDir: { value: new THREE.Vector3(...look.sunDir).normalize() },
    cloudLit: { value: c(look.cloud) }, cloudShade: { value: c(look.shade) }, sea: { value: c(look.sea) }, hills: { value: c(look.hills) }, seaY: { value: SEA }, time: { value: 0 },
    stars: { value: look.stars || 0 }, aurora: { value: look.aurora || 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */`
      varying vec3 vDir;
      uniform vec3 zenith, horizon, sunColor, sunDir, cloudLit, cloudShade, sea, hills;
      uniform float seaY, time, stars, aurora;
      ${NOISE_GLSL}
      vec3 skyAt(vec3 d, float detail){
        float h = max(d.y, 0.);
        vec3 c = mix(horizon, zenith, pow(h, .55));
        float sd = max(dot(d, sunDir), 0.);
        c += sunColor * (pow(sd, 7.)*.2 + pow(sd, 60.)*.45);
        if (stars > 0. && detail > .5) {
          vec2 g = vec2(atan(d.x, -d.z)*70., asin(h)*110.), id = floor(g); float r = hash21(id);
          vec2 o = fract(g) - .5 - (vec2(hash21(id+3.1), hash21(id+7.7)) - .5)*.6;
          c += vec3(.85,.9,1.) * step(.93, r) * smoothstep(.13, .0, length(o)) * (.4 + 1.6*hash21(id+1.3)) * smoothstep(.12, .5, h) * stars * (.75 + .25*sin(time*2. + r*90.));
        }
        if (aurora > 0.) {
          float a = atan(d.x, -d.z), w = vnoise(vec2(a*3. + time*.05, 1.)) * .22 + .3;
          float band = smoothstep(.17, .0, abs(h - w)) * (.45 + .55*vnoise(vec2(a*26. + time*.3, h*3.)));
          c += mix(vec3(.05,.9,.55), vec3(.45,.2,.9), smoothstep(.25, .5, h)) * band * .38;
        }
        vec2 p = d.xz / (h + .22) * vec2(1.05, 1.5);
        float n = fbm4(p + vec2(time*.006, 0.));
        float m = smoothstep(.47, .66, n) * smoothstep(.02, .12, h) * (1. - smoothstep(.45, .95, h));
        float toSun = fbm4(p + vec2(time*.006, 0.) + normalize(sunDir.xz + 1e-4) * .22);
        float lit = clamp(.55 + (n - toSun) * 3.2 + pow(sd, 3.) * .5, 0., 1.);
        c = mix(c, mix(cloudShade, cloudLit, lit), m * .92);
        c += sunColor * smoothstep(.9986, .9991, sd) * 1.6;
        // two rows of hills on the horizon, paler with distance
        float az = atan(d.x, -d.z);
        float far = .035 + .06*vnoise(vec2(az*4. + 9., 2.)) + .018*vnoise(vec2(az*17., 5.));
        float near = .012 + .05*vnoise(vec2(az*6.5 + 31., 7.)) + .012*vnoise(vec2(az*31., 8.));
        c = mix(c, mix(hills, horizon, .62), smoothstep(.003, -.003, h - far));
        c = mix(c, mix(hills, horizon, .3 + .5*smoothstep(.04, .0, h)), smoothstep(.003, -.003, h - near));
        return c;
      }
      void main(){
        vec3 d = normalize(vDir);
        vec3 c;
        if (d.y >= 0.) c = skyAt(d, 1.);
        else {
          float t = (cameraPosition.y - seaY) / max(-d.y, .008);
          vec2 w = cameraPosition.xz + d.xz * t;
          float calm = exp(-t*.0035);
          float r1 = vnoise(w*.16 + vec2(time*.5, time*.2)) + .5*vnoise(w*.41 - time*.6), r2 = vnoise(w*vec2(.05,.24) - time*.25) + .5*vnoise(w*vec2(.2,.7) + time*.5);
          vec3 m = normalize(vec3(d.x + (r1-.75)*.1*calm, -d.y + (r2-.75)*.09*calm, d.z));
          float fres = .12 + .88*pow(1. - clamp(-d.y, 0., 1.), 4.);
          c = mix(sea * (.8 + .35*r1*calm), skyAt(m, 0.), fres * .85);
          float r3 = vnoise(w*vec2(1.1,1.7) + time*vec2(.9,-.7)) * vnoise(w*vec2(.7,1.3) - time*vec2(.6,.8));
          c += sunColor * smoothstep(.42, .62, r3) * pow(max(dot(m, sunDir), 0.), 14.) * 1.1 * (.35 + .65*calm);
          c = mix(c, horizon, smoothstep(.06, 0., -d.y));
        }
        gl_FragColor = vec4(c, 1.);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 20), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

/** Petals, snow, embers or dust drifting past, always around the camera. One draw. */
export function makeMotes(look, count) {
  const box = 46, r = rng(77), pos = new Float32Array(count * 3), size = new Float32Array(count);
  for (let i = 0; i < count; i++) { pos.set([r() * box, r() * box, r() * box], i * 3); size[i] = 0.5 + r(); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('size', new THREE.BufferAttribute(size, 1));
  const uniforms = { time: { value: 0 }, colour: { value: new THREE.Color(look.mote).multiplyScalar(look.rim ? 1.5 : 1) }, drift: { value: new THREE.Vector3(...look.moteDrift) }, scale: { value: 300 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, transparent: true, depthWrite: false,
    vertexShader: `attribute float size; uniform float time, scale; uniform vec3 drift; varying float a;
      void main(){ vec3 p = position + drift*time*(.6+size*.5) + vec3(sin(time*.9+position.y), 0., cos(time*.7+position.x))*.7;
        p = mod(p - cameraPosition, 46.) - 23.; float d = length(p); a = smoothstep(23., 15., d) * smoothstep(2., 5., d);
        vec4 v = viewMatrix * vec4(p + cameraPosition, 1.); gl_Position = projectionMatrix * v; gl_PointSize = clamp(scale * .085 * size / -v.z, 1., 14.); }`,
    fragmentShader: `uniform vec3 colour; varying float a; void main(){ float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(colour, a * .75 * smoothstep(.5, .2, r)); }`,
  });
  const points = new THREE.Points(g, mat);
  points.frustumCulled = false;
  return { points, uniforms };
}

const paintAll = (g, hex) => {
  const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g.index ? g.toNonIndexed() : g;
};

/** What stands on the islands. Roughly one metre tall, base at 0, coloured per vertex so each kind is one draw. */
function treeGeometry(look) {
  const leaf = new THREE.Color(look.leaf), dark = leaf.clone().multiplyScalar(0.72), pale = leaf.clone().lerp(new THREE.Color(0xffffff), 0.22), trunk = 0x6a4228;
  const ball = (r, x, y, z, c) => paintAll(new THREE.IcosahedronGeometry(r, 1).translate(x, y, z), c);
  const list = [];
  switch (look.tree) {
    case 'pine':
      list.push(paintAll(new THREE.CylinderGeometry(0.05, 0.07, 0.3, 6).translate(0, 0.15, 0), trunk));
      for (const [r, y, h] of [[0.34, 0.4, 0.42], [0.27, 0.64, 0.38], [0.18, 0.86, 0.34]]) {
        list.push(paintAll(new THREE.ConeGeometry(r, h, 8).translate(0, y, 0), dark));
        if (look.snow) list.push(paintAll(new THREE.ConeGeometry(r * 0.72, h * 0.66, 8).translate(0, y + h * 0.19, 0), 0xf4fbff));
      }
      break;
    case 'palm':
      list.push(paintAll(new THREE.CylinderGeometry(0.03, 0.055, 0.85, 6).translate(0, 0.42, 0).rotateZ(-0.12), 0x9a7048));
      for (let i = 0; i < 7; i++) list.push(paintAll(new THREE.ConeGeometry(0.075, 0.52, 4).scale(1, 1, 0.3).rotateZ(1.9).translate(0.24, 0, 0).rotateY((i / 7) * TAU).translate(0.1, 0.86, 0), i % 2 ? leaf : dark));
      break;
    case 'cactus':
      list.push(paintAll(new THREE.CapsuleGeometry(0.1, 0.65, 4, 8).translate(0, 0.42, 0), leaf));
      for (const s of [-1, 1]) list.push(paintAll(new THREE.CapsuleGeometry(0.06, 0.2, 3, 6).rotateZ(Math.PI / 2).translate(s * 0.17, 0.42 + s * 0.07, 0), leaf), paintAll(new THREE.CapsuleGeometry(0.06, 0.2, 3, 6).translate(s * 0.28, 0.55 + s * 0.07, 0), pale));
      break;
    case 'crystal':
      for (const [x, z, h, t] of [[0, 0, 0.9, 0.05], [0.16, 0.05, 0.6, -0.35], [-0.15, 0.08, 0.5, 0.4], [0.02, -0.16, 0.42, 0]]) list.push(paintAll(new THREE.ConeGeometry(0.11, h, 5).translate(0, h / 2, 0).rotateZ(t).translate(x, 0, z), x ? dark : pale));
      break;
    case 'lolly':
      list.push(paintAll(new THREE.CylinderGeometry(0.035, 0.035, 0.6, 6).translate(0, 0.3, 0), 0xffffff), ball(0.27, 0, 0.75, 0, leaf), paintAll(new THREE.TorusGeometry(0.2, 0.05, 6, 16).translate(0, 0.75, 0.14), 0xffffff));
      break;
    case 'tower': {
      const lit = [0x38f0ff, 0xff3fd0, 0xffd21f];
      list.push(paintAll(new THREE.BoxGeometry(0.34, 1, 0.34).translate(0, 0.5, 0), 0x1c1440));
      for (let y = 0; y < 7; y++) for (let k = 0; k < 4; k++) list.push(paintAll(new THREE.BoxGeometry(0.24, 0.045, 0.01).translate(0, 0.1 + y * 0.13, 0.175).rotateY((k * Math.PI) / 2), lit[(y * 3 + k) % 3]));
      break;
    }
    default:
      list.push(paintAll(new THREE.CylinderGeometry(0.045, 0.075, 0.5, 6).translate(0, 0.25, 0), trunk), ball(0.27, 0, 0.66, 0, leaf), ball(0.19, 0.19, 0.55, 0.07, dark), ball(0.18, -0.17, 0.58, -0.05, pale), ball(0.15, 0.02, 0.88, 0.04, pale));
  }
  return mergeGeometries(list.map((g) => { g.deleteAttribute('uv'); return g; }));
}

function islandGeometry() {
  // a flat top and a ragged, tapering underside
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, n = noise2(3, 16);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.84 + 0.34 * n((Math.atan2(z, x) / TAU + 0.5) * 16, y * 3 + 4);
    if (y > 0.18) p.setXYZ(i, x * k, 0.18, z * k);
    else p.setXYZ(i, x * k * (1 + y * 0.42), y * 1.75 - 0.14, z * k * (1 + y * 0.42));
  }
  g.computeVertexNormals();
  return g;
}

/** Floating islands and clouds, all clear of the course. */
export function makeScenery(scene, level, look, { islands = 44, clouds = 18 } = {}) {
  const f1 = Math.max(...level.solids.map((s) => s.f1)), x0 = Math.min(...level.solids.map((s) => s.x0)), x1 = Math.max(...level.solids.map((s) => s.x1));
  const rnd = rng(7), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), k = new THREE.Vector3();
  const inst = (geo, mat, n) => { const o = new THREE.InstancedMesh(geo, mat, n); o.count = 0; o.frustumCulled = false; scene.add(o); return o; };
  const put = (o, x, y, f, sx, sy, sz, turn = 0, tip = 0) => { q.setFromEuler(e.set(tip, turn, 0)); m.compose(v.set(x, y, -f), q, k.set(sx, sy, sz)); o.setMatrixAt(o.count++, m); };
  const lamb = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
  const rocks = inst(islandGeometry(), lamb(look.rock), islands);
  const caps = inst(new THREE.CylinderGeometry(0.93, 0.87, 0.12, 14), lamb(look.snow ? '#f4fbff' : look.a, look.rim ? { emissive: look.a, emissiveIntensity: 0.22 } : {}), islands);
  const glowing = look.tree === 'tower' || look.tree === 'crystal';
  const trees = inst(treeGeometry(look), glowing ? new THREE.MeshBasicMaterial({ vertexColors: true }) : new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), islands * 5);
  for (let i = 0; i < islands; i++) {
    const side = i % 2 ? 1 : -1, size = 3 + rnd() * rnd() * 14;
    const x = (side > 0 ? x1 + 20 : x0 - 20) + side * (rnd() * 90 + size), y = -26 + rnd() * 34, f = rnd() * (f1 + 150) - 40, turn = rnd() * TAU, tall = size * (0.8 + rnd() * 0.6);
    put(rocks, x, y, f, size, tall, size, turn);
    put(caps, x, y + tall * 0.18, f, size * 0.95, size * 0.4, size * 0.95, turn);
    const n = 1 + Math.floor(rnd() * 4.4);
    for (let t = 0; t < n; t++) {
      const a = rnd() * TAU, d = rnd() * size * 0.62, s = (look.tree === 'tower' ? 3.4 : 2.2) + rnd() * size * 0.42;
      put(trees, x + Math.cos(a) * d, y + tall * 0.18 + size * 0.018, f + Math.sin(a) * d, s * (look.tree === 'tower' ? 0.75 : 1), s * (0.85 + rnd() * 0.5), s * (look.tree === 'tower' ? 0.75 : 1), rnd() * TAU);
    }
  }
  const puffs = inst(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshLambertMaterial({ color: look.cloud, emissive: look.shade, emissiveIntensity: 0.42, transparent: true, opacity: 0.94 }), clouds * 7);
  for (let c = 0; c < clouds; c++) {
    const side = c % 2 ? 1 : -1, x = (side > 0 ? x1 : x0) + side * (60 + rnd() * 120), y = -18 + rnd() * 52, f = rnd() * (f1 + 220) - 30, size = 4 + rnd() * 7;
    for (let i = 0; i < 7; i++) put(puffs, x + (i - 3) * size * 0.62, y + (Math.abs(i - 3) < 2 ? size * 0.32 * rnd() : 0), f + (rnd() - 0.5) * size, size * (0.95 - Math.abs(i - 3) * 0.17), size * (0.62 - Math.abs(i - 3) * 0.08), size * 0.78);
  }
}

/** Turf, drips, icicles or stones along the outside of the blocks. */
export function makeFringe(scene, level, look, spacing = 0.62) {
  if (look.fringe === 'none') return;
  const shapes = {
    grass: () => mergeGeometries([[-0.13, 0.42, 0.25], [0.02, 0.55, 0], [0.15, 0.38, -0.28]].map(([x, h, t]) => new THREE.ConeGeometry(0.075, h, 3).rotateX(Math.PI).translate(0, -h / 2 + 0.1, 0).rotateZ(t).translate(x, 0, 0.05))),
    icicle: () => mergeGeometries([[-0.15, 0.6], [0.05, 1.05], [0.2, 0.45]].map(([x, h]) => new THREE.ConeGeometry(0.085, h, 5).rotateX(Math.PI).translate(x, -h / 2 + 0.04, 0.05))),
    drip: () => new THREE.CapsuleGeometry(0.17, 0.4, 3, 7).translate(0, -0.2, 0),
    rock: () => new THREE.DodecahedronGeometry(0.2, 0).translate(0, -0.12, 0),
  };
  const colour = { grass: look.a, icicle: '#e6f8ff', drip: '#ffffff', rock: look.side[0] }[look.fringe];
  const spots = [], r = rng(19);
  for (const s of level.solids) {
    if (s.kind !== 'deck') continue;
    const every = look.fringe === 'rock' ? spacing * 2.6 : spacing;
    for (let x = s.x0 + 0.3; x < s.x1; x += every * (0.7 + r() * 0.6)) spots.push([x, s.y1, s.f0, Math.PI * 0], [x, s.y1, s.f1, Math.PI]);
    for (let f = s.f0 + 0.3; f < s.f1; f += every * (0.7 + r() * 0.6)) spots.push([s.x0, s.y1, f, -Math.PI / 2], [s.x1, s.y1, f, Math.PI / 2]);
  }
  // not where two blocks meet
  const free = spots.filter(([x, y, f, t]) => { const ox = x + Math.sin(t) * 0.4, of = f - Math.cos(t) * 0.4; return !level.solids.some((s) => s.kind !== 'wall' && Math.abs(s.y1 - y) < 0.4 && ox > s.x0 && ox < s.x1 && of > s.f0 && of < s.f1); });
  const mesh = new THREE.InstancedMesh(shapes[look.fringe](), new THREE.MeshLambertMaterial({ color: colour, flatShading: look.fringe !== 'drip' }), free.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  free.forEach(([x, y, f, t], i) => {
    const k = 0.75 + r() * 0.6;
    m.compose(new THREE.Vector3(x, y - 0.03, -f), q.setFromEuler(e.set(0, t, 0)), new THREE.Vector3(k, k, k));
    mesh.setMatrixAt(i, m);
    mesh.setColorAt(i, c.setScalar(0.8 + r() * 0.4));
  });
  mesh.frustumCulled = false;
  scene.add(mesh);
}

/** Every block is the top of an island: a rough, tapering underside. */
export function undersideGeometry(level) {
  const list = [], r = rng(29);
  for (const s of level.solids) {
    if (s.kind !== 'deck') continue;
    const w = s.x1 - s.x0, d = s.f1 - s.f0, deep = Math.min(7, 1.2 + Math.min(w, d) * 0.42), nx = Math.max(2, Math.round(w / 3.5)), nd = Math.max(2, Math.round(d / 4.5));
    const g = new THREE.PlaneGeometry(w, d, nx, nd).rotateX(Math.PI / 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), in1 = 1 - Math.abs(x) / (w / 2), in2 = 1 - Math.abs(z) / (d / 2), k = Math.min(1, Math.min(in1 * w, in2 * d) / Math.min(w, d) * 2.6);
      p.setY(i, k > 0.01 ? -deep * k * (0.55 + r() * 0.6) : 0);
    }
    g.translate((s.x0 + s.x1) / 2, s.y0 + 0.02, -(s.f0 + s.f1) / 2);
    list.push(g);
  }
  const g = mergeGeometries(list).toNonIndexed();
  g.computeVertexNormals();
  return g;
}
