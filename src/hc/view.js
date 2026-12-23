// Draws a Puzzle course: blocks, car, camera and effects. Colours and scenery are in art.js, hazards in hazards.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOOKS, BIT_COLOUR, SWAP_COLOUR, floorSurface, sideSurface, makeSky, makeMotes, makeScenery, makeFringe, undersideGeometry } from './art.js';
import { Hazards } from './hazards.js';
import { buildCar } from '../look/carModel.js';
import { offsetAt, loopPoint, loopSlope, loopFlare, HC } from './sim.js';

export { LOOKS, BIT_COLOUR, SWAP_COLOUR };


const CAR_SCALE = 0.9;
const TAU = Math.PI * 2;

function canvasTexture(size, draw) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const checker = (a, b) => canvasTexture(256, (g, n) => {
  g.fillStyle = a; g.fillRect(0, 0, n, n);
  g.fillStyle = b; g.fillRect(0, 0, n / 2, n / 2); g.fillRect(n / 2, n / 2, n / 2, n / 2);
});
const halves = (a, b) => canvasTexture(64, (g, n) => { g.fillStyle = a; g.fillRect(0, 0, n, n); g.fillStyle = b; g.fillRect(0, 0, n / 2, n); });
const stripes = (a, b) => canvasTexture(256, (g, n) => {
  g.fillStyle = a; g.fillRect(0, 0, n, n);
  g.fillStyle = b;
  for (let x = -n; x < n * 2; x += n / 2) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + n / 4, 0); g.lineTo(x + n / 4 - n, n); g.lineTo(x - n, n); g.fill(); }
});
const chevrons = (bg, fg) => canvasTexture(256, (g, size) => {
  const n = 64; g.scale(size / n, size / n);
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, n, n); }
  g.strokeStyle = fg; g.lineWidth = 9;
  for (let y = 8; y < n; y += 32) { g.beginPath(); g.moveTo(4, y + 17); g.lineTo(n / 2, y); g.lineTo(n - 4, y + 17); g.stroke(); }
});
const cracked = () => canvasTexture(256, (g, size) => {
  const n = 64; g.scale(size / n, size / n);
  g.fillStyle = '#ffc266'; g.fillRect(0, 0, n, n);
  g.strokeStyle = '#7a4018'; g.lineWidth = 4; g.strokeRect(2, 2, n - 4, n - 4);
  g.lineWidth = 2; g.beginPath();
  g.moveTo(5, 15); g.lineTo(24, 26); g.lineTo(20, 43); g.lineTo(31, 61);
  g.moveTo(24, 26); g.lineTo(46, 20); g.lineTo(61, 31);
  g.moveTo(46, 20); g.lineTo(42, 4);
  g.stroke();
});
const bars = (colour) => canvasTexture(128, (g, size) => {
  const n = 32; g.scale(size / n, size / n);
  g.clearRect(0, 0, n, n);
  g.fillStyle = colour; g.fillRect(4, 0, 12, n); g.fillRect(0, 0, n, 4);
  g.fillStyle = 'rgba(20,12,30,.55)'; g.fillRect(16, 4, 16, n - 4); g.fillRect(0, 4, 4, n - 4);
});
const glowDot = () => canvasTexture(64, (g, n) => {
  const r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.45, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, n, n);
});

/** A box whose top texture lines up with the world, repeating every `tile` metres. */
function slab(w, h, d, tile, cx = 0, cf = 0, walls = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  const uv = g.attributes.uv, n = g.attributes.normal, p = g.attributes.position;
  for (let i = 0; i < uv.count; i++) {
    if (Math.abs(n.getY(i)) > 0.5) uv.setXY(i, (p.getX(i) + cx) / tile, (cf - p.getZ(i)) / tile);
    else uv.setXY(i, uv.getX(i) * (Math.abs(n.getX(i)) > 0.5 ? d : w) / (walls || tile), walls ? 1 - (1 - uv.getY(i)) * h / walls : uv.getY(i) * h / tile);
  }
  return g;
}

/** Stripes that run along the length of a thin bar. */
function alongUV(g, tile) {
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) + p.getZ(i)) / tile, 0.5);
  return g;
}

/** Half the width of a loop's track: a wide mouth, then narrow enough to pass itself. */
const loopHalf = (l, k) => 1.95 + (l.w - 0.85) * loopFlare(k);

/** The track at k: middle point, which way it runs, and which way is up off its surface. */
function loopFrame(l, k) {
  const p = loopPoint(l, k, 0, {}), d = loopSlope(l, k), side = Math.hypot(d.f, d.y);
  return { p, f: d.f / side, y: d.y / side, x: d.x / side };
}

