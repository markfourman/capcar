// Everything that can end a run, and how it warns you first.
// One code for all of them: amber means about to move or fire, red means deadly now, dim means safe.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { offsetAt, crusherHeight, sweeperAngle, popHeight, laserPower, ballAt } from './sim.js';

const TAU = Math.PI * 2;
const AMBER = new THREE.Color(0xffb020), RED = new THREE.Color(0xff2038), DIM = new THREE.Color(0x5a4a58);
const LEAD = 0.7;   // seconds: how far ahead the markers run
const frac = (x) => ((x % 1) + 1) % 1;

/** A circular blade: ten hooked teeth, a brushed face with slots, a red motor cap. */
function bladeGeometry(r, teeth = 10) {
  const s = new THREE.Shape(), at = (a, d) => [Math.cos(a) * d, Math.sin(a) * d];
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU, w = TAU / teeth;
    if (i === 0) s.moveTo(...at(a, r * 0.78)); else s.lineTo(...at(a, r * 0.78));
    s.quadraticCurveTo(...at(a + w * 0.45, r * 0.8), ...at(a + w * 0.78, r));
    s.lineTo(...at(a + w * 0.92, r * 0.93));
  }
  s.closePath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU, h = new THREE.Path();
    h.absarc(...at(a, r * 0.52), r * 0.085, 0, TAU, true);
    s.holes.push(h);
  }
  return new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.05, bevelSegments: 1, curveSegments: 6 }).translate(0, 0, -0.08);
}

export class Hazards {
  constructor(view, level, look) {
    this.view = view; this.level = level; this.look = look; this.scene = view.scene;
    this.updates = [];
    this.crushers = [];
    this.steel = new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 0.85, roughness: 0.28 });
    this.blade = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.15, roughness: 0.35, emissive: 0x4a5058 });
    this.iron = new THREE.MeshStandardMaterial({ color: 0x3a3e4a, metalness: 0.7, roughness: 0.45 });
    this.capMat = new THREE.MeshStandardMaterial({ color: 0xe01830, metalness: 0.2, roughness: 0.35, emissive: 0x500008 });
    level.saws.forEach((h) => this.saw(h));
    level.spikes.forEach((h) => this.spikes(h));
    level.pops.forEach((h) => this.pops(h));
    level.lasers.forEach((l) => this.laser(l));
    level.balls.forEach((b) => this.ball(b));
    level.sweepers.forEach((w) => this.sweeper(w));
    level.crushers.forEach((c) => this.crusher(c));
    level.fans.forEach((w) => this.fan(w));
    level.solids.forEach((s) => { if (s.move) this.platform(s); });
  }

  update(t) { for (const u of this.updates) u(t); }

  // ---- parts
  basic(color, opacity = 1, extra = {}) { return new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, ...extra }); }
  paint(color, opacity = 0.9) { return this.basic(color, Math.min(opacity, 0.999), { polygonOffset: true, polygonOffsetFactor: -3 }); }
  add(geo, mat, x, y, f, cast = false) { return this.view.add(geo, mat, x, y, f, cast); }
  halo(size, color, opacity = 0.7) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.view.glowMap, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.setScalar(size);
    this.scene.add(s);
    return s;
  }
  /** Top of the block under a point, or null over thin air. */
  floor(x, f, below) {
    let y = null;
    for (const s of this.level.solids) if (s.kind !== 'wall' && s.kind !== 'gate' && !s.move && x >= s.x0 && x <= s.x1 && f >= s.f0 && f <= s.f1 && s.y1 <= below + 0.6 && (y === null || s.y1 > y)) y = s.y1;
    return y;
  }

  /**
   * A rail with stops at each end, and a streak that runs ahead along it to where the thing will be in a moment.
   * On the ground it is cut into the floor; in the air it hangs.
   */
  rail(move, x, y, f, wide, onFloor) {
    const dx = move.x || 0, dy = move.y || 0, df = move.f || 0, len = Math.hypot(dx, dy, df);
    const dir = new THREE.Vector3(dx, dy, -df).normalize();
    const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
    const mid = [x + dx / 2, y + dy / 2, f + df / 2], lay = (geo, mat, lift = 0) => { const m = this.add(geo, mat, mid[0], mid[1] + lift, mid[2]); m.quaternion.copy(turn); return m; };
    const t = onFloor ? 0.03 : 0.16;
    lay(new THREE.BoxGeometry(len + wide, t, wide), onFloor ? this.basic(0x0c0a12) : this.iron, onFloor ? 0.075 : 0);
    const edges = [-1, 1].map((s) => new THREE.BoxGeometry(len + wide, t, 0.09).translate(0, 0, s * (wide / 2)));
    lay(mergeGeometries(edges), this.basic(new THREE.Color(0xff5a30).multiplyScalar(1.1)), onFloor ? 0.09 : 0.03);
    for (const e of [0, 1]) this.add(new THREE.CylinderGeometry(wide * 0.62, wide * 0.7, onFloor ? 0.16 : 0.34, 10), this.iron, x + dx * e, y + dy * e + (onFloor ? 0.08 : 0), f + df * e);
    const streak = lay(new THREE.BoxGeometry(1, 0.05, wide * 0.5), this.basic(AMBER.clone().multiplyScalar(1.4), 0.95), 0.11);
    const head = this.add(new THREE.ConeGeometry(wide * 0.62, wide * 1.1, 3).rotateZ(-Math.PI / 2).scale(1, 0.12, 1), this.basic(AMBER.clone().multiplyScalar(1.8)), 0, 0, 0);
    const a = { x: 0, y: 0, f: 0 }, b = { x: 0, y: 0, f: 0 }, back = turn.clone().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
    const lift = onFloor ? 0.13 : 0.12;
    return (time) => {
      offsetAt(move, time, a); offsetAt(move, time + LEAD, b);
      const gap = Math.hypot(b.x - a.x, b.y - a.y, b.f - a.f), forward = (b.x - a.x) * dx + (b.y - a.y) * dy + (b.f - a.f) * df >= 0;
      streak.visible = gap > 0.15;
      streak.scale.x = Math.max(0.01, gap);
      streak.position.set(x + (a.x + b.x) / 2, y + (a.y + b.y) / 2 + lift, -(f + (a.f + b.f) / 2));
      head.position.set(x + b.x, y + b.y + lift + 0.02, -(f + b.f));
      head.quaternion.copy(forward ? turn : back);
      head.visible = gap > 0.15;
    };
  }

  // ---- blades
  saw(h) {
    const root = new THREE.Group(), spin = new THREE.Group();
    const blade = new THREE.Mesh(bladeGeometry(h.r), this.blade);
    blade.castShadow = true;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(h.r * 0.98, 0.05, 5, 30), this.basic(RED.clone().multiplyScalar(1.7)));
    const face = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.36, h.r * 0.36, 0.34, 18).rotateX(Math.PI / 2), this.capMat);
    const nut = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.13, h.r * 0.13, 0.46, 6).rotateX(Math.PI / 2), this.steel);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(h.r * 0.66, h.r * 0.66, 0.1, 24).rotateX(Math.PI / 2), this.basic(0x1a1420));
    spin.add(blade, nut, plate);
    root.add(spin, rim, face);
    if (h.axis === 'x') root.rotation.y = Math.PI / 2;
    if (h.axis === 'y') root.rotation.x = -Math.PI / 2;
    this.scene.add(root);
    const halo = this.halo(h.r * 3.3, 0xff1840, 0.5);
    const a = { x: 0, y: 0, f: 0 };
    if (!h.move) {
      const y = this.floor(h.x, h.f, h.y);
      if (y !== null) this.slot(h, y);
      this.updates.push((t) => { spin.rotation.z = -t * 5; root.position.set(h.x, h.y, -h.f); halo.position.copy(root.position); });
      return;
    }
    const m = h.move, dx = m.x || 0, dy = m.y || 0, df = m.f || 0, len = Math.hypot(dx, dy, df);
    const y0 = dy ? null : this.floor(h.x + dx / 2, h.f + df / 2, h.y);
    const rail = this.rail(m, h.x, y0 ?? h.y, h.f, 0.62, y0 !== null);
    const sparks = this.sparks(12);
    // it rolls along its rail like a wheel: the way it turns is the way it goes
    const sign = h.axis === 'x' ? Math.sign(df || dy || 1) : -Math.sign(dx || dy || 1);
    this.updates.push((t) => {
      offsetAt(m, t, a);
      root.position.set(h.x + a.x, h.y + a.y, -(h.f + a.f));
      const gone = Math.hypot(a.x, a.y, a.f);
      spin.rotation.z = (sign * gone * 1.15) / h.r;
      halo.position.copy(root.position);
      rail(t);
      const before = offsetAt(m, t - 0.02, { x: 0, y: 0, f: 0 }), v = [a.x - before.x, a.y - before.y, a.f - before.f].map((q) => q / 0.02), fast = Math.hypot(...v) / Math.max(1, len);
      sparks(t, h.x + a.x, (y0 ?? h.y - h.r * 0.2) + 0.12, h.f + a.f, v, y0 !== null && fast > 0.6);
    });
  }

  slot(h, y) {
    const along = h.axis === 'x';
    this.add(new THREE.BoxGeometry(along ? 0.5 : h.r * 1.9, 0.03, along ? h.r * 1.9 : 0.5), this.basic(0x0c0a12), h.x, y + 0.075, h.f);
    const g = [-1, 1].map((s) => new THREE.BoxGeometry(along ? 0.08 : h.r * 1.9, 0.03, along ? h.r * 1.9 : 0.08).translate(along ? s * 0.27 : 0, 0, along ? 0 : s * 0.27));
    this.add(mergeGeometries(g), this.basic(RED.clone().multiplyScalar(1.3)), h.x, y + 0.09, h.f);
  }

  /** Sparks thrown back from a moving blade. Worked out from the clock, so nothing has to be remembered. */
  sparks(n) {
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.3), this.basic(new THREE.Color(0xffc24a).multiplyScalar(2.2)), n);
    mesh.frustumCulled = false;
    this.scene.add(mesh);
    const m = new THREE.Matrix4();
    return (t, x, y, f, v, on) => {
      mesh.visible = on;
      if (!on) return;
      for (let i = 0; i < n; i++) {
        const age = frac(t * 3.4 + i / n), k = 1 - age, s = Math.sin(i * 12.9) * 1.6, s2 = Math.cos(i * 7.3) * 1.6;
        m.makeScale(k, k, k).setPosition(x - v[0] * age * 0.12 + s * age, y + 2.6 * age * (1.2 - age), -(f - v[2] * age * 0.12 + s2 * age));
        mesh.setMatrixAt(i, m);
      }
      mesh.instanceMatrix.needsUpdate = true;
    };
  }

  // ---- spikes
  cones(h, high = 0.62) {
    const w = h.x1 - h.x0, d = h.f1 - h.f0, nx = Math.max(1, Math.round(w / 0.8)), nd = Math.max(1, Math.round(d / 0.8)), list = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < nd; j++) list.push(new THREE.ConeGeometry(0.27, high, 6).translate(h.x0 + ((i + 0.5) * w) / nx, high / 2, -(h.f0 + ((j + 0.5) * d) / nd)));
    return mergeGeometries(list);
  }

  spikes(h) {
    this.view.add(this.cones(h), this.steel, 0, h.y, 0, true);
    const w = h.x1 - h.x0, d = h.f1 - h.f0, cx = (h.x0 + h.x1) / 2, cf = (h.f0 + h.f1) / 2;
    this.add(new THREE.BoxGeometry(w, 0.05, d), this.basic(0x7a0c1c), cx, h.y + 0.05, cf);
    this.frame(w, d, cx, h.y + 0.09, cf, this.basic(RED.clone().multiplyScalar(1.5)));
  }

  frame(w, d, x, y, f, mat, t = 0.16) {
    const bar = (bw, bd, bx, bz) => new THREE.BoxGeometry(bw, 0.04, bd).translate(bx, 0, bz);
    return this.add(mergeGeometries([bar(w, t, 0, d / 2 - t / 2), bar(w, t, 0, -d / 2 + t / 2), bar(t, d, w / 2 - t / 2, 0), bar(t, d, -w / 2 + t / 2, 0)]), mat, x, y, f);
  }

  pops(h) {
    const w = h.x1 - h.x0, d = h.f1 - h.f0, cx = (h.x0 + h.x1) / 2, cf = (h.f0 + h.f1) / 2;
    const cones = this.view.add(this.cones(h, 1), this.steel, 0, h.y, 0, true);
    const plate = this.basic(0x2a2430), light = this.basic(DIM.clone()), fill = this.paint(AMBER.clone(), 0.75);
    this.add(new THREE.BoxGeometry(w, 0.05, d), plate, cx, h.y + 0.045, cf);
    this.frame(w, d, cx, h.y + 0.09, cf, light, 0.22);
    const bar = this.add(new THREE.BoxGeometry(w - 0.5, 0.02, d - 0.5), fill, cx, h.y + 0.085, cf);
    this.updates.push((t) => {
      const u = frac(t / h.period + h.phase), up = popHeight(h, t);
      cones.position.y = h.y - 1.02 + up;
      // the plate fills up while they peek, and is full the moment they go
      const wait = Math.min(1, Math.max(0, (u - 0.2) / 0.4));
      bar.visible = u < 0.63 && wait > 0;
      bar.scale.z = Math.max(0.01, wait);
      light.color.copy(up > 0.3 ? RED : wait > 0 ? AMBER : DIM).multiplyScalar(up > 0.3 ? 1.9 : wait > 0 ? 1 + (Math.sin(t * 40) > 0 ? 0.7 : 0) : 1);
      plate.color.set(up > 0.3 ? 0x7a0c1c : 0x2a2430);
    });
  }

  // ---- beams
  laser(l) {
    const across = l.f0 === l.f1, len = across ? l.x1 - l.x0 : l.f1 - l.f0, cx = (l.x0 + l.x1) / 2, cf = (l.f0 + l.f1) / 2;
    const lay = (r, mat) => { const m = this.add(new THREE.CylinderGeometry(r, r, len, 8, 1, true).rotateZ(Math.PI / 2), mat, cx, l.y, cf); if (!across) m.rotation.y = Math.PI / 2; return m; };
    const core = lay(1, this.basic(0xffffff)), glow = lay(1, this.basic(0xff2038, 0.45, { blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    const base = this.floor(cx, cf, l.y) ?? l.y - 0.8;
    const line = this.add(new THREE.BoxGeometry(across ? len : 0.7, 0.02, across ? 0.7 : len), this.paint(RED.clone(), 0.5), cx, base + 0.085, cf);
    const ends = [], lamps = [];
    for (const e of [-1, 1]) {
      const x = across ? cx + e * (len / 2 + 0.35) : cx, f = across ? cf : cf + e * (len / 2 + 0.35);
      ends.push([x, f]);
      this.view.add(new THREE.CylinderGeometry(0.28, 0.4, l.y - base + 1.1, 8), this.iron, x, (l.y + base + 0.3) / 2, f, true);
      lamps.push(this.add(new THREE.SphereGeometry(0.36, 12, 8), this.basic(AMBER.clone()), x, l.y, f));
    }
    const halos = ends.map(([x, f]) => { const s = this.halo(2, 0xff2038, 0.8); s.position.set(x, l.y, -f); return s; });
    this.updates.push((t) => {
      const p = laserPower(l, t), on = p >= 1, flick = 0.85 + 0.15 * Math.sin(t * 90);
      core.visible = p > 0;
      const r = on ? 0.13 * flick : 0.012 + 0.03 * p;
      core.scale.set(1, r, r);
      core.material.color.set(on ? 0xfff0f4 : 0xffb020).multiplyScalar(on ? 1.8 : 0.7 + p);
      glow.visible = on; glow.scale.set(1, 0.42 * flick, 0.42 * flick);
      line.material.opacity = on ? 0.6 : 0.12 + 0.35 * p;
      line.material.color.copy(on ? RED : AMBER);
      for (const m of lamps) { m.material.color.copy(on ? RED : p > 0 ? AMBER : DIM).multiplyScalar(on ? 2 : 0.7 + p * 1.2); m.scale.setScalar(0.7 + 0.5 * p); }
      for (const s of halos) { s.material.color.copy(on ? RED : AMBER); s.material.opacity = p * 0.8; s.scale.setScalar(1 + p * (on ? 3.4 : 1.8)); }
    });
  }

  // ---- wrecking balls
  ball(b) {
    const reach = Math.sin(b.swing) * b.len, wide = reach + b.r + 1.1, top = b.y + b.r + 0.25 + b.len;
    for (const s of [-1, 1]) this.view.add(new THREE.BoxGeometry(0.55, top + 8, 0.55), this.iron, b.x + s * wide, top / 2 - 4, b.f, true);
    this.view.add(new THREE.BoxGeometry(wide * 2 + 1, 0.7, 0.8), this.view.mats.hazard, b.x, top, b.f, true);
    const arm = this.add(new THREE.CylinderGeometry(0.09, 0.09, b.len, 6).translate(0, -b.len / 2, 0), this.iron, b.x, top, b.f, true);
    const geo = [new THREE.IcosahedronGeometry(b.r, 3)], put = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
    const dirs = new THREE.IcosahedronGeometry(1, 0).attributes.position, seen = new Set();
    for (let i = 0; i < dirs.count; i++) {
      const d = new THREE.Vector3().fromBufferAttribute(dirs, i).normalize(), key = d.toArray().map((q) => q.toFixed(2)).join();
      if (seen.has(key)) continue; seen.add(key);
      geo.push(new THREE.ConeGeometry(b.r * 0.15, b.r * 0.34, 6).toNonIndexed().translate(0, b.r * 1.08, 0).applyQuaternion(put.setFromUnitVectors(up, d)));
    }
    const mesh = this.view.add(mergeGeometries(geo), this.iron, b.x, b.y, b.f, true);
    const band = this.add(new THREE.TorusGeometry(b.r * 1.0, 0.07, 6, 36), this.basic(RED.clone().multiplyScalar(1.8)), 0, 0, 0);
    // on the floor: how far it reaches, where it is, and where it is heading
    const y = (this.floor(b.x, b.f, b.y) ?? b.y) + 0.085;
    const reachMat = this.paint(RED.clone(), 0.2);
    this.add(new THREE.BoxGeometry((reach + b.r) * 2, 0.02, b.r * 2), reachMat, b.x, y, b.f);
    this.frame((reach + b.r) * 2, b.r * 2, b.x, y + 0.01, b.f, this.paint(RED.clone(), 0.75), 0.12);
    const here = this.add(new THREE.CircleGeometry(b.r, 24).rotateX(-Math.PI / 2), this.paint(new THREE.Color(0x000000), 0.5), 0, y + 0.02, b.f);
    const next = this.add(new THREE.RingGeometry(b.r * 0.72, b.r, 28).rotateX(-Math.PI / 2), this.paint(AMBER.clone().multiplyScalar(1.5), 0.95), 0, y + 0.03, b.f);
    const a = {}, n = {};
    this.updates.push((t) => {
      ballAt(b, t, a); ballAt(b, t + 0.35, n);
      mesh.position.set(a.x, a.y, -b.f); mesh.rotation.z = a.a; band.position.copy(mesh.position); band.rotation.z = a.a;
      arm.rotation.z = a.a;
      here.position.x = a.x; next.position.x = n.x;
    });
  }

  // ---- spinning arms
  sweeper(w) {
    const root = new THREE.Group();
    root.position.set(w.x, w.y, -w.f);
    const n = 8, piece = w.len / n, mats = [this.view.mats.white, this.capMat];
    for (let i = 0; i < n; i++) {
      const seg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, piece, 10).rotateZ(Math.PI / 2), mats[i % 2]);
      seg.position.x = piece * (i + 0.5); seg.castShadow = true;
      root.add(seg);
    }
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), this.basic(RED.clone().multiplyScalar(2)));
    tip.position.x = w.len; root.add(tip);
    const y = w.y - 0.66, ahead = (TAU / w.period) * 0.6;
    // the wedge in front of the arm is where it will be over the next 0.6 s
    for (let i = 0; i < 6; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.9, w.len, 12, 1, (ahead * i) / 6, ahead / 6).rotateX(-Math.PI / 2), this.paint(i < 1 ? RED.clone() : AMBER.clone(), 0.62 * (1 - i / 6.5)));
      m.position.y = y - w.y;
      root.add(m);
    }
    this.scene.add(root);
    this.view.add(new THREE.CylinderGeometry(0.75, 0.95, 1.5, 12), this.iron, w.x, w.y - 0.15, w.f, true);
    this.add(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12), this.basic(RED.clone().multiplyScalar(1.6)), w.x, w.y + 0.7, w.f);
    this.add(new THREE.RingGeometry(w.len - 0.1, w.len + 0.12, 56).rotateX(-Math.PI / 2), this.paint(RED.clone(), 0.8), w.x, y + 0.01, w.f);
    this.updates.push((t) => { root.rotation.y = sweeperAngle(w, t); });
  }

  // ---- crushers
  crusher(c) {
    const w = c.x1 - c.x0, d = c.f1 - c.f0, cx = (c.x0 + c.x1) / 2, cf = (c.f0 + c.f1) / 2, V = this.view;
    const stripe = V.mats.hazard.clone(), under = this.iron.clone();
    const block = V.add(V.slab(w, c.size, d, 2.2), [stripe, stripe, under, stripe, stripe, stripe], cx, c.y + c.lift + c.size / 2, cf, true);
    const teeth = [];
    for (let x = 0.35; x < w; x += 0.7) for (const f of [-d / 2 + 0.3, d / 2 - 0.3]) teeth.push(new THREE.ConeGeometry(0.24, 0.34, 5).rotateX(Math.PI).translate(-w / 2 + x, -c.size / 2 - 0.1, f));
    block.add(new THREE.Mesh(mergeGeometries(teeth), this.steel));
    const lamps = [];
    for (const x of [c.x0 - 0.35, c.x1 + 0.35]) {
      V.add(new THREE.BoxGeometry(0.5, c.lift + c.size + 1, 0.7), this.iron, x, c.y + (c.lift + c.size) / 2, cf, true);
      for (const s of [-1, 1]) lamps.push(this.add(new THREE.SphereGeometry(0.3, 10, 8), this.basic(DIM.clone()), x, c.y + 1.7, cf + s * 0.5));
    }
    this.add(new THREE.BoxGeometry(w, 0.02, d), this.paint(new THREE.Color(0x1a1016), 0.55), cx, c.y + 0.08, cf);
    const light = this.basic(DIM.clone());
    this.frame(w, d, cx, c.y + 0.1, cf, light, 0.2);
    // the shadow of the block closes in on the middle: when it is full, it falls
    const fills = [-1, 1].map((s) => ({ s, m: this.add(new THREE.BoxGeometry(1, 0.02, d - 0.3), this.paint(AMBER.clone(), 0.8), cx, c.y + 0.095, cf) }));
    this.updates.push((t) => {
      const u = frac(t / c.period + c.phase), h = crusherHeight(c, t), wait = Math.min(1, Math.max(0, (u - 0.14) / 0.36)), down = u >= 0.5 && u < 0.8;
      const tell = u > 0.34 && u < 0.5 ? (u - 0.34) / 0.16 : 0;
      block.position.y = c.y + h + c.size / 2 - tell * 0.3 + (tell ? Math.sin(t * 70) * 0.05 : 0);
      for (const { s, m } of fills) { const half = (w / 2) * (down ? 1 : u < 0.5 ? wait : 0); m.visible = half > 0.05; m.scale.x = Math.max(0.01, half); m.position.x = cx + s * (w / 2 - half / 2); m.material.color.copy(down ? RED : AMBER); }
      light.color.copy(down ? RED : wait > 0 && u < 0.5 ? AMBER : DIM).multiplyScalar(down ? 1.9 : 1.2);
      const blink = u < 0.5 && wait > 0 ? (Math.sin(t * (12 + 40 * wait)) > 0 ? 1.9 : 0.5) : 1;
      for (const m of lamps) m.material.color.copy(down ? RED : wait > 0 && u < 0.5 ? AMBER : DIM).multiplyScalar(down ? 2 : blink);
    });
    this.crushers.push({ c, block });
  }

  // ---- friendly machinery
  fan(w) {
    const cx = (w.x0 + w.x1) / 2, cf = (w.f0 + w.f1) / 2, wide = w.x1 - w.x0, deep = w.f1 - w.f0, r = Math.min(wide, deep) / 2 - 0.3;
    const cyan = new THREE.Color(0x7af4ff);
    this.view.add(new THREE.CylinderGeometry(r + 0.5, r - 0.6, 2.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: 0x3a3e4a, metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide }), cx, w.y - 1, cf, false);
    this.add(new THREE.TorusGeometry(r + 0.45, 0.14, 6, 40).rotateX(Math.PI / 2), this.basic(cyan.clone().multiplyScalar(1.5)), cx, w.y + 0.1, cf);
    const blades = [];
    for (let i = 0; i < 5; i++) blades.push(new THREE.BoxGeometry(r * 0.95, 0.08, r * 0.34).rotateX(0.45).translate(r * 0.5, 0, 0).rotateY((i / 5) * TAU));
    const prop = this.add(mergeGeometries(blades), this.steel, cx, w.y - 0.5, cf);
    const n = Math.min(90, Math.round(wide * deep * 0.3)), streaks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 1.6, 0.07), this.basic(cyan.clone().multiplyScalar(1.2), 0.5, { blending: THREE.AdditiveBlending }), n);
    streaks.frustumCulled = false;
    this.scene.add(streaks);
    const m = new THREE.Matrix4(), hash = (i, k) => frac(Math.sin(i * 127.1 + k * 311.7) * 43758.5453);
    const rings = [0, 1, 2].map(() => this.frame(wide, deep, cx, w.y, cf, this.basic(cyan.clone(), 0.4), 0.14));
    this.updates.push((t) => {
      prop.rotation.y = t * 11;
      for (let i = 0; i < n; i++) {
        const k = frac(t * (0.55 + hash(i, 3) * 0.3) + hash(i, 0)), s = Math.sin(k * Math.PI);
        m.makeScale(s, 0.5 + s, s).setPosition(w.x0 + hash(i, 1) * wide, w.y + k * (w.h + 1), -(w.f0 + hash(i, 2) * deep));
        streaks.setMatrixAt(i, m);
      }
      streaks.instanceMatrix.needsUpdate = true;
      rings.forEach((g, i) => { const k = frac(t * 0.45 + i / 3); g.position.y = w.y + k * w.h; g.material.opacity = 0.55 * Math.sin(k * Math.PI); });
    });
  }

  /** Moving blocks: the same rail and streak, and an outline of where the block is about to be. */
  platform(s) {
    const cx = (s.x0 + s.x1) / 2, cf = (s.f0 + s.f1) / 2, w = s.x1 - s.x0, d = s.f1 - s.f0;
    const rail = this.rail(s.move, cx, s.y0 - 0.5, cf, 0.7, false);
    const mat = this.basic(new THREE.Color(0x7ad0ff).multiplyScalar(1.4), 0.7);
    const ghost = this.frame(w, d, cx, s.y1, cf, mat, 0.2), a = { x: 0, y: 0, f: 0 }, b = { x: 0, y: 0, f: 0 };
    this.updates.push((t) => {
      rail(t);
      offsetAt(s.move, t, a); offsetAt(s.move, t + LEAD, b);
      const gap = Math.hypot(b.x - a.x, b.y - a.y, b.f - a.f);
      ghost.visible = gap > 0.3;
      ghost.position.set(cx + b.x, s.y1 + b.y, -(cf + b.f));
      mat.opacity = Math.min(0.75, gap * 0.25);
    });
  }
}