/** A strip following a loop. lift moves it outwards, away from the driving side. */
function ribbon(l, lift, tile) {
  const N = 120, pos = [], uv = [], idx = [];
  let len = 0, prev = null;
  for (let i = 0; i <= N; i++) {
    const { p, f, y } = loopFrame(l, i / N), half = loopHalf(l, i / N);
    const py = p.y - f * lift, pf = p.f + y * lift;
    if (prev) len += Math.hypot(p.x - prev.x, py - prev.y, pf - prev.f);
    prev = { x: p.x, y: py, f: pf };
    for (const side of [-1, 1]) { pos.push(p.x + side * half, py, -pf); uv.push((side * half) / tile, len / tile); }
  }
  for (let i = 0; i < N; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export class HcView {
  constructor(view) {
    this.view = view;   // shares the renderer and the screen effects
    this.camera = new THREE.PerspectiveCamera(65, 1, 0.5, 4000);
    this.scene = null;
    this.zoom = 1;
    this.camYaw = 0;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.e = new THREE.Euler();
    this.v = new THREE.Vector3();
    this.one = new THREE.Vector3(1, 1, 1);
    this.tmp = { x: 0, y: 0, f: 0 };
  }

  dispose() {
    this.scene?.traverse((o) => {
      o.geometry?.dispose?.();
      for (const m of [o.material].flat()) { if (!m) continue; m.map?.dispose(); m.dispose(); }
    });
    this.scene = null;
  }

  load(level, kind = 'cap') {
    this.dispose();
    this.level = level;
    const look = (this.look = LOOKS[level.look] || LOOKS.meadow);
    const scene = (this.scene = new THREE.Scene());
    const q = this.view.quality.name, low = q === 'low', size = low ? 256 : 512;
    scene.fog = new THREE.FogExp2(look.horizon, 0.0021);
    this.sky = makeSky(look);
    scene.add(this.sky.mesh);
    this.skyLight?.dispose();
    this.skyLight = this.lightFrom(this.sky.mesh);
    this.sun = new THREE.DirectionalLight(look.light, 2.5);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(q === 'high' ? 2048 : 1024);
    Object.assign(this.sun.shadow.camera, { left: -24, right: 24, top: 24, bottom: -24, near: 1, far: 120 });
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.radius = 2.5;
    scene.add(this.sun, this.sun.target, new THREE.HemisphereLight(0xffffff, look.ground, look.rim ? 1.0 : 1.15));

    const flat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
    const std = (extra) => new THREE.MeshStandardMaterial({ envMap: this.skyLight.texture, envMapIntensity: 0.5, metalness: 0, roughness: 0.6, ...extra });
    const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
    const shiny = ['metal', 'neon'].includes(look.kind) ? 0.35 : 0;
    const floor = floorSurface(level.look, look, size), sides = sideSurface(level.look, look, low ? 128 : 256);
    const painted = (maps, extra) => (low ? new THREE.MeshLambertMaterial({ map: maps.map, emissiveMap: maps.emissiveMap || null, emissive: maps.emissiveMap ? 0xffffff : 0 }) : std({ ...maps, roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8), emissive: maps.emissiveMap ? 0xffffff : 0, emissiveIntensity: 1.5, ...extra }));
    this.mats = {
      top: painted(floor, { metalness: shiny, envMapIntensity: ['ice', 'candy', 'metal', 'neon'].includes(look.kind) ? 0.9 : 0.4 }),
      side: painted(sides, { metalness: shiny * 0.6 }),
      under: flat(new THREE.Color(look.side[1]).multiplyScalar(0.8)),
      move: std({ map: chevrons('#1f63ff', '#eaf6ff'), emissive: 0x0a2050, roughness: 0.35 }),
      moveSide: std({ color: 0x1c3f9f, roughness: 0.4 }),
      crumble: std({ map: cracked(), emissive: 0x2a1400, roughness: 0.9 }),
      crumbleSide: flat(0xa86a2c),
      wall: std({ map: chevrons('#ff6a00', '#fff06a'), emissive: 0x7a3000, roughness: 0.4 }),
      wallSide: std({ color: 0xe05a08, emissive: 0x4a1800, roughness: 0.45 }),
      kerb: std({ map: halves(look.kerb, '#ffffff'), emissive: 0x282828, roughness: 0.35 }),
      trim: basic(0xffffff),
      hazard: std({ map: stripes('#ffd21f', '#15151a'), emissive: 0x2a2204, roughness: 0.5 }),
      red: basic(0xff2038),
      white: std({ color: 0xffffff, emissive: 0x333333, roughness: 0.4 }),
      dark: std({ color: 0x2a2d36, metalness: 0.5, roughness: 0.4 }),
      yellow: basic(new THREE.Color(0xffe14a).multiplyScalar(1.25)),
      rim: basic(new THREE.Color(look.kerb).multiplyScalar(1.7)),
      line: basic(0xff4060, { transparent: true, opacity: 0.55, depthWrite: false }),
    };
    this.glowMap = glowDot();
    this.glows = [];

    this.blocks = level.solids.map((s) => this.makeBlock(s));
    this.makeEdges(level);
    this.hazards = new Hazards(this, level, look);
    for (const m of [this.hazards.steel, this.hazards.iron, this.hazards.capMat]) { m.envMap = this.skyLight.texture; m.envMapIntensity = 0.9; }
    this.crushers = this.hazards.crushers;
    this.pads = level.pads.map((p) => this.makePad(p));
    this.buttons = level.buttons.map((b) => this.makeButton(b));
    this.loopMats = [];
    this.loopMeshes = [];
    level.loops.forEach((l) => this.makeLoop(l, look));
    this.makeGoal(level.goal);
    this.add(undersideGeometry(level), this.mats.under, 0, 0, 0, false);
    makeScenery(scene, level, look, { islands: low ? 26 : 44, clouds: low ? 9 : 18 });
    if (!low) makeFringe(scene, level, look, q === 'high' ? 0.55 : 0.9);
    this.motes = makeMotes(look, low ? 60 : 160);
    scene.add(this.motes.points);
    this.makeEffects();
    this.loopBlend = 0;
    this.loopRef = null;

    this.car = buildCar(kind);
    this.car.group.scale.setScalar(CAR_SCALE);
    this.lightPaint();
    scene.add(this.car.group);

    // the shadow shows where you are about to land
    this.shadow = new THREE.Mesh(new THREE.CircleGeometry(1.05, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.ring = new THREE.Mesh(new THREE.RingGeometry(1.25, 1.45, 32).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.shadow.renderOrder = this.ring.renderOrder = 3;
    this.fitShadow();
    scene.add(this.shadow, this.ring);

    this.makeDebris(this.car.colour);
    this.makeMarks();
    this.makeGhosts();
    this.snap();
    this.view.renderer.compile(scene, this.camera);
  }

  add(geo, mat, x, y, f, cast = true) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, -f);
    m.castShadow = cast; m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  glow(x, y, f, size, color, opacity = 0.8) {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.glowMap, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    sprite.scale.setScalar(size);
    sprite.position.set(x, y, -f);
    this.scene.add(sprite);
    return sprite;
  }

  makeBlock(s) {
    const w = s.x1 - s.x0, h = s.y1 - s.y0, d = s.f1 - s.f0;
    const cx = (s.x0 + s.x1) / 2, cf = (s.f0 + s.f1) / 2;
    const M = this.mats;
    const b = { s, anim: 0 };
    let faces, geo;
    if (s.kind === 'wall') {
      const face = M.wall.clone(), edge = M.wallSide.clone();
      faces = [face, face, edge, M.under, edge, edge];
      geo = slab(w, h, d, 3);
    } else if (s.kind === 'crumble') {
      faces = [M.crumbleSide, M.crumbleSide, M.crumble, M.under, M.crumbleSide, M.crumbleSide];
      geo = slab(w - 0.12, h, d - 0.12, Math.max(w, d));
    } else if (s.kind === 'move') {
      faces = [M.moveSide, M.moveSide, M.move, M.under, M.moveSide, M.moveSide];
      geo = slab(w, h, d, 4);
    } else if (s.kind === 'swap') {
      const colour = SWAP_COLOUR[s.phase];
      const top = new THREE.MeshBasicMaterial({ map: checker(colour, s.phase ? '#0a5ab8' : '#b00c3c'), transparent: true, color: new THREE.Color(1.12, 1.12, 1.12) });
      const edge = new THREE.MeshLambertMaterial({ color: colour, transparent: true });
      faces = [edge, edge, top, edge, edge, edge];
      geo = slab(w, h, d, 4, cx, cf);
      b.fade = [top, edge];
    } else if (s.kind === 'gate') {
      const colour = BIT_COLOUR[s.bit];
      const panel = new THREE.MeshBasicMaterial({ map: bars(`#${colour.toString(16).padStart(6, '0')}`), transparent: true, side: THREE.DoubleSide });
      faces = panel;
      geo = slab(w, h, d, 1.5);
    } else if (s.kind === 'bridge') {
      const colour = `#${BIT_COLOUR[s.bit].toString(16).padStart(6, '0')}`;
      const top = new THREE.MeshLambertMaterial({ map: checker(colour, '#6a2a9a'), emissive: 0x1c0a2a });
      faces = [M.under, M.under, top, M.under, M.under, M.under];
      geo = slab(w, h, d, 3, cx, cf);
    } else {
      faces = [M.side, M.side, M.top, M.under, M.side, M.side];
      geo = slab(w, h, d, 6, cx, cf, 2.4);
    }
    const mesh = this.add(geo, faces, cx, (s.y0 + s.y1) / 2, cf, s.kind !== 'deck' && s.kind !== 'swap');
    b.mesh = mesh;
    b.home = mesh.position.clone();
    if (s.kind === 'move') {
      mesh.add(new THREE.Mesh(this.outline(w, d, h / 2, 0.26), M.trim));
    }
    // outlines that stay put, so you can see where a block will be
    if (s.kind === 'swap' || s.kind === 'bridge' || s.kind === 'gate') {
      const colour = s.kind === 'swap' ? SWAP_COLOUR[s.phase] : BIT_COLOUR[s.bit];
      const frame = new THREE.Mesh(this.outline(w, d, 0, s.kind === 'gate' ? 0.3 : 0.28), new THREE.MeshBasicMaterial({ color: colour }));
      frame.position.set(cx, s.kind === 'gate' ? s.y0 : s.y1, -cf);
      this.scene.add(frame);
      b.frame = frame;
    }
    if (s.kind === 'gate') {
      mesh.add(new THREE.Mesh(this.outline(w, d, h / 2, 0.3), M.trim));
      b.gem = this.add(new THREE.OctahedronGeometry(1.1, 0), new THREE.MeshLambertMaterial({ color: BIT_COLOUR[s.bit], emissive: BIT_COLOUR[s.bit], emissiveIntensity: 0.45, flatShading: true }), cx, s.y1 + 1.8, cf, false);
      b.glow = this.glow(cx, s.y1 + 1.8, cf, 4.5, BIT_COLOUR[s.bit], 0.6);
    }
    if (s.kind === 'wall') mesh.add(new THREE.Mesh(this.outline(w, d, h / 2, 0.24), M.trim));
    return b;
  }

  outline(w, d, top, t = 0.22) {
    const bar = (bw, bd, x, z) => new THREE.BoxGeometry(bw, 0.07, bd).translate(x, top + 0.02, z);
    return mergeGeometries([bar(w, t, 0, d / 2 - t / 2), bar(w, t, 0, -d / 2 + t / 2), bar(t, d, w / 2 - t / 2, 0), bar(t, d, -w / 2 + t / 2, 0)]);
  }

  /** Racing kerbs round every block, and a striped strip wherever the route leaves one for thin air. */
  makeEdges(level) {
    const lips = [];
    for (const s of level.solids) {
      if (s.kind !== 'deck') continue;
      lips.push(this.outline(s.x1 - s.x0, s.f1 - s.f0, 0, 0.45).translate((s.x0 + s.x1) / 2, s.y1, -(s.f0 + s.f1) / 2));
    }
    this.add(alongUV(mergeGeometries(lips), 2.4), this.mats.kerb, 0, 0, 0, false);
    if (this.look.rim) {
      // a lit strip just under the edge
      const rims = level.solids.filter((s) => s.kind === 'deck').map((s) => this.outline(s.x1 - s.x0 + 0.1, s.f1 - s.f0 + 0.1, 0, 0.12).translate((s.x0 + s.x1) / 2, s.y1 - 0.24, -(s.f0 + s.f1) / 2));
      this.add(mergeGeometries(rims), this.mats.rim, 0, 0, 0, false);
    }
    const on = (x, f, y) => level.solids.find((s) => s.kind !== 'wall' && s.kind !== 'gate' && Math.abs(s.y1 - y) < 2 && x >= s.x0 && x <= s.x1 && f >= s.f0 && f <= s.f1);
    const inLoop = (f) => level.loops.some((l) => f > l.f - 1 && f < l.f + l.len + 1);
    const pts = [level.start, ...level.route];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i], b = pts[i + 1], len = Math.hypot(b.x - a.x, b.f - a.f);
      if (!len) continue;
      const ux = (b.x - a.x) / len, uf = (b.f - a.f) / len;
      let last = null;
      for (let d = 0; d <= len; d += 0.5) {
        const x = a.x + ux * d, f = a.f + uf * d, s = on(x, f, a.y ?? 0);
        if (last && !s && last.s.kind === 'deck' && !inLoop(last.f)) {
          const wide = Math.min(6, (Math.abs(ux) > Math.abs(uf) ? last.s.f1 - last.s.f0 : last.s.x1 - last.s.x0) - 0.6);
          const g = slab(wide, 0.03, 1.7, 1.7);
          const m = this.add(g, this.mats.hazard, last.x - ux * 0.9, last.s.y1 + 0.06, last.f - uf * 0.9, false);
          m.rotation.y = -Math.atan2(ux, uf);
        }
        last = s ? { s, x, f } : null;
      }
    }
  }

  /** A loop: checkered inside, bright rails, arrows and two posts to line up on. */
  makeLoop(l, look) {
    const half = loopHalf(l, 0), M = this.mats;
    const inner = new THREE.MeshStandardMaterial({ map: checker(look.a, look.b), side: THREE.DoubleSide, emissive: 0x181818, roughness: 0.5, envMap: this.skyLight.texture, envMapIntensity: 0.5 });
    const outer = new THREE.MeshLambertMaterial({ color: new THREE.Color(look.side[0]), side: THREE.DoubleSide });
    const deck = this.add(ribbon(l, 0, 5), inner, 0, 0, 0);
    deck.receiveShadow = false;
    this.loopMeshes.push(deck);
    this.add(ribbon(l, 0.5, 5), outer, 0, 0, 0, false);
    this.loopMats[l.id] = [inner, outer];
    const p = {};
    for (const side of [-1, 1]) {
      const pts = [];
      for (let i = 0; i <= 64; i++) { loopPoint(l, i / 64, 0, p); pts.push(new THREE.Vector3(p.x + side * (loopHalf(l, i / 64) + 0.1), p.y, -p.f)); }
      this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 128, 0.24, 6), M.yellow, 0, 0, 0, false);
      this.add(new THREE.CylinderGeometry(0.28, 0.28, 4, 8), M.white, l.x + side * (half + 0.5), l.y + 2, l.f - 1.5);
      this.glow(l.x + side * (half + 0.5), l.y + 4.3, l.f - 1.5, 3, 0x38f0ff);
    }
    const arrows = chevrons(null, '#ffffff');
    arrows.repeat.set(1, 2);
    const g = new THREE.PlaneGeometry(l.w * 1.5, 9).rotateX(-Math.PI / 2);
    this.add(g, new THREE.MeshBasicMaterial({ map: arrows, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), l.x, l.y + 0.06, l.f - 6, false);
  }

  /** Drive over the pad to press it. The crystal above it is the same colour as what it changes. */
  makeButton(b) {
    const colour = BIT_COLOUR[b.bit];
    const r = (b.x1 - b.x0) / 2;
    const pad = this.add(new THREE.CylinderGeometry(r, r + 0.15, 0.12, 8), new THREE.MeshBasicMaterial({ color: colour }), b.x, b.y, b.f, false);
    this.add(new THREE.RingGeometry(r + 0.5, r + 0.95, 24).rotateX(-Math.PI / 2), this.mats.trim, b.x, b.y + 0.07, b.f, false);
    const gem = this.add(new THREE.OctahedronGeometry(0.85, 0), new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.45, flatShading: true }), b.x, b.y + 3, b.f, false);
    const glow = this.glow(b.x, b.y + 3, b.f, 4.5, colour, 0.65);
    return { b, pad, gem, glow };
  }

  slab(w, h, d, tile) { return slab(w, h, d, tile); }

  makePad(p) {
    const w = p.x1 - p.x0, d = p.f1 - p.f0;
    const map = p.kind === 'jump' ? chevrons('#ffcf1a', '#7a2f00') : chevrons('#0e3f56', '#38f0ff');
    this.glow((p.x0 + p.x1) / 2, p.y + 0.8, (p.f0 + p.f1) / 2, Math.min(w, d) * 1.4, p.kind === 'jump' ? 0xffb000 : 0x38f0ff, 0.55);
    const mesh = this.add(slab(w - 0.6, 0.06, d - 0.2, Math.min(w, d)), new THREE.MeshBasicMaterial({ map }), (p.x0 + p.x1) / 2, p.y + 0.03, (p.f0 + p.f1) / 2, false);
    return { p, mesh };
  }

  makeGoal(g) {
    const w = g.x1 - g.x0, cx = (g.x0 + g.x1) / 2;
    const flag = canvasTexture(64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#111'; c.fillRect(0, 0, 32, 32); c.fillRect(32, 32, 32, 32); });
    const white = new THREE.MeshBasicMaterial({ map: flag });
    this.add(slab(w, 0.05, 2.4, 2.4), white, cx, g.y + 0.04, g.f0 + 1.2, false);
    for (const x of [g.x0 + 0.3, g.x1 - 0.3]) this.add(new THREE.BoxGeometry(0.5, 5.4, 0.5), this.mats.dark, x, g.y + 2.7, g.f0 + 1.2);
    this.add(slab(w - 0.4, 1.2, 0.4, 0.8), white, cx, g.y + 5, g.f0 + 1.2);
    const beam = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
    this.add(new THREE.BoxGeometry(w - 1, 40, 0.1), beam, cx, g.y + 20, g.f0 + 1.2, false).castShadow = false;
  }

  /** Tyre marks that stay from try to try, and sparks when the back end is working. */
  makeEffects() {
    this.skids = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.3, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x0c0810, transparent: true, opacity: 0.42, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 700);
    this.sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.16, 0.16, 0.16), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 60);
    const tints = [0xffe14a, 0xff7a1a, 0xffffff].map((c) => new THREE.Color(c));
    this.flecks = [];
    for (let i = 0; i < 60; i++) {
      this.sparks.setColorAt(i, tints[i % 3]);
      this.sparks.setMatrixAt(i, this.m.makeScale(0, 0, 0));
      this.flecks.push({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 });
    }
    this.skids.frustumCulled = this.sparks.frustumCulled = false;
    this.scene.add(this.skids, this.sparks);
    this.clearSkids();
  }

  clearSkids() {
    if (!this.skids) return;
    this.skids.count = 0;
    this.skidded = 0;
    this.lastSkid = null;
    this.nextFleck = 0;
  }

  effects(sim, car, dt, braking) {
    const spec = this.car.spec, turning = Math.abs(car.u || 0) > 0.6;
    const sliding = car.mode === 'ground' && car.v > 6 && (turning || braking);
    const sx = Math.cos(car.yaw), sf = -Math.sin(car.yaw), bx = -Math.sin(car.yaw), bf = -Math.cos(car.yaw);
    const rx = car.x + bx * spec.skid.z * CAR_SCALE, rf = car.f + bf * spec.skid.z * CAR_SCALE;
    const on = sim.level?.solids[car.on];
    const marking = sliding && on && on.kind === 'deck';
    const wheels = spec.skid.x < 0.3 ? [0] : [-1, 1];
    if (marking && this.lastSkid) {
      const dx = rx - this.lastSkid.x, df = rf - this.lastSkid.f, len = Math.hypot(dx, df);
      if (len > 0.45) {
        if (len < 3) {
          this.q.setFromEuler(this.e.set(0, -Math.atan2(dx, df), 0));
          for (const w of wheels) {
            const off = w * spec.skid.x * CAR_SCALE;
            this.m.compose(this.v.set((rx + this.lastSkid.x) / 2 + sx * off, car.y + 0.09, -((rf + this.lastSkid.f) / 2 + sf * off)), this.q, this.one.set(1, 1, len * 1.15));
            this.skids.setMatrixAt(this.skidded++ % 700, this.m);
          }
          this.one.set(1, 1, 1);
          this.skids.count = Math.min(700, this.skidded);
          this.skids.instanceMatrix.needsUpdate = true;
        }
        this.lastSkid = { x: rx, f: rf };
      }
    } else this.lastSkid = marking ? { x: rx, f: rf } : null;

    if (sliding && car.v > 14) {
      for (let n = 0; n < 2; n++) {
        const b = this.flecks[this.nextFleck++ % 60];
        const off = (Math.random() < 0.5 ? -1 : 1) * spec.skid.x * CAR_SCALE;
        b.p.set(rx + sx * off, car.y + 0.15, -(rf + sf * off));
        b.v.set(bx * 6 + (Math.random() - 0.5) * 7, 1 + Math.random() * 5, -(bf * 6 + (Math.random() - 0.5) * 7));
        b.life = 0.18 + Math.random() * 0.2;
      }
    }
    this.flecks.forEach((b, i) => {
      if (b.life > 0) { b.life -= dt; b.v.y -= 22 * dt; b.p.addScaledVector(b.v, dt); }
      const k = b.life > 0 ? 1 : 0;
      this.m.makeScale(k, k, k).setPosition(b.p);
      this.sparks.setMatrixAt(i, this.m);
    });
    this.sparks.instanceMatrix.needsUpdate = true;
  }

  /** A different ride on the course that is already built. */
  setCar(kind) {
    if (!this.car) return;
    const old = this.car;
    this.car = buildCar(kind);
    this.car.group.scale.setScalar(CAR_SCALE);
    this.lightPaint();
    this.car.group.position.copy(old.group.position);
    this.car.group.rotation.copy(old.group.rotation);
    this.scene.add(this.car.group);
    this.scene.remove(old.group);
    old.dispose();
    this.scene.remove(this.debris);
    this.makeDebris(this.car.colour);
    this.fitShadow();
    this.scene.remove(this.ghosts);
    this.makeGhosts();
  }

  lightFrom(mesh) {
    const pmrem = new THREE.PMREMGenerator(this.view.renderer), only = new THREE.Scene();
    const copy = new THREE.Mesh(mesh.geometry, mesh.material);
    copy.frustumCulled = false;
    only.add(copy);
    const out = pmrem.fromScene(only, 0.02, 0.1, 200);
    pmrem.dispose();
    return out;
  }

  /** Shiny paint needs something to reflect, or it reads far darker than its real colour. */
  lightPaint() {
    if (!this.studio) {
      const pmrem = new THREE.PMREMGenerator(this.view.renderer);
      this.studio = pmrem.fromScene(new RoomEnvironment(), 0.04);
      pmrem.dispose();
    }
    for (const m of Object.values(this.car.mats)) {
      if (!m.isMeshStandardMaterial) continue;
      m.envMap = this.studio.texture;
      m.envMapIntensity = 0.6;
    }
  }

  fitShadow() {
    const [w, l] = this.car.spec.shadow;
    this.shadow.scale.set(w, 1, l);
  }

  makeDebris(paint) {
    const n = 26;
    this.debris = new THREE.InstancedMesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshBasicMaterial(), n);
    const colours = [new THREE.Color(paint), new THREE.Color(0xff7a1a), new THREE.Color(0x202026), new THREE.Color(0xffe14a)];
    this.bits = [];
    for (let i = 0; i < n; i++) { this.debris.setColorAt(i, colours[i % 4]); this.bits.push({ p: new THREE.Vector3(), v: new THREE.Vector3() }); }
    this.debris.visible = false;
    this.debris.frustumCulled = false;
    this.scene.add(this.debris);
    this.boom = 0;
  }

  explode(x, y, f, yaw, speed) {
    this.boom = 0.9;
    this.debris.visible = true;
    for (const b of this.bits) {
      b.p.set(x, y + 0.6, -f);
      b.v.set((Math.random() - 0.5) * 16 + Math.sin(yaw) * speed * 0.25, Math.random() * 14, (Math.random() - 0.5) * 16 - Math.cos(yaw) * speed * 0.25);
    }
  }

  /** A scorch mark where each try ended, so you can see where it keeps going wrong. */
  makeMarks() {
    this.marks = new THREE.InstancedMesh(new THREE.CircleGeometry(0.9, 9).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x3a0d0d, transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), 120);
    this.marks.count = 0;
    this.marks.frustumCulled = false;
    this.marked = 0;
    this.scene.add(this.marks);
  }

  mark(x, y, f) {
    this.q.setFromEuler(this.e.set(0, Math.random() * 6.3, 0));
    const s = 0.8 + Math.random() * 0.6;
    this.m.compose(this.v.set(x, y + 0.05, -f), this.q, this.one.set(s, 1, s));
    this.one.set(1, 1, 1);
    this.marks.setMatrixAt(this.marked % 120, this.m);
    this.marked++;
    this.marks.count = Math.min(120, this.marked);
    this.marks.instanceMatrix.needsUpdate = true;
  }

  /** Small stand-in cars for replaying every try at once. */
  makeGhosts() {
    const part = (w, h, d, y, z = 0) => new THREE.BoxGeometry(w, h, d).translate(0, y, z);
    const shapes = {
      cap: [part(1.8, 0.55, 3.8, 0.7), part(1.4, 0.45, 1.8, 1.2, 0.3), part(1.6, 0.7, 1.7, 1.75, 0.35), part(1.5, 0.1, 1.0, 1.5, 1.5), part(2.0, 0.75, 0.75, 0.4, -1.2), part(2.0, 0.75, 0.75, 0.4, 1.2)],
      pickup: [part(1.9, 0.6, 3.9, 0.85), part(1.75, 0.65, 1.4, 1.45, -0.15), part(2.2, 0.9, 0.9, 0.45, -1.35), part(2.2, 0.9, 0.9, 0.45, 1.35)],
      suv: [part(1.8, 0.65, 3.6, 0.75), part(1.6, 0.6, 2.2, 1.35, 0.35), part(2.05, 0.75, 0.75, 0.4, -1.2), part(2.05, 0.75, 0.75, 0.4, 1.2)],
      jimmy: [part(1.8, 0.75, 3.7, 0.8), part(1.65, 0.6, 2.4, 1.45, 0.5), part(2.05, 0.85, 0.85, 0.45, -1.2), part(2.05, 0.85, 0.85, 0.45, 1.2)],
      bus: [part(1.95, 1.9, 4.3, 1.35), part(2.05, 0.75, 0.75, 0.4, -1.3), part(2.05, 0.75, 0.75, 0.4, 1.3)],
      subway: [part(1.9, 1.85, 4.3, 1.35), part(1.7, 0.5, 3.4, 0.3)],
      scooter: [part(0.7, 0.2, 2.0, 0.55), part(0.2, 1.9, 0.2, 1.55, -1.1), part(1.6, 0.16, 0.16, 2.55, -1.05), part(0.35, 0.85, 0.85, 0.45, -1.4), part(0.35, 0.85, 0.85, 0.45, 1.25)],
    };
    const geo = mergeGeometries(shapes[this.car.spec.kind] || [part(1.6, 0.45, 3.1, 0.55), part(1.25, 0.45, 1.4, 1.0, 0.25), part(1.9, 0.6, 0.6, 0.35, -1.0), part(1.9, 0.6, 0.6, 0.35, 1.0)]);
    this.ghosts = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ flatShading: true }), 80);
    const c = new THREE.Color();
    for (let i = 0; i < 80; i++) this.ghosts.setColorAt(i, c.setHSL((0.98 + (i % 7) * 0.012) % 1, 0.85, 0.42 + (i % 3) * 0.08));
    this.ghosts.count = 0;
    this.ghosts.frustumCulled = false;
    this.scene.add(this.ghosts);
  }

  /** poses: [{x,y,f,yaw}] for every car still running in the replay. */
  drawGhosts(poses) {
    const n = Math.min(80, poses.length);
    for (let i = 0; i < n; i++) {
      const p = poses[i];
      this.q.setFromEuler(this.e.set(p.mode === 'loop' ? this.loopTilt(p) : 0, -p.yaw, 0));
      this.m.compose(this.v.set(p.x, p.y, -p.f), this.q, this.one.set(CAR_SCALE, CAR_SCALE, CAR_SCALE));
      this.ghosts.setMatrixAt(i, this.m);
    }
    this.one.set(1, 1, 1);
    this.ghosts.count = n;
    this.ghosts.instanceMatrix.needsUpdate = true;
  }

  loopTilt(p) { const l = this.level.loops[p.loop], d = loopSlope(l, Math.min(1, p.th / TAU)); return Math.atan2(d.y, d.f); }

  snap() { this.fresh = true; }

  /** car: {x,y,f,yaw,v,u,mode,nx,nf}; sim: for the time, crumbling tiles and the ground below. */
  frame(sim, car, dt, { braking = false, shake = true, lift = 0, live = false, time = sim.t } = {}) {
    this.calm = !shake;
    this.speed = car.v;
    this.boosting = car.boostT > 0;
    this.lift = lift;   // aim lower, so the car sits higher on screen
    const t = time, o = this.tmp;
    const flip = car.flip || 0, keys = car.keys || 0, pulse = 0.5 + 0.5 * Math.sin(t * 6);
    for (const b of this.blocks) {
      const s = b.s;
      if (s.kind === 'swap') {
        const solid = flip === s.phase;
        for (const m of b.fade) { m.opacity = solid ? 1 : 0.14; m.depthWrite = solid; }
      }
      if (s.kind === 'gate' || s.kind === 'bridge') {
        const goal = keys & s.bit ? 1 : 0;
        b.anim = this.fresh ? goal : b.anim + (goal - b.anim) * Math.min(1, dt * 7);
        if (s.kind === 'gate') {
          b.mesh.position.y = b.home.y - (s.y1 - s.y0 + 0.2) * b.anim;
          b.mesh.visible = b.glow.visible = b.gem.visible = b.anim < 0.97;
          b.gem.rotation.y = t * 2;
        } else {
          b.mesh.position.y = b.home.y - 5 * (1 - b.anim);
          b.mesh.visible = b.anim > 0.03;
        }
      }
      if (s.move) { offsetAt(s.move, t, o); b.mesh.position.set(b.home.x + o.x, b.home.y + o.y, b.home.z - o.f); }
      if (s.kind === 'crumble') {
        const at = sim.gone[s.id];
        const age = at === undefined ? -1 : t - at;
        const fallen = Math.max(0, age - s.delay);
        b.mesh.visible = fallen < 1.2;
        const jitter = age >= 0 && !fallen && shake ? 0.09 : 0;
        b.mesh.position.set(b.home.x + Math.sin(t * 90) * jitter, b.home.y - 14 * fallen * fallen - (1 + Math.cos(t * 77)) * jitter * 0.5, b.home.z);
      }
    }
    this.hazards.update(t);
    for (const { b, pad, gem, glow } of this.buttons) {
      const used = !!(keys & b.bit);
      pad.material.color.set(used ? 0xffffff : BIT_COLOUR[b.bit]);
      gem.visible = glow.visible = !used;
      gem.position.y = b.y + 3 + Math.sin(t * 3) * 0.35;
      gem.rotation.y = t * 2;
      glow.position.y = gem.position.y;
      glow.material.opacity = 0.4 + 0.4 * pulse;
    }

    const car3 = this.car.group;
    const dead = car.mode === 'dead';
    car3.visible = !dead;
    const ground = dead || car.mode === 'loop' ? null : sim.groundBelow(car.x, car.f, car.y + 0.2, 0.3);
    this.place(sim, car, car3, dt, ground, braking);
    if (live && !dead) this.effects(sim, car, dt, braking);
    else this.lastSkid = null;

    this.shadow.visible = this.ring.visible = !!ground && car.mode !== 'wall';
    if (ground) {
      this.shadow.position.set(car.x, ground.y + 0.06, -car.f);
      this.ring.position.copy(this.shadow.position);
      this.ring.material.opacity = car.y - ground.y > 0.4 ? 0.85 : 0.2;
    }

    if (this.boom > 0) {
      this.boom -= dt;
      this.bits.forEach((b, i) => {
        b.v.y -= 30 * dt;
        b.p.addScaledVector(b.v, dt);
        this.q.setFromEuler(this.e.set(b.p.x * 2, b.p.y * 2, b.p.z));
        const k = Math.max(0, Math.min(1, this.boom * 2));
        this.m.compose(b.p, this.q, this.one.set(k, k, k));
        this.debris.setMatrixAt(i, this.m);
      });
      this.one.set(1, 1, 1);
      this.debris.instanceMatrix.needsUpdate = true;
      this.debris.visible = this.boom > 0;
    }

    this.aim(car, dt, shake);
    this.seeThrough(car);
    this.loopMats.forEach((pair, id) => {
      const fade = this.loopRef?.id === id ? this.loopBlend : 0;
      for (const [i, m] of pair.entries()) {
        const see = fade > 0.05;
        if (m.transparent !== see) { m.transparent = see; m.depthWrite = !see; m.needsUpdate = true; }
        m.opacity = 1 - fade * (i ? 0.85 : 0.55);
      }
    });
    const [sx, , sz] = this.look.sunDir;
    this.sun.position.set(car.x + sx * 30, car.y + 38, -car.f + sz * 22);
    this.sun.target.position.set(car.x, car.y, -car.f);
    this.sky.uniforms.time.value += dt;
    this.motes.uniforms.time.value += this.calm ? 0 : dt;
    this.motes.uniforms.scale.value = this.view.pixelHeight || 400;
  }

  /** Puts the ride where it belongs: on the loop, on the wall, or clear of any block its nose or tail would poke into. */
  place(sim, car, car3, dt, ground, braking) {
    const ease = this.fresh ? 1 : Math.min(1, dt * 14), quick = this.fresh ? 1 : Math.min(1, dt * 30);
    let x = car.x, y = car.y + 0.02, f = car.f, climb = 0;
    if (car.mode === 'loop') {
      const l = this.level.loops[car.loop], k = Math.min(1, car.th / TAU), at = loopFrame(l, k);
      // both axles on the track: the middle of a line between them, tipped the same way
      const step = 1.3 / loopSlope(l, k).len;
      const a = loopPoint(l, Math.min(1, k + step), 0, {}), b = loopPoint(l, Math.max(0, k - step), 0, {});
      climb = Math.atan2(a.y - b.y, a.f - b.f);
      const rise = Math.max(0, ((a.f + b.f) / 2 - at.p.f) * -at.y + ((a.y + b.y) / 2 - at.p.y) * at.f) + 0.05;
      f += -at.y * rise; y += at.f * rise;
    }
    // coming down onto the way into a loop: match its slope as the wheels get near
    if (car.mode === 'air') for (const l of this.level.loops) {
      if (car.f < l.f || car.f > l.f + l.r + l.len * 0.3 || Math.abs(car.x - l.x) > l.w + 1) continue;
      let k = 0;
      while (k < 0.17 && loopPoint(l, k, 0, this.tmp).f < car.f) k += 0.002;
      const d = loopSlope(l, k), high = car.y - loopPoint(l, k, 0, this.tmp).y;
      if (high < 0 || high > 2.4) continue;
      climb = Math.atan2(d.y, d.f) * (1 - high / 2.4);
      // and hold the front wheels off it until the rest of the car is down
      let ahead = k;
      while (ahead < 0.2 && loopPoint(l, ahead, 0, this.tmp).f < car.f + 1.4) ahead += 0.002;
      y += Math.max(0, loopPoint(l, ahead, 0, this.tmp).y + 0.05 - (car.y + Math.sin(climb) * 1.4));
    }
    // wall ride: wheels flat against it
    let side = 0;
    if (car.mode === 'wall') side = car.nx * Math.cos(car.yaw) - car.nf * Math.sin(car.yaw) > 0 ? -1 : 1;
    this.wallNow = (this.wallNow || 0) + (side - (this.wallNow || 0)) * ease;
    if (side) { this.wx = car.nx; this.wf = car.nf; }
    const grip = Math.abs(this.wallNow);
    if (grip > 0.01) {
      // the ride turns about a point 0.6 up, so bring that point out from the wall by the same amount
      // part way round, a corner swings wide: give it room
      const gap = 0.36 * Math.sin(Math.PI * grip) - 0.13 * grip;
      x += (this.wx || 0) * gap; f += (this.wf || 0) * gap;
    }
    if (car.mode !== 'loop' && car.mode !== 'dead') {
      const out = this.clearOf(sim, x, y, f, car);
      x += out.x; f += out.f;
    }
    car3.position.set(x, y, -f);
    car3.rotation.set(climb, -car.yaw, 0);
    // in the air the ride tips, and levels out as the ground comes up
    const air = car.mode === 'air';
    let top = ground ? ground.y : -Infinity;
    if (air) for (const d of [-1.7, 1.7]) top = Math.max(top, sim.groundBelow(car.x + Math.sin(car.yaw) * d, car.f + Math.cos(car.yaw) * d, car.y + 0.2, 0.5)?.y ?? -Infinity);
    const clear = !air ? 0 : Math.min(1, Math.max(0, (car.y - top) / 1.4));
    this.lean = (this.lean || 0) + (clear - (this.lean || 0)) * (clear < (this.lean || 0) ? 1 : quick);
    const pitch = air ? Math.max(-0.22, Math.min(0.22, car.vy * 0.016)) * this.lean : 0;
    const roll = this.wallNow * 1.5 - (air ? (car.u || 0) * 0.3 * this.lean : 0);
    // springs: a squash on landing
    if (this.wasAir && car.mode === 'ground') this.squashV = Math.min(9, this.fallSpeed * 0.45);
    this.wasAir = air; if (air) this.fallSpeed = Math.max(0, -(car.vy || 0));
    if (this.fresh) this.squash = this.squashV = 0;
    for (let left = dt; left > 1e-6; left -= 1 / 120) {
      const h = Math.min(1 / 120, left);
      this.squashV += (-this.squash * 210 - this.squashV * 17) * h;
      this.squash += this.squashV * h;
    }
    this.car.animate({ dt, speed: car.v, steer: car.u, roll: air || side ? 0 : (car.u || 0) * 0.06, pitch: braking && car.mode === 'ground' && car.v > 10 ? -0.035 : 0, squash: Math.max(-0.4, Math.min(1, this.squash)), fins: false, braking, tilt: { pitch, roll } });
  }

  /** The rules treat the car as a small circle; this keeps the longer picture of it out of the blocks. */
  clearOf(sim, x, y, f, car) {
    const [, l] = this.car.spec.shadow, half = Math.max(0.5, this.car.spec.skid.x + 0.26) * CAR_SCALE, long = 2.3 * l * CAR_SCALE;
    const sx = Math.sin(car.yaw), sf = Math.cos(car.yaw), o = this.tmp, out = { x: 0, f: 0 };
    const onWall = car.mode === 'wall';
    for (let pass = 0; pass < 2; pass++) {
      for (const s of this.level.solids) {
        if (Math.abs((s.x0 + s.x1) / 2 - x) > (s.x1 - s.x0) / 2 + 9 || Math.abs((s.f0 + s.f1) / 2 - f) > (s.f1 - s.f0) / 2 + 18) continue;
        if (onWall && s.id === car.wall) continue;
        offsetAt(s.move, sim.t, o);
        const under = s.y1 + o.y - car.y;
        if (under < 0.03 || car.y + 1.1 <= s.y0 + o.y || !sim.solidOn?.(s)) continue;
        const x0 = s.x0 + o.x, x1 = s.x1 + o.x, f0 = s.f0 + o.f, f1 = s.f1 + o.f, share = Math.min(1, under / 0.3);
        for (const [a, b] of [[1, 0], [-1, 0], [1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]]) {
          const px = x + out.x + sx * long * a + sf * half * b, pf = f + out.f + sf * long * a - sx * half * b;
          if (px <= x0 || px >= x1 || pf <= f0 || pf >= f1) continue;
          // out through a side the middle of the car is already beyond
          let best = Infinity, dx = 0, df = 0;
          if (x <= x0 && px - x0 < best) { best = px - x0; dx = -best; df = 0; }
          if (x >= x1 && x1 - px < best) { best = x1 - px; dx = best; df = 0; }
          if (f <= f0 && pf - f0 < best) { best = pf - f0; dx = 0; df = -best; }
          if (f >= f1 && f1 - pf < best) { best = f1 - pf; dx = 0; df = best; }
          if (best < Infinity) { out.x += dx * share; out.f += df * share; }
        }
      }
    }
    // sliding off the edge of a loop's way in: drop beside the rail, not through it
    if (car.mode === 'air') for (const l of this.level.loops) {
      if (f < l.f - long || f > l.f + l.r + l.len / 3) continue;
      for (let k = 0; k < 0.17; k += 0.01) {
        const p = loopPoint(l, k, 0, this.tmp);
        if (Math.abs(p.f - f) > long + 0.5 || car.y > p.y - 0.03 || car.y < p.y - 1.8) continue;
        const room = loopHalf(l, k) + 0.35 + half, dx = x + out.x - p.x;
        if (Math.abs(dx) < room) out.x += (dx < 0 ? -room - dx : room - dx) * Math.min(1, (p.y - car.y) / 0.4);
      }
    }
    return out;
  }

  aim(car, dt, shake) {
    const cam = this.camera, k = (tau) => (this.fresh ? 1 : 1 - Math.exp(-dt / tau));
    const loop = car.mode === 'loop' ? this.level.loops[car.loop] : null;
    if (loop) this.loopRef = loop;
    // in a loop the camera follows the ground-level progress, not the car's swing back and forth
    const toF = loop ? loop.f + loop.len * Math.min(1, car.th / TAU) : car.f, toY = loop ? loop.y : car.y;
    const falling = car.mode === 'dead' || car.y < (this.floorY ?? 0) - 2.5;
    if (this.fresh) { this.camYaw = car.yaw; this.floorY = toY; this.cx = car.x; this.cf = toF; this.cy = toY; this.loopBlend = loop ? 1 : 0; }
    if (car.mode === 'ground') this.floorY = car.y;
    let turn = Math.atan2(Math.sin(car.yaw - this.camYaw), Math.cos(car.yaw - this.camYaw));
    this.camYaw += turn * k(0.2);
    this.loopBlend += ((loop ? 1 : 0) - this.loopBlend) * k(0.28);
    if (!falling) {
      this.cx += (car.x - this.cx) * k(0.05);
      this.cf += (toF - this.cf) * k(0.05);
      this.cy += (toY - this.cy) * k(0.16);
    }
    const aspect = cam.aspect, portrait = aspect < 1;
    const L = this.loopRef, b = L ? this.loopBlend : 0;
    const dist = 9.6 * this.zoom * (portrait ? 1.15 : 1) + (L ? L.r * 1.7 * b : 0);
    const tall = Math.max(0, (this.car.spec.height || 0) - 1.7) * 1.5;   // look over a bus, not at its back window
    const high = 5.6 * (0.4 + 0.6 * this.zoom) * (portrait ? 1.2 : 1) + tall + (L ? L.r * 0.9 * b : 0);
    const sx = Math.sin(this.camYaw), sf = Math.cos(this.camYaw);
    const side = L ? -Math.sign(L.shift || 1) * L.r * 1.15 * b : 0;
    cam.position.set(this.cx - sx * dist + side, this.cy + high, -(this.cf - sf * dist));
    cam.fov = Math.min(96, Math.max(58, (2 * Math.atan(Math.tan((40 * Math.PI) / 180) / aspect) * 180) / Math.PI));
    cam.updateProjectionMatrix();
    if (falling) cam.lookAt(car.x, car.y, -car.f);
    else cam.lookAt(this.cx + sx * 6, this.cy + 0.4 - (this.lift || 0) + (L ? L.r * 0.8 * b : 0), -(this.cf + sf * 6));
    this.fresh = false;
  }

  /** A wall between the camera and the car fades out. */
  seeThrough(car) {
    const cam = this.camera.position;
    for (const { s, mesh } of this.blocks) {
      if (s.kind !== 'wall') continue;
      let hides = false;
      // walk the line of sight from the camera to just short of the car
      for (let i = 0; i <= 14 && !hides; i++) {
        const k = i / 16;
        const x = cam.x + (car.x - cam.x) * k, y = cam.y + (car.y + 0.6 - cam.y) * k, f = -cam.z + (car.f + cam.z) * k;
        hides = x > s.x0 - 0.8 && x < s.x1 + 0.8 && f > s.f0 - 0.8 && f < s.f1 + 0.8 && y > s.y0 && y < s.y1 + 0.5;
      }
      this.fadeMesh(mesh, hides);
    }
    for (const { c, block } of this.crushers) {
      const low = block.position.y - c.size / 2;
      let hides = false;
      for (let i = 0; i <= 14 && !hides; i++) {
        const k = i / 16;
        const x = cam.x + (car.x - cam.x) * k, y = cam.y + (car.y + 0.6 - cam.y) * k, f = -cam.z + (car.f + cam.z) * k;
        hides = x > c.x0 - 2 && x < c.x1 + 2 && f > c.f0 - 3 && f < c.f1 + 2 && y > low - 2 && y < low + c.size + 1.5;
      }
      this.fadeMesh(block, hides);
    }
  }

  fadeMesh(mesh, hides) {
    for (const m of new Set(mesh.material)) {
      if (m === this.mats.under || m.transparent === hides) continue;
      m.transparent = hides; m.opacity = hides ? 0.16 : 1; m.depthWrite = !hides; m.needsUpdate = true;
    }
  }

  render() {
    const c = this.camera;
    this.sky.mesh.position.set(0, 0, 0);
    c.aspect = this.view.width / this.view.height;
    const rush = this.calm ? 0 : this.boosting ? 0.75 : this.speed > 20 ? 0.2 : 0;
    this.view.post.render(this.scene, c, { blur: 0, inner: 0.2, streaks: rush, time: performance.now() / 1000, exposure: 1.04, saturation: 1.12, underwater: 0, fade: 1, aspect: c.aspect, grade: [1.02, 1, 0.99], flatTone: this.view.pixels || this.view.retro ? 1 : 2, levels: this.view.pixels || this.view.retro ? 36 : 0 });
  }

  stats() {
    const i = this.view.renderer.info.render;
    return { calls: i.calls, triangles: i.triangles };
  }
}
