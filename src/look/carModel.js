// The rides: nine everyday vehicles, drawn from their general shapes and colours with smooth cross-sections.
// No badges, logos or brand names. The names in the game are jokes, not the makers' own.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Skins a list of sections [z, halfWidth, bottom, top, squareness] into one smooth shell. */
function loft(sections, around = 48, between = 4) {
  const rows = [];
  for (let i = 0; i < sections.length - 1; i++) {
    const p0 = sections[Math.max(0, i - 1)], p1 = sections[i], p2 = sections[i + 1], p3 = sections[Math.min(sections.length - 1, i + 2)];
    const steps = i === sections.length - 2 ? between + 1 : between;
    for (let k = 0; k < steps; k++) {
      const t = k / between;
      rows.push(p1.map((_, j) => {
        // smooth curve through the sections, without overshooting them
        const a = p1[j], b = p2[j];
        const m1 = (b - p0[j]) / 2, m2 = (p3[j] - a) / 2;
        const t2 = t * t, t3 = t2 * t;
        return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m2;
      }));
    }
  }
  const pos = [], idx = [], uv = [];
  for (const [z, w, y0, y1, n] of rows) {
    const cy = (y0 + y1) / 2, h = (y1 - y0) / 2;
    for (let a = 0; a <= around; a++) {
      const th = (a / around) * Math.PI * 2 - Math.PI / 2;
      const c = Math.cos(th), s = Math.sin(th);
      const ex = Math.sign(c) * Math.pow(Math.abs(c), 2 / n);
      const ey = Math.sign(s) * Math.pow(Math.abs(s), 2 / n);
      pos.push(w * ex, cy + h * ey, z);
      uv.push(a / around, (z + 2.2) / 4.4);
    }
  }
  const R = around + 1;
  for (let i = 0; i < rows.length - 1; i++) {
    for (let a = 0; a < around; a++) {
      const p = i * R + a;
      idx.push(p, p + 1, p + R, p + 1, p + R + 1, p + R);
    }
  }
  // close both ends
  for (const [row, flip] of [[0, true], [rows.length - 1, false]]) {
    const [z, , y0, y1] = rows[row];
    const centre = pos.length / 3;
    pos.push(0, (y0 + y1) / 2, z);
    uv.push(0.5, 0.5);
    for (let a = 0; a < around; a++) {
      const p = row * R + a;
      if (flip) idx.push(centre, p + 1, p); else idx.push(centre, p, p + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function box(w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)));
  g.translate(x, y, z);
  return g;
}

function wheel(radius, width, mats, { spokes = 6, rim = mats.rim, spokeWidth = 0.11, tread = false } = {}) {
  const spin = new THREE.Group();
  const profile = [];
  for (let i = 0; i <= 16; i++) {
    const a = -Math.PI / 2 + (i / 16) * Math.PI;
    profile.push(new THREE.Vector2(radius - 0.13 + Math.pow(Math.max(0, Math.cos(a)), 0.35) * 0.13, Math.sin(a) * width / 2));
  }
  profile.unshift(new THREE.Vector2(radius * 0.62, -width / 2));
  profile.push(new THREE.Vector2(radius * 0.62, width / 2));
  const tyre = new THREE.LatheGeometry(profile, 40);
  tyre.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(tyre, mats.tyre));
  const metal = [];
  const barrel = new THREE.CylinderGeometry(radius * 0.63, radius * 0.63, width * 0.86, 32, 1, true);
  barrel.rotateZ(Math.PI / 2);
  metal.push(barrel);
  for (const side of [-1, 1]) {
    const lip = new THREE.TorusGeometry(radius * 0.6, 0.028, 8, 32);
    lip.rotateY(Math.PI / 2);
    lip.translate(side * width * 0.46, 0, 0);
    metal.push(lip);
    const hub = new THREE.CylinderGeometry(radius * 0.14, radius * 0.17, 0.07, 16);
    hub.rotateZ(Math.PI / 2);
    hub.translate(side * width * 0.44, 0, 0);
    metal.push(hub);
    for (let k = 0; k < spokes; k++) {
      const spoke = new THREE.BoxGeometry(0.045, radius * 0.5, radius * spokeWidth);
      spoke.translate(side * width * 0.42, radius * 0.36, 0);
      spoke.rotateX((k / spokes) * Math.PI * 2);
      metal.push(spoke);
    }
  }
  spin.add(new THREE.Mesh(mergeGeometries(metal), rim));
  const disc = new THREE.CylinderGeometry(radius * 0.55, radius * 0.55, 0.05, 24);
  disc.rotateZ(Math.PI / 2);
  spin.add(new THREE.Mesh(disc, mats.dark));
  if (tread) {
    // off-road blocks round the tyre and a broken white ring on each side
    const blocks = [], ring = [];
    for (let k = 0; k < 18; k++) {
      const b = new THREE.BoxGeometry(width * 0.98, 0.05, radius * 0.19);
      b.translate(0, radius, 0);
      b.rotateX((k / 18) * Math.PI * 2);
      blocks.push(b);
      if (k % 6 === 0) continue;
      for (const side of [-1, 1]) {
        const d = new THREE.BoxGeometry(0.02, 0.035, radius * 0.2);
        d.translate(side * (width / 2 + 0.004), radius * 0.78, 0);
        d.rotateX((k / 18) * Math.PI * 2);
        ring.push(d);
      }
    }
    spin.add(new THREE.Mesh(mergeGeometries(blocks), mats.tyre));
    spin.add(new THREE.Mesh(mergeGeometries(ring), mats.white));
  }
  return spin;
}

export const VEHICLES = [
  { id: 'cap', name: 'Capcar', note: 'A trusty grey 2010 Capry. Never takes its hat off.' },
  { id: 'suv', name: 'Matza BX-5', note: 'Polymetal grey, blacked-out trim.' },
  { id: 'sedan', name: 'Hyundie Elanto N', note: 'The neighbours know when you leave.' },
  { id: 'pickup', name: 'Bram Brebel', note: 'White, tall and allergic to parking spots.' },
  { id: 'integra', name: 'Acurate Integral', note: 'Sums up nicely above 6,000 rpm.' },
  { id: 'jimmy', name: 'GMZ Timmy', note: '1997. Forest green. Still starts first try.' },
  { id: 'scooter', name: 'Segue E-Too', note: 'Folds up. Does loops anyway.' },
  { id: 'bus', name: 'TTSlow Bus', note: 'Short turning. Everybody off, please.' },
  { id: 'subway', name: 'TTStop Subway', note: 'No delays, for once.' },
];

/** Materials and the two groups every ride is built into. */
const RIG = 0.6;
function chassis(colour, ghost, finish = {}) {
  const make = (params, Kind = THREE.MeshStandardMaterial) => ghost
    ? new THREE.MeshBasicMaterial({ color: 0x9fd8ff, transparent: true, opacity: 0.16, depthWrite: false })
    : new Kind(params);
  const mats = {
    paint: make({ color: colour, metalness: 0.55, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.25, ...finish }, THREE.MeshPhysicalMaterial),
    glass: make({ color: 0x0a1422, metalness: 0.9, roughness: 0.04, envMapIntensity: 1.6 }),
    dark: make({ color: 0x14161c, metalness: 0.3, roughness: 0.55 }),
    gloss: make({ color: 0x07080b, metalness: 0.7, roughness: 0.16, envMapIntensity: 1.3 }),
    grey: make({ color: 0x626872, metalness: 0.7, roughness: 0.38 }),
    tyre: make({ color: 0x101114, metalness: 0, roughness: 0.88 }),
    rim: make({ color: 0xd8dde6, metalness: 1, roughness: 0.22 }),
    white: make({ color: 0xe9ebee, metalness: 0.1, roughness: 0.6 }),
    accent: make({ color: 0xc4141a, metalness: 0.4, roughness: 0.35 }),
    cable: make({ color: 0xff7a14, metalness: 0.1, roughness: 0.5, emissive: 0x3a1600 }),
    head: make({ color: 0xffffff, emissive: 0xfff2cc, emissiveIntensity: 2.2 }),
    tail: make({ color: 0x550000, emissive: 0xff0805, emissiveIntensity: 2.4 }),
    trim: make({ color: 0x7ff6ff, emissive: 0x35dcff, emissiveIntensity: 2.6 }),
  };
  const root = new THREE.Group();   // position and heading
  const body = new THREE.Group();   // leans and squashes
  const rig = new THREE.Group();    // tips the whole ride, wheels and all, about its middle
  rig.position.y = RIG;
  body.position.y = -RIG;
  rig.add(body);
  root.add(rig);
  const add = (geo, mat, parent = body) => { const m = new THREE.Mesh(geo, mat); m.castShadow = !ghost; parent.add(m); return m; };
  /** Many small pieces of one material drawn as one. */
  const many = (mat, list, parent = body) => add(mergeGeometries(list.map((g) => (g.index ? g.toNonIndexed() : g))), mat, parent);
  return { mats, root, rig, body, add, many, wheels: [], ghost };
}

/** A wheel that spins, and steers if it is a front one. */
function axle(k, x, y, z, radius, width, front, opts = {}, parent = k.rig) {
  const steer = new THREE.Group();
  steer.position.set(x, parent === k.rig ? y - RIG : y, z);
  const spin = wheel(radius, width, k.mats, opts);
  steer.add(spin);
  if (opts.caliper && x !== 0) {
    k.add(box(0.07, radius * 0.34, radius * 0.5, Math.sign(x) * width * 0.3, radius * 0.28, radius * 0.2), k.mats.accent, steer);
  }
  parent.add(steer);
  k.wheels.push({ steer, spin, front, radius });
}

/** The arch over a wheel: a lip, and a wing behind it that joins the body. */
function arch(k, x, y, z, radius, tube, mat, wing = k.mats.paint) {
  const deep = 0.5, shell = new THREE.CylinderGeometry(radius + tube * 0.5, radius + tube * 0.5, deep, 24, 1, true, 0, Math.PI);
  shell.rotateZ(Math.PI / 2);
  shell.translate(x - Math.sign(x) * deep / 2, y, z);
  k.add(shell, wing);
  const g = new THREE.TorusGeometry(radius, tube, 8, 24, Math.PI);
  g.rotateY(Math.PI / 2);
  g.translate(x, y, z);
  k.add(g, mat);
}

/** A pair of door mirrors on short arms. */
function mirrors(z, y, w, h, out = 0) {
  return [-1, 1].flatMap((d) => [box(w, h, 0.2, d * (0.97 + out), y + 0.05, z), box(0.34, 0.05, 0.1, d * (0.8 + out), y - 0.02, z + 0.02)]);
}

function pipe(k, x, y, z, radius, length = 0.22) {
  const g = new THREE.CylinderGeometry(radius * 0.85, radius, length, 20, 1, true);
  g.rotateX(Math.PI / 2);
  g.translate(x, y, z);
  k.add(g, k.mats.rim);
}

/** A round bar from one point to another. */
function bar(a, b, radius) {
  const from = new THREE.Vector3(...a), to = new THREE.Vector3(...b);
  const dir = to.clone().sub(from);
  const g = new THREE.CylinderGeometry(radius, radius, dir.length(), 12);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  return g;
}

/**
 * Folding glide fins, then the handle the game drives the ride with.
 * spec: where the effects come from. fin {x,y,z}, skid {x,z}, flame {xs,y,z}, shadow [wide, long].
 */
function finishRide(k, tail, spec, colour) {
  const { mats, root, body, add, ghost } = k;
  const fins = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * spec.fin.x, spec.fin.y, spec.fin.z);
    const shape = new THREE.Shape();
    shape.moveTo(0, -0.55); shape.lineTo(1.45, 0.35); shape.lineTo(1.5, 0.72); shape.lineTo(0, 0.6); shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.035, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 2 });
    g.rotateX(Math.PI / 2);
    if (side < 0) {
      g.scale(-1, 1, 1);
      // mirroring turns faces inside out, so wind them back
      const p = g.attributes.position, n = g.attributes.normal, u = g.attributes.uv;
      for (let i = 0; i < p.count; i += 3) {
        for (const a of [p, n, u]) {
          for (let j = 0; j < a.itemSize; j++) { const j1 = (i + 1) * a.itemSize + j, j2 = (i + 2) * a.itemSize + j; const t = a.array[j1]; a.array[j1] = a.array[j2]; a.array[j2] = t; }
        }
      }
    }
    add(g, mats.paint, pivot);
    add(box(1.68, 0.035, 0.05, side * 0.73, -0.015, -0.1, 0, -side * 0.555, 0), mats.trim, pivot);
    pivot.visible = false;
    body.add(pivot);
    fins.push({ pivot, side });
  }

  let finOpen = 0;
  const lean = spec.lean || 1;
  return {
    group: root,
    body,
    wheels: k.wheels,
    mats,
    tail,
    spec,
    /** Used for the pieces that fly off in a crash. */
    colour,
    /** tilt: pitch and roll of the whole ride (in the air, on a wall). The other pitch and roll only lean the body on its springs. */
    /** pose: { dt, speed, steer, roll, pitch, squash, fins, braking } */
    animate({ dt, speed, steer, roll, pitch, squash, fins: wantFins, braking, tilt = null }) {
      k.rig.rotation.set(tilt?.pitch || 0, 0, tilt?.roll || 0);
      finOpen += ((wantFins ? 1 : 0) - finOpen) * Math.min(1, dt * 9);
      for (const f of fins) {
        f.pivot.visible = finOpen > 0.03;
        f.pivot.rotation.z = f.side * (-1.35 + 1.42 * finOpen);
        f.pivot.scale.x = 0.25 + 0.75 * finOpen;
      }
      for (const w of k.wheels) {
        w.spin.rotation.x -= (speed / w.radius) * dt;
        if (w.front) w.steer.rotation.y = -steer * 0.42;
      }
      body.rotation.set(pitch, 0, roll * lean);
      body.scale.set(1 + squash * 0.08, 1 - squash * 0.2, 1);
      if (!ghost) mats.tail.emissiveIntensity = braking ? 5 : 2.4;
    },
    dispose() {
      root.traverse((o) => { if (o.isMesh) o.geometry.dispose(); });
      for (const m of Object.values(mats)) m.dispose();
    },
    triangles() {
      let n = 0;
      root.traverse((o) => { if (o.isMesh) n += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
      return n;
    },
  };
}

// ---- a grey four-door family sedan from around 2010, wearing a huge blue baseball cap
function capCar(ghost) {
  const k = chassis(0x868c92, ghost, { metalness: 0.6, roughness: 0.36 });
  const { mats, add, many } = k;
  const cloth = (hex, extra = {}) => (ghost ? mats.dark : new THREE.MeshStandardMaterial({ color: hex, roughness: 0.62, metalness: 0, envMapIntensity: 0.6, ...extra }));
  const cap = (mats.cap = cloth(0x1e6bf0, { emissive: 0x04133a })), capDark = (mats.capDark = cloth(0x1550c4)), bill = (mats.bill = cloth(0x1a5fe0, { roughness: 0.5, emissive: 0x04133a }));
  // soft, rounded and sensible
  add(loft([
    [-2.22, 0.60, 0.42, 0.68, 2.8], [-2.08, 0.89, 0.30, 0.80, 3.3], [-1.50, 0.97, 0.27, 0.94, 3.5],
    [-0.85, 0.97, 0.26, 1.01, 3.8], [0.00, 0.96, 0.26, 1.05, 4], [0.90, 0.97, 0.28, 1.09, 3.8],
    [1.55, 0.97, 0.32, 1.13, 3.6], [2.04, 0.91, 0.40, 1.11, 3.6], [2.18, 0.74, 0.50, 1.02, 3],
  ]), mats.paint);
  add(loft([
    [-1.06, 0.56, 0.90, 1.01, 3], [-0.50, 0.78, 0.94, 1.37, 3], [0.00, 0.81, 0.96, 1.54, 3.2],
    [0.70, 0.79, 0.97, 1.53, 3.2], [1.24, 0.71, 0.98, 1.36, 3], [1.70, 0.55, 1.02, 1.15, 3],
  ], 40), mats.glass);
  add(loft([[-0.18, 0.48, 1.46, 1.555, 3.4], [0.20, 0.63, 1.48, 1.59, 3.4], [0.75, 0.61, 1.46, 1.575, 3.4], [1.12, 0.48, 1.35, 1.475, 3]], 32), mats.paint);
  many(mats.paint, [
    ...mirrors(-0.66, 1.07, 0.24, 0.14),
  ]);
  many(mats.gloss, [
    box(0.05, 0.50, 0.10, -0.785, 1.22, 0.26, 0, 0, -0.28), box(0.05, 0.50, 0.10, 0.785, 1.22, 0.26, 0, 0, 0.28),
    box(0.70, 0.13, 0.08, 0, 0.72, -2.19), box(1.16, 0.15, 0.10, 0, 0.45, -2.16),
  ]);
  many(mats.rim, [
    box(0.78, 0.035, 0.05, 0, 0.80, -2.21), box(0.70, 0.02, 0.04, 0, 0.725, -2.235), box(0.70, 0.02, 0.04, 0, 0.68, -2.235),  // grille bars
    box(0.86, 0.05, 0.04, 0, 0.99, 2.185),                                                                                     // boot strip
    box(0.02, 0.025, 2.3, -0.80, 1.055, 0.24, 0, 0.0), box(0.02, 0.025, 2.3, 0.80, 1.055, 0.24),                               // window line
    box(0.03, 0.04, 0.20, -0.975, 0.92, -0.08), box(0.03, 0.04, 0.20, 0.975, 0.92, -0.08), box(0.03, 0.04, 0.20, -0.98, 0.94, 0.80), box(0.03, 0.04, 0.20, 0.98, 0.94, 0.80),
  ]);
  many(mats.dark, [box(1.70, 0.06, 0.24, 0, 0.29, -2.06), box(0.08, 0.12, 1.9, -0.95, 0.30, 0), box(0.08, 0.12, 1.9, 0.95, 0.30, 0), box(1.60, 0.16, 0.16, 0, 0.42, 2.12)]);
  many(mats.head, [box(0.40, 0.16, 0.12, -0.63, 0.74, -2.10, 0, 0.42), box(0.40, 0.16, 0.12, 0.63, 0.74, -2.10, 0, -0.42)]);
  add(box(0.50, 0.17, 0.03, 0, 0.80, 2.205), mats.white);
  const tail = many(mats.tail, [box(0.36, 0.19, 0.08, -0.68, 0.95, 2.13, 0, -0.34), box(0.36, 0.19, 0.08, 0.68, 0.95, 2.13, 0, 0.34)]);
  pipe(k, 0.60, 0.40, 2.18, 0.07);
  // the cap: a six-panel crown, a band, a button and a curved bill. Worn backwards, so the bill faces the player.
  const turn = new THREE.Group(), hat = new THREE.Group();
  turn.position.set(0, 0.30, 0.34); turn.scale.setScalar(0.88); turn.rotation.set(0.06, Math.PI + 0.3, 0); hat.position.z = -0.32;
  turn.add(hat); k.body.add(turn);
  const crown = new THREE.SphereGeometry(1, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    p.setXYZ(i, x * 1.0, Math.pow(y, 0.82) * 0.92, z * (z < 0 ? 1.02 : 1.12));   // fuller at the front, longer at the back
  }
  crown.computeVertexNormals();
  crown.translate(0, 1.30, 0.32);
  add(crown, cap, hat);
  add(new THREE.CylinderGeometry(1.015, 1.0, 0.16, 40, 1, true).scale(1, 1, 1.07).translate(0, 1.36, 0.36), capDark, hat);
  add(new THREE.SphereGeometry(0.1, 14, 8).scale(1, 0.6, 1).translate(0, 2.24, 0.34), capDark, hat);
  const seams = [];
  for (let i = 0; i < 3; i++) {
    const pts = [];
    for (let j = 0; j <= 18; j++) {
      const a = (j / 18) * Math.PI, x = Math.cos(a), y = Math.pow(Math.max(0, Math.sin(a)), 0.82) * 0.925, t = (i / 3) * Math.PI;
      const px = x * Math.cos(t), pz = x * Math.sin(t);
      pts.push(new THREE.Vector3(px * 1.008, 1.31 + y, 0.32 + pz * (pz < 0 ? 1.03 : 1.128)));
    }
    seams.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.014, 4));
  }
  many(capDark, seams, hat);
  many(capDark, [0.6, 1.2, 1.95, 2.55].map((a) => new THREE.TorusGeometry(0.04, 0.015, 5, 12).rotateX(-0.75).rotateY(-(a - Math.PI / 2)).translate(Math.cos(a) * 0.78, 1.86, 0.32 - Math.sin(a) * 0.76)), hat);   // eyelets
  const shape = new THREE.Shape();
  shape.moveTo(-0.97, 0); shape.bezierCurveTo(-1.02, 0.72, -0.62, 1.22, 0, 1.22); shape.bezierCurveTo(0.62, 1.22, 1.02, 0.72, 0.97, 0); shape.bezierCurveTo(0.7, 0.46, -0.7, 0.46, -0.97, 0);
  const visor = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.025, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 28 }).rotateX(-Math.PI / 2);
  const v = visor.attributes.position;
  for (let i = 0; i < v.count; i++) { const x = v.getX(i), z = v.getZ(i); v.setY(i, v.getY(i) - 0.24 * x * x + 0.05 * z); }   // droops at the sides
  visor.computeVertexNormals();
  visor.translate(0, 1.35, 0.02);
  add(visor, bill, hat);
  const stitch = [];
  for (const q of [0.86, 0.72]) { const pts = []; for (let j = 0; j <= 20; j++) { const a = (j / 20) * Math.PI, x = Math.cos(a) * 0.97 * (0.35 + q * 0.62), z = -0.42 - Math.sin(a) * 1.22 * (q - 0.32) * 1.02; pts.push(new THREE.Vector3(x, 1.43 - 0.24 * x * x + 0.05 * z, z)); } stitch.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.01, 4)); }
  many(capDark, stitch, hat);

  for (const [x, z, front] of [[-0.95, -1.38, true], [0.95, -1.38, true], [-0.95, 1.36, false], [0.95, 1.36, false]]) {
    axle(k, x, 0.44, z, 0.44, 0.31, front, { spokes: 7, spokeWidth: 0.16 });
    arch(k, x * 1.0, 0.44, z, 0.51, 0.05, mats.paint);
  }
  return finishRide(k, tail, {
    fin: { x: 0.9, y: 0.66, z: 0.25 }, skid: { x: 0.95, z: 1.42 }, flame: { xs: [-0.6, 0.6], y: 0.42, z: 2.4 }, shadow: [1, 1.02],
  }, 0x868c92);
}

// ---- a four-door sport sedan in powder blue with a black wing and red trim
function sedan(ghost) {
  const k = chassis(0x86abdc, ghost, { metalness: 0.4, roughness: 0.34 });
  const { mats, add, many } = k;
  add(loft([
    [-2.20, 0.60, 0.42, 0.62, 3.2], [-2.06, 0.89, 0.30, 0.74, 3.8], [-1.50, 0.97, 0.27, 0.87, 4],
    [-0.85, 0.96, 0.26, 0.96, 4.2], [0.00, 0.94, 0.26, 1.02, 4.4], [0.90, 0.97, 0.28, 1.08, 4.2],
    [1.60, 0.97, 0.32, 1.13, 4], [2.08, 0.91, 0.40, 1.11, 4], [2.20, 0.76, 0.50, 1.02, 3.2],
  ]), mats.paint);
  add(loft([
    [-1.00, 0.52, 0.85, 0.96, 3], [-0.45, 0.75, 0.90, 1.34, 3], [0.05, 0.78, 0.92, 1.55, 3.2],
    [0.65, 0.76, 0.94, 1.54, 3.2], [1.20, 0.68, 0.96, 1.36, 3], [1.70, 0.50, 1.00, 1.15, 3],
  ], 40), mats.glass);
  add(loft([[-0.12, 0.44, 1.47, 1.565, 3.4], [0.25, 0.58, 1.49, 1.60, 3.4], [0.75, 0.56, 1.47, 1.585, 3.4], [1.08, 0.44, 1.37, 1.49, 3]], 32), mats.paint);
  many(mats.gloss, [
    box(0.05, 0.50, 0.11, -0.755, 1.21, 0.28, 0, 0, -0.3), box(0.05, 0.50, 0.11, 0.755, 1.21, 0.28, 0, 0, 0.3), // door pillars
    ...mirrors(-0.62, 1.05, 0.24, 0.13),
    box(1.76, 0.05, 0.34, 0, 1.33, 2.02, -0.08),                                                                // wing
    box(0.07, 0.11, 0.36, -0.88, 1.35, 2.02), box(0.07, 0.11, 0.36, 0.88, 1.35, 2.02),
    box(0.07, 0.20, 0.12, -0.46, 1.22, 2.0, -0.2), box(0.07, 0.20, 0.12, 0.46, 1.22, 2.0, -0.2),
    box(0.04, 0.14, 0.26, 0, 1.615, 0.86, -0.5),                                                                 // shark fin
  ]);
  many(mats.dark, [
    box(1.74, 0.07, 0.30, 0, 0.29, -2.08),
    box(1.20, 0.24, 0.10, 0, 0.50, -2.20),
    box(0.09, 0.15, 1.9, -0.95, 0.31, 0), box(0.09, 0.15, 1.9, 0.95, 0.31, 0),
    box(1.66, 0.30, 0.18, 0, 0.47, 2.15),
    box(0.16, 0.05, 0.10, -0.90, 1.05, -0.66), box(0.16, 0.05, 0.10, 0.90, 1.05, -0.66),
    box(0.03, 0.045, 0.22, -0.955, 0.88, -0.1), box(0.03, 0.045, 0.22, 0.955, 0.88, -0.1),                     // handles
    box(0.03, 0.045, 0.22, -0.965, 0.92, 0.8), box(0.03, 0.045, 0.22, 0.965, 0.92, 0.8),
  ]);
  many(mats.accent, [
    box(0.04, 0.04, 1.95, -0.998, 0.25, 0), box(0.04, 0.04, 1.95, 0.998, 0.25, 0),
    box(1.78, 0.035, 0.05, 0, 0.27, -2.23), box(1.5, 0.035, 0.05, 0, 0.345, 2.245),
  ]);
  add(box(0.46, 0.20, 0.03, 0, 0.66, 2.235), mats.white);
  many(mats.head, [box(0.40, 0.07, 0.10, -0.55, 0.71, -2.17, 0, 0.3), box(0.40, 0.07, 0.10, 0.55, 0.71, -2.17, 0, -0.3)]);
  const tail = many(mats.tail, [box(1.50, 0.05, 0.05, 0, 0.93, 2.215), box(0.34, 0.11, 0.06, -0.66, 0.92, 2.20, 0, -0.22), box(0.34, 0.11, 0.06, 0.66, 0.92, 2.20, 0, 0.22)]);
  for (const x of [-0.62, 0.62]) pipe(k, x, 0.45, 2.25, 0.15, 0.3);
  for (const [x, z, front] of [[-0.95, -1.38, true], [0.95, -1.38, true], [-0.95, 1.38, false], [0.95, 1.38, false]]) {
    axle(k, x, 0.45, z, 0.45, 0.34, front, { rim: mats.gloss, spokes: 10, spokeWidth: 0.09, caliper: true });
    arch(k, x * 1.005, 0.45, z, 0.52, 0.055, mats.paint);
  }
  return finishRide(k, tail, {
    fin: { x: 0.9, y: 0.66, z: 0.25 }, skid: { x: 0.95, z: 1.45 }, flame: { xs: [-0.62, 0.62], y: 0.46, z: 2.45 }, shadow: [1, 1.02],
  }, 0x86abdc);
}

// ---- an off-road crew-cab pickup: white, black grille, bumpers and flares
function pickup(ghost) {
  const k = chassis(0xeef0f2, ghost, { metalness: 0.15, roughness: 0.32 });
  const { mats, add, many } = k;
  // nose and bonnet, then the cab up to the bed
  add(loft([[-2.36, 0.88, 0.70, 1.28, 6], [-2.22, 1.00, 0.64, 1.38, 9], [-1.60, 1.02, 0.66, 1.43, 9], [-0.85, 1.02, 0.66, 1.45, 9]]), mats.paint);
  add(loft([[-0.90, 1.02, 0.62, 1.45, 10], [-0.30, 1.02, 0.62, 1.45, 10], [0.30, 1.02, 0.62, 1.45, 10], [0.80, 1.02, 0.62, 1.45, 10]]), mats.paint);
  add(loft([[-0.98, 0.93, 1.40, 1.50, 8], [-0.62, 0.93, 1.40, 1.86, 8], [-0.36, 0.91, 1.40, 2.04, 8], [0.30, 0.91, 1.40, 2.05, 8], [0.77, 0.91, 1.40, 2.02, 8]], 40), mats.glass);
  many(mats.paint, [
    box(1.76, 0.09, 1.14, 0, 2.07, 0.20),                                                   // roof
    box(0.08, 0.66, 0.14, -0.915, 1.74, 0.72), box(0.08, 0.66, 0.14, 0.915, 1.74, 0.72),    // pillars
    box(0.08, 0.62, 0.11, -0.915, 1.74, 0.02), box(0.08, 0.62, 0.11, 0.915, 1.74, 0.02),
    box(0.09, 0.86, 0.11, -0.895, 1.75, -0.63, 0.68), box(0.09, 0.86, 0.11, 0.895, 1.75, -0.63, 0.68),
    box(0.14, 0.74, 1.62, -0.95, 1.09, 1.62), box(0.14, 0.74, 1.62, 0.95, 1.09, 1.62),      // open bed
    box(2.02, 0.74, 0.12, 0, 1.09, 2.38), box(1.80, 0.74, 0.10, 0, 1.09, 0.84),
  ]);
  many(mats.dark, [
    box(1.78, 0.08, 1.50, 0, 1.17, 1.60),                                                   // bed floor, over the wheels
    box(0.17, 0.05, 1.66, -0.95, 1.485, 1.62), box(0.17, 0.05, 1.66, 0.95, 1.485, 1.62),
    box(2.06, 0.05, 0.16, 0, 1.485, 2.38),
    box(2.14, 0.34, 0.30, 0, 0.70, -2.32), box(1.90, 0.12, 0.20, 0, 0.50, -2.28),           // front bumper
    box(2.12, 0.24, 0.24, 0, 0.68, 2.44),                                                   // rear bumper
    box(0.24, 0.07, 1.62, -1.07, 0.54, 0.0), box(0.24, 0.07, 1.62, 1.07, 0.54, 0.0),        // steps
    box(0.20, 0.05, 0.58, -0.42, 1.465, -1.55), box(0.20, 0.05, 0.58, 0.42, 1.465, -1.55),  // bonnet vents
    box(0.03, 0.06, 0.24, -1.03, 1.30, -0.22), box(0.03, 0.06, 0.24, 1.03, 1.30, -0.22),    // handles
    box(0.03, 0.06, 0.24, -1.03, 1.30, 0.52), box(0.03, 0.06, 0.24, 1.03, 1.30, 0.52),
    box(0.22, 0.06, 0.10, -1.08, 1.52, -0.76), box(0.22, 0.06, 0.10, 1.08, 1.52, -0.76),
  ]);
  many(mats.gloss, [
    box(1.46, 0.56, 0.10, 0, 1.05, -2.37),                                                   // grille
    box(0.24, 0.32, 0.20, -1.26, 1.60, -0.76), box(0.24, 0.32, 0.20, 1.26, 1.60, -0.76),     // tall mirrors
  ]);
  many(mats.grey, [box(1.30, 0.035, 0.03, 0, 0.92, -2.43), box(1.30, 0.035, 0.03, 0, 1.05, -2.43), box(1.30, 0.035, 0.03, 0, 1.18, -2.43)]);
  many(mats.head, [
    box(0.30, 0.07, 0.06, -0.86, 1.24, -2.37), box(0.30, 0.07, 0.06, 0.86, 1.24, -2.37),
    box(0.07, 0.20, 0.06, -0.74, 1.13, -2.37), box(0.07, 0.20, 0.06, 0.74, 1.13, -2.37),
    box(0.20, 0.07, 0.05, -0.76, 0.70, -2.48), box(0.20, 0.07, 0.05, 0.76, 0.70, -2.48),
  ]);
  add(box(0.48, 0.20, 0.03, 0, 0.70, 2.575), mats.white);
  const tail = many(mats.tail, [box(0.13, 0.48, 0.07, -0.93, 1.17, 2.44), box(0.13, 0.48, 0.07, 0.93, 1.17, 2.44), box(0.5, 0.05, 0.05, 0, 2.05, 0.79)]);
  for (const x of [-0.72, 0.72]) pipe(k, x, 0.53, 2.50, 0.11);
  for (const [x, z, front] of [[-1.03, -1.55, true], [1.03, -1.55, true], [-1.03, 1.55, false], [1.03, 1.55, false]]) {
    axle(k, x, 0.58, z, 0.57, 0.44, front, { rim: mats.gloss, spokes: 8, spokeWidth: 0.17, tread: true });
    arch(k, x * 1.015, 0.58, z, 0.68, 0.10, mats.dark);
  }
  return finishRide(k, tail, {
    fin: { x: 0.98, y: 0.98, z: 0.3 }, skid: { x: 1.03, z: 1.62 }, flame: { xs: [-0.72, 0.72], y: 0.53, z: 2.72 }, shadow: [1.08, 1.1],
  }, 0xeef0f2);
}

// ---- a compact SUV in slate grey with black lower cladding and black wheels
function suv(ghost) {
  const k = chassis(0x5d6873, ghost, { metalness: 0.35, roughness: 0.36, envMapIntensity: 0.95 });
  const { mats, add, many } = k;
  add(loft([
    [-2.12, 0.64, 0.46, 0.86, 3.4], [-1.98, 0.92, 0.38, 1.00, 4], [-1.40, 1.00, 0.38, 1.12, 4],
    [-0.75, 1.00, 0.38, 1.21, 4.4], [0.20, 0.99, 0.38, 1.23, 4.6], [1.20, 1.00, 0.40, 1.27, 4.4],
    [1.90, 0.97, 0.46, 1.29, 4.2], [2.08, 0.84, 0.56, 1.20, 3.6],
  ]), mats.paint);
  add(loft([
    [-1.00, 0.62, 1.05, 1.19, 3], [-0.40, 0.82, 1.10, 1.65, 3.4], [0.05, 0.84, 1.10, 1.82, 3.6],
    [1.10, 0.82, 1.12, 1.81, 3.6], [1.75, 0.76, 1.14, 1.67, 3.4], [2.02, 0.68, 1.16, 1.36, 3],
  ], 40), mats.glass);
  add(loft([[-0.18, 0.54, 1.73, 1.845, 4], [0.20, 0.68, 1.75, 1.875, 4], [1.20, 0.66, 1.74, 1.868, 4], [1.72, 0.56, 1.65, 1.775, 3.4]], 32), mats.paint);
  many(mats.paint, [
    box(1.22, 0.07, 0.30, 0, 1.73, 1.77, -0.2),                                                               // roof spoiler
    box(0.06, 0.40, 0.22, -0.765, 1.42, 1.58, -0.45, 0, -0.24), box(0.06, 0.40, 0.22, 0.765, 1.42, 1.58, -0.45, 0, 0.24),
  ]);
  many(mats.gloss, [
    box(0.05, 0.56, 0.11, -0.825, 1.50, 0.34, 0, 0, -0.24), box(0.05, 0.56, 0.11, 0.825, 1.50, 0.34, 0, 0, 0.24),
    ...mirrors(-0.62, 1.29, 0.26, 0.16, 0.08),
    box(1.10, 0.34, 0.09, 0, 0.76, -2.13), box(0.72, 0.12, 0.09, 0, 0.56, -2.12),                             // grille
    box(0.05, 0.05, 1.4, -0.57, 1.875, 0.55), box(0.05, 0.05, 1.4, 0.57, 1.875, 0.55),                          // roof rails
  ]);
  many(mats.dark, [
    box(0.13, 0.26, 1.72, -0.97, 0.46, 0), box(0.13, 0.26, 1.72, 0.97, 0.46, 0),
    box(1.78, 0.24, 0.24, 0, 0.46, -2.02), box(1.80, 0.34, 0.20, 0, 0.56, 2.03),
    box(0.16, 0.06, 0.10, -0.95, 1.27, -0.70), box(0.16, 0.06, 0.10, 0.95, 1.27, -0.70),
    box(0.03, 0.05, 0.22, -1.0, 1.06, -0.1), box(0.03, 0.05, 0.22, 1.0, 1.06, -0.1),
    box(0.03, 0.05, 0.22, -1.0, 1.08, 0.82), box(0.03, 0.05, 0.22, 1.0, 1.08, 0.82),
  ]);
  many(mats.grey, [box(1.30, 0.035, 0.05, 0, 0.56, -2.175), box(1.2, 0.07, 0.05, 0, 0.45, 2.14)]);
  add(box(0.46, 0.21, 0.03, 0, 0.82, 2.115), mats.white);
  many(mats.head, [box(0.44, 0.06, 0.10, -0.66, 0.93, -2.05, 0, 0.34), box(0.44, 0.06, 0.10, 0.66, 0.93, -2.05, 0, -0.34)]);
  const tail = many(mats.tail, [box(0.44, 0.08, 0.06, -0.62, 1.11, 2.09, 0, -0.26), box(0.44, 0.08, 0.06, 0.62, 1.11, 2.09, 0, 0.26)]);
  for (const x of [-0.58, 0.58]) pipe(k, x, 0.48, 2.13, 0.10);
  for (const [x, z, front] of [[-0.98, -1.36, true], [0.98, -1.36, true], [-0.98, 1.36, false], [0.98, 1.36, false]]) {
    axle(k, x, 0.50, z, 0.50, 0.36, front, { rim: mats.gloss, spokes: 10, spokeWidth: 0.1 });
    arch(k, x * 1.01, 0.50, z, 0.58, 0.085, mats.dark);
  }
  return finishRide(k, tail, {
    fin: { x: 0.95, y: 0.82, z: 0.25 }, skid: { x: 0.98, z: 1.45 }, flame: { xs: [-0.58, 0.58], y: 0.48, z: 2.32 }, shadow: [1.03, 1],
  }, 0x5d6873);
}

// ---- an electric kick scooter, drawn chunky so it reads from behind
function scooter(ghost) {
  const k = chassis(0x191b20, ghost, { metalness: 0.45, roughness: 0.5 });
  const { mats, body, add, many } = k;
  many(mats.paint, [
    box(0.74, 0.20, 1.80, 0, 0.56, 0.02),                                  // deck
    bar([0, 0.60, -0.82], [0, 1.16, -1.40], 0.15),                         // neck
    bar([0, 1.02, -1.42], [0, 2.58, -1.06], 0.11),                         // stem
    bar([-0.27, 1.14, -1.42], [0.27, 1.14, -1.42], 0.09),                  // fork crown
    bar([-0.24, 0.55, 1.25], [-0.30, 0.56, 0.80], 0.07), bar([0.24, 0.55, 1.25], [0.30, 0.56, 0.80], 0.07),
    bar([-0.82, 2.58, -1.06], [0.82, 2.58, -1.06], 0.065),                 // handlebar
    box(0.34, 0.14, 0.24, 0, 2.64, -1.08),
  ]);
  many(mats.dark, [
    box(0.66, 0.03, 1.64, 0, 0.675, 0.04),                                 // grip tape
    bar([-0.24, 1.16, -1.42], [-0.24, 0.80, -1.44], 0.085), bar([0.24, 1.16, -1.42], [0.24, 0.80, -1.44], 0.085),
    bar([-0.88, 2.58, -1.06], [-0.52, 2.58, -1.06], 0.10), bar([0.52, 2.58, -1.06], [0.88, 2.58, -1.06], 0.10),
    box(0.40, 0.06, 0.50, 0, 1.06, 1.33, -0.25), box(0.40, 0.06, 0.34, 0, 1.00, 1.68, 0.32), // rear guard
    box(0.40, 0.05, 0.62, 0, 1.06, -1.46),                                 // front guard
  ]);
  many(mats.grey, [
    bar([-0.24, 0.84, -1.44], [-0.24, 0.50, -1.46], 0.06), bar([0.24, 0.84, -1.44], [0.24, 0.50, -1.46], 0.06),
    box(0.02, 0.09, 1.5, -0.38, 0.56, 0.02), box(0.02, 0.09, 1.5, 0.38, 0.56, 0.02),
  ]);
  const curve = new THREE.CatmullRomCurve3([
    [0.34, 2.57, -1.10], [0.30, 2.36, -1.46], [0.17, 1.90, -1.54], [0.12, 1.45, -1.56], [0.13, 1.08, -1.60], [0.10, 0.70, -1.02],
  ].map((p) => new THREE.Vector3(...p)));
  add(new THREE.TubeGeometry(curve, 40, 0.038, 8), mats.cable);
  add(box(0.22, 0.11, 0.08, 0, 2.42, -1.23), mats.head);
  add(box(0.24, 0.02, 0.16, 0, 2.72, -1.08), mats.trim);                   // dashboard
  const tail = many(mats.tail, [box(0.24, 0.12, 0.06, 0, 0.98, 1.86, 0.32), box(0.06, 0.05, 0.30, -0.39, 0.56, 0.72), box(0.06, 0.05, 0.30, 0.39, 0.56, 0.72)]);
  // wheels sit in the body so the whole scooter leans together
  for (const [z, front] of [[-1.45, true], [1.25, false]]) axle(k, 0, 0.47, z, 0.47, 0.32, front, { rim: mats.dark, spokes: 5, spokeWidth: 0.2 }, body);
  return finishRide(k, tail, {
    lean: 2.2, fin: { x: 0.3, y: 0.70, z: 0.2 }, skid: { x: 0.08, z: 1.3 }, flame: { xs: [0], y: 0.55, z: 1.95 }, shadow: [0.42, 0.78],
  }, 0x191b20);
}

// ---- a sleek five-door liftback in deep red
function integra(ghost) {
  const k = chassis(0xa3121c, ghost, { metalness: 0.5, roughness: 0.26 });
  const { mats, add, many } = k;
  add(loft([
    [-2.22, 0.64, 0.40, 0.66, 3.4], [-2.06, 0.90, 0.29, 0.76, 3.8], [-1.50, 0.98, 0.26, 0.88, 4],
    [-0.85, 0.96, 0.25, 0.95, 4.2], [0.00, 0.94, 0.25, 1.00, 4.4], [0.90, 0.98, 0.27, 1.06, 4.2],
    [1.60, 0.98, 0.31, 1.12, 3.8], [2.06, 0.91, 0.40, 1.10, 3.8], [2.19, 0.76, 0.50, 1.02, 3.2],
  ]), mats.paint);
  // the roof runs almost to the tail
  add(loft([
    [-1.04, 0.52, 0.84, 0.94, 3], [-0.46, 0.75, 0.88, 1.30, 3], [0.05, 0.78, 0.90, 1.48, 3.2],
    [0.65, 0.76, 0.92, 1.47, 3.2], [1.30, 0.69, 0.96, 1.33, 3], [1.92, 0.58, 1.02, 1.15, 3],
  ], 40), mats.glass);
  add(loft([[-0.14, 0.44, 1.40, 1.495, 3.4], [0.25, 0.59, 1.42, 1.53, 3.4], [0.75, 0.57, 1.40, 1.515, 3.4], [1.16, 0.47, 1.31, 1.43, 3]], 32), mats.paint);
  many(mats.paint, [
    box(1.52, 0.045, 0.24, 0, 1.165, 2.06, -0.16),                                                                 // lip spoiler
    ...mirrors(-0.60, 1.02, 0.22, 0.12),
  ]);
  // a five-sided grille with no frame, and corner vents
  const face = new THREE.Shape();
  face.moveTo(-0.46, 0.15); face.lineTo(0.46, 0.15); face.lineTo(0.56, -0.02); face.lineTo(0.36, -0.20); face.lineTo(-0.36, -0.20); face.lineTo(-0.56, -0.02); face.closePath();
  add(new THREE.ExtrudeGeometry(face, { depth: 0.06, bevelEnabled: false }).rotateY(Math.PI).translate(0, 0.60, -2.19), mats.gloss);
  many(mats.gloss, [
    box(0.30, 0.13, 0.09, -0.74, 0.45, -2.12, 0, 0.35), box(0.30, 0.13, 0.09, 0.74, 0.45, -2.12, 0, -0.35),
    box(0.05, 0.48, 0.10, -0.755, 1.17, 0.26, 0, 0, -0.29), box(0.05, 0.48, 0.10, 0.755, 1.17, 0.26, 0, 0, 0.29),
    box(1.52, 0.20, 0.12, 0, 0.45, 2.15),
  ]);
  many(mats.grey, [-0.10, -0.02, 0.06].map((y) => box(0.80 - Math.abs(y) * 1.6, 0.014, 0.02, 0, 0.60 + y, -2.262)));
  many(mats.dark, [box(1.72, 0.06, 0.28, 0, 0.27, -2.08), box(0.08, 0.13, 1.9, -0.95, 0.30, 0), box(0.08, 0.13, 1.9, 0.95, 0.30, 0), box(0.14, 0.05, 0.10, -0.90, 1.00, -0.64), box(0.14, 0.05, 0.10, 0.90, 1.00, -0.64)]);
  many(mats.head, [
    box(0.44, 0.05, 0.08, -0.66, 0.765, -2.13, 0, 0.36), box(0.44, 0.05, 0.08, 0.66, 0.765, -2.13, 0, -0.36),
    box(0.06, 0.13, 0.07, -0.83, 0.70, -2.08, 0, 0.36), box(0.06, 0.13, 0.07, 0.83, 0.70, -2.08, 0, -0.36),
  ]);
  add(box(0.48, 0.17, 0.03, 0, 0.72, 2.215), mats.white);
  const tail = many(mats.tail, [
    box(0.50, 0.055, 0.06, -0.62, 0.99, 2.15, 0, -0.26), box(0.50, 0.055, 0.06, 0.62, 0.99, 2.15, 0, 0.26),
    box(0.09, 0.14, 0.06, -0.84, 0.92, 2.09, 0, -0.26), box(0.09, 0.14, 0.06, 0.84, 0.92, 2.09, 0, 0.26),
  ]);
  for (const x of [-0.60, 0.60]) pipe(k, x, 0.42, 2.20, 0.09);
  for (const [x, z, front] of [[-0.96, -1.38, true], [0.96, -1.38, true], [-0.96, 1.36, false], [0.96, 1.36, false]]) {
    axle(k, x, 0.45, z, 0.45, 0.34, front, { rim: mats.grey, spokes: 5, spokeWidth: 0.2 });
    arch(k, x * 1.005, 0.45, z, 0.52, 0.05, mats.paint);
  }
  return finishRide(k, tail, {
    fin: { x: 0.9, y: 0.64, z: 0.25 }, skid: { x: 0.96, z: 1.44 }, flame: { xs: [-0.6, 0.6], y: 0.42, z: 2.42 }, shadow: [1, 1.02],
  }, 0xa3121c);
}

// ---- a boxy two-tone 4x4 from the late nineties, in forest green
function jimmy(ghost) {
  const k = chassis(0x1d5138, ghost, { metalness: 0.45, roughness: 0.34 });
  const { mats, add, many } = k;
  add(loft([[-2.16, 0.86, 0.62, 1.10, 7], [-2.04, 0.96, 0.52, 1.20, 9], [-1.40, 0.98, 0.50, 1.25, 9], [-0.80, 0.98, 0.50, 1.28, 10], [0.50, 0.98, 0.50, 1.28, 11], [1.70, 0.98, 0.50, 1.28, 11], [2.08, 0.96, 0.54, 1.26, 9]]), mats.paint);
  add(loft([[-0.96, 0.86, 1.20, 1.30, 7], [-0.52, 0.86, 1.22, 1.66, 7], [-0.26, 0.85, 1.22, 1.84, 7], [0.60, 0.85, 1.22, 1.86, 8], [1.60, 0.84, 1.22, 1.84, 8], [2.02, 0.80, 1.22, 1.74, 7]], 40), mats.glass);
  many(mats.paint, [
    box(1.66, 0.09, 2.24, 0, 1.87, 0.86),                                                                       // roof
    ...[-1, 1].flatMap((d) => [
      box(0.09, 0.80, 0.10, d * 0.845, 1.56, -0.62, 0.72), box(0.08, 0.60, 0.12, d * 0.86, 1.55, 0.14), box(0.08, 0.60, 0.12, d * 0.86, 1.55, 0.98), box(0.09, 0.62, 0.22, d * 0.83, 1.54, 1.90, -0.08),
    ]),
    box(1.60, 0.10, 0.10, 0, 1.30, 2.02),
  ]);
  mats.lower = ghost ? mats.dark : new THREE.MeshStandardMaterial({ color: 0x8c9490, metalness: 0.5, roughness: 0.42 });
  many(mats.lower, [                                                                                            // silver lower half and bumpers
    box(0.06, 0.22, 1.74, -0.985, 0.62, 0), box(0.06, 0.22, 1.74, 0.985, 0.62, 0),
    box(2.02, 0.22, 0.22, 0, 0.58, -2.14), box(2.02, 0.22, 0.22, 0, 0.60, 2.14),
  ]);
  many(mats.rim, [
    box(1.36, 0.05, 0.05, 0, 1.07, -2.17), box(1.36, 0.05, 0.05, 0, 0.77, -2.17), box(0.70, 0.045, 0.05, 0, 0.92, -2.185),
    box(0.05, 0.05, 1.7, -0.62, 1.965, 0.95), box(0.05, 0.05, 1.7, 0.62, 1.965, 0.95), box(1.30, 0.04, 0.05, 0, 1.965, 0.35), box(1.30, 0.04, 0.05, 0, 1.965, 1.55),   // roof rack
  ]);
  many(mats.dark, [
    box(0.70, 0.26, 0.06, 0, 0.92, -2.155), box(1.76, 0.10, 0.20, 0, 0.44, -2.10), box(1.76, 0.10, 0.20, 0, 0.44, 2.10),
    ...mirrors(-0.60, 1.36, 0.24, 0.18, 0.08),
    box(0.03, 0.05, 0.20, -0.99, 1.12, -0.02), box(0.03, 0.05, 0.20, 0.99, 1.12, -0.02), box(0.03, 0.05, 0.20, -0.99, 1.12, 0.84), box(0.03, 0.05, 0.20, 0.99, 1.12, 0.84),
    box(0.02, 0.05, 3.3, -0.992, 0.90, 0.1), box(0.02, 0.05, 3.3, 0.992, 0.90, 0.1),
  ]);
  many(mats.head, [-1, 1].flatMap((d) => [box(0.29, 0.12, 0.05, d * 0.53, 1.00, -2.17), box(0.29, 0.10, 0.05, d * 0.53, 0.85, -2.17)]));
  if (!ghost) mats.amber = new THREE.MeshStandardMaterial({ color: 0xff8a10, emissive: 0xb34a00, roughness: 0.4 });
  many(ghost ? mats.dark : mats.amber, [box(0.13, 0.28, 0.10, -0.78, 0.92, -2.13), box(0.13, 0.28, 0.10, 0.78, 0.92, -2.13)]);
  add(box(0.48, 0.19, 0.03, 0, 0.92, 2.125), mats.white);
  const tail = many(mats.tail, [box(0.15, 0.44, 0.07, -0.86, 1.02, 2.09), box(0.15, 0.44, 0.07, 0.86, 1.02, 2.09)]);
  pipe(k, 0.66, 0.42, 2.22, 0.07);
  for (const [x, z, front] of [[-0.95, -1.36, true], [0.95, -1.36, true], [-0.95, 1.36, false], [0.95, 1.36, false]]) {
    axle(k, x, 0.48, z, 0.48, 0.34, front, { spokes: 5, spokeWidth: 0.26 });
    arch(k, x * 1.035, 0.49, z, 0.56, 0.06, mats.dark);
  }
  return finishRide(k, tail, {
    fin: { x: 0.94, y: 0.84, z: 0.25 }, skid: { x: 0.95, z: 1.42 }, flame: { xs: [-0.66, 0.66], y: 0.44, z: 2.44 }, shadow: [1, 1],
  }, 0x1d5138);
}

const SIGNS = new Map();
/** Amber dots on black: the sign on a bus or train. */
function signMaterial(text) {
  if (!SIGNS.has(text)) {
    const c = document.createElement('canvas'), g = c.getContext('2d');
    c.width = 512; c.height = 80;
    g.fillStyle = '#0a0806'; g.fillRect(0, 0, 512, 80);
    g.fillStyle = '#ffae2b'; g.font = '700 58px "Arial Narrow", Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 43, 490);
    g.fillStyle = 'rgba(10,8,6,.55)';
    for (let x = 0; x < 512; x += 5) g.fillRect(x, 0, 1.4, 80);
    for (let y = 0; y < 80; y += 5) g.fillRect(0, y, 512, 1.4);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    SIGNS.set(text, t);
  }
  return new THREE.MeshBasicMaterial({ map: SIGNS.get(text), color: new THREE.Color(1.5, 1.5, 1.5) });
}

// ---- a city bus, squeezed to fit the road: white, red skirt, black glass, amber sign
function bus(ghost) {
  const k = chassis(0xf3f4f3, ghost, { metalness: 0.05, roughness: 0.34 });
  const { mats, add, many } = k;
  const H = 2.34;
  add(loft([[-2.42, 0.94, 0.42, H - 0.10, 9], [-2.34, 1.02, 0.36, H - 0.03, 12], [-1.2, 1.03, 0.34, H, 14], [1.2, 1.03, 0.34, H, 14], [2.34, 1.02, 0.36, H - 0.03, 12], [2.42, 0.95, 0.42, H - 0.10, 9]], 56), mats.paint);
  many(mats.glass, [
    box(0.03, 0.72, 3.50, -1.03, 1.56, 0.24), box(0.03, 0.72, 3.10, 1.03, 1.56, 0.44),       // window band
    box(1.80, 0.98, 0.04, 0, 1.40, -2.425), box(1.30, 0.42, 0.04, 0, 1.66, 2.425),            // front and back glass
    box(0.035, 1.48, 0.62, 1.03, 1.16, -1.92), box(0.035, 1.48, 0.62, 1.03, 1.16, 0.60),      // doors
  ]);
  many(mats.gloss, [
    box(1.86, 0.30, 0.06, 0, 2.05, -2.41), box(1.44, 0.24, 0.05, 0, 2.03, 2.42),              // sign boxes
    ...[-1.1, -0.3, 0.5, 1.3].map((z) => box(0.045, 0.72, 0.05, -1.03, 1.56, z)), ...[-0.6, 0.2, 1.1, 1.6].map((z) => box(0.045, 0.72, 0.05, 1.03, 1.56, z)),
    box(0.05, 1.48, 0.03, 1.035, 1.16, -1.92), box(0.05, 1.48, 0.03, 1.035, 1.16, 0.60),
    box(1.20, 0.34, 0.03, 0, 1.06, 2.425),                                                     // engine door
    box(0.12, 0.36, 0.14, -1.16, 1.72, -2.36), box(0.12, 0.36, 0.14, 1.16, 1.72, -2.36),
  ]);
  mats.red = ghost ? mats.dark : new THREE.MeshStandardMaterial({ color: 0xd01820, metalness: 0.1, roughness: 0.35 });
  many(mats.red, [
    box(0.03, 0.17, 4.5, -1.03, 1.05, 0), box(0.03, 0.17, 2.0, 1.03, 1.05, -0.62), box(0.03, 0.17, 1.35, 1.03, 1.05, 1.60),   // stripe
    box(1.90, 0.34, 0.05, 0, 0.72, -2.42), box(1.90, 0.17, 0.05, 0, 0.80, 2.42),
    box(1.94, 0.05, 4.4, 0, H + 0.01, 0),
  ]);
  many(mats.grey, [box(1.1, 0.16, 1.5, 0, H + 0.09, 1.1), box(0.8, 0.12, 0.9, 0, H + 0.07, -0.9)]);   // roof boxes
  many(mats.dark, [box(2.04, 0.22, 0.14, 0, 0.44, -2.44), box(2.04, 0.22, 0.14, 0, 0.44, 2.44), box(0.9, 0.05, 0.05, -0.2, 0.98, -2.46, 0, 0, 0.5), box(0.9, 0.05, 0.05, 0.35, 0.98, -2.46, 0, 0, 0.5)]);
  if (!ghost) {
    const words = signMaterial('SHORT TURN');
    mats.sign = words;
    const front = new THREE.PlaneGeometry(1.70, 0.25).rotateY(Math.PI).translate(0, 2.05, -2.445), rear = new THREE.PlaneGeometry(1.32, 0.19).translate(0, 2.03, 2.448);
    many(words, [front, rear]);
  }
  many(mats.head, [-1, 1].map((d) => box(0.26, 0.15, 0.05, d * 0.74, 0.72, -2.45)));
  const tail = many(mats.tail, [-1, 1].flatMap((d) => [box(0.15, 0.15, 0.05, d * 0.86, 1.22, 2.42), box(0.15, 0.15, 0.05, d * 0.86, 1.02, 2.42), box(0.10, 0.07, 0.05, d * 0.5, 2.26, 2.40)]));
  pipe(k, -0.72, 0.36, 2.46, 0.08);
  for (const [x, z, front] of [[-0.92, -1.40, true], [0.92, -1.40, true], [-0.92, 1.42, false], [0.92, 1.42, false]]) {
    axle(k, x, 0.44, z, 0.44, 0.30, front, { rim: mats.rim, spokes: 8, spokeWidth: 0.3 });
    arch(k, x * 1.12, 0.46, z, 0.54, 0.055, mats.dark);
  }
  return finishRide(k, tail, {
    height: 2.5, fin: { x: 1.0, y: 1.0, z: 0.2 }, skid: { x: 0.92, z: 1.48 }, flame: { xs: [-0.6, 0.6], y: 0.44, z: 2.66 }, shadow: [1.06, 1.12],
  }, 0xf3f4f3);
}

// ---- one subway car, off the rails: brushed steel, black face, red stripes
function subway(ghost) {
  const k = chassis(0xb9c0c6, ghost, { metalness: 0.95, roughness: 0.34, clearcoat: 0.2 });
  const { mats, add, many } = k;
  const H = 2.30;
  add(loft([[-2.40, 0.88, 0.44, H - 0.24, 5], [-2.26, 0.99, 0.36, H - 0.10, 7], [-1.6, 1.02, 0.34, H, 8], [1.6, 1.02, 0.34, H, 8], [2.26, 0.99, 0.36, H - 0.10, 7], [2.40, 0.88, 0.44, H - 0.24, 5]], 56), mats.paint);
  mats.red = ghost ? mats.dark : new THREE.MeshStandardMaterial({ color: 0xd01820, metalness: 0.2, roughness: 0.35 });
  const doors = [-1.32, 0.0, 1.32];
  for (const d of [-1, 1]) {
    many(mats.glass, [...doors.flatMap((z) => [box(0.03, 0.66, 0.24, d * 1.02, 1.50, z - 0.17), box(0.03, 0.66, 0.24, d * 1.02, 1.50, z + 0.17)]), box(0.03, 0.58, 0.44, d * 1.02, 1.54, -0.66), box(0.03, 0.58, 0.44, d * 1.02, 1.54, 0.66), box(0.03, 0.58, 0.26, d * 1.01, 1.54, -1.94), box(0.03, 0.58, 0.26, d * 1.01, 1.54, 1.94)]);
    many(mats.red, [box(0.028, 0.10, 4.2, d * 1.02, 0.98, 0), box(0.028, 0.05, 4.2, d * 1.0, 2.02, 0)]);
    many(mats.gloss, doors.flatMap((z) => [box(0.035, 1.42, 0.025, d * 1.022, 1.18, z), box(0.035, 1.42, 0.025, d * 1.022, 1.18, z - 0.35), box(0.035, 1.42, 0.025, d * 1.022, 1.18, z + 0.35), box(0.035, 0.025, 0.72, d * 1.022, 1.89, z)]));
    // ribs in the steel
    many(mats.grey, [0.52, 0.64, 0.76].map((y) => box(0.026, 0.018, 4.2, d * 1.02, y, 0)));
  }
  // both ends: a black face with one big window
  const mask = new THREE.Shape();
  mask.moveTo(-0.80, 0.78); mask.lineTo(0.80, 0.78); mask.lineTo(0.84, 1.78); mask.quadraticCurveTo(0.80, 2.08, 0.44, 2.10); mask.lineTo(-0.44, 2.10); mask.quadraticCurveTo(-0.80, 2.08, -0.84, 1.78); mask.closePath();
  const face = new THREE.ExtrudeGeometry(mask, { depth: 0.05, bevelEnabled: false });
  many(mats.gloss, [face.clone().translate(0, 0, 2.39), face.clone().rotateY(Math.PI).translate(0, 0, -2.39)]);
  many(mats.glass, [box(1.30, 0.58, 0.03, 0, 1.52, -2.45), box(1.30, 0.58, 0.03, 0, 1.52, 2.45)]);
  many(mats.red, [box(1.62, 0.09, 0.04, 0, 0.96, -2.445), box(1.62, 0.09, 0.04, 0, 0.96, 2.445)]);
  many(mats.dark, [box(1.86, 0.30, 4.3, 0, 0.36, 0), box(0.5, 0.18, 0.24, 0, 0.44, -2.46), box(0.5, 0.18, 0.24, 0, 0.44, 2.46), box(1.2, 0.10, 2.6, 0, H + 0.02, 0)]);
  if (!ghost) {
    const words = signMaterial('NOT IN SERVICE');
    mats.sign = words;
    many(words, [new THREE.PlaneGeometry(1.14, 0.17).rotateY(Math.PI).translate(0, 1.94, -2.448), new THREE.PlaneGeometry(1.14, 0.17).translate(0, 1.94, 2.448)]);
  }
  many(mats.head, [-1, 1].flatMap((d) => [box(0.22, 0.09, 0.04, d * 0.62, 0.84, -2.45), box(0.10, 0.09, 0.04, d * 0.40, 0.84, -2.45)]));
  const tail = many(mats.tail, [-1, 1].flatMap((d) => [box(0.24, 0.10, 0.04, d * 0.62, 0.84, 2.45), box(0.07, 0.30, 0.04, d * 0.74, 1.72, 2.445)]));
  for (const [x, z, front] of [[-0.80, -1.48, true], [0.80, -1.48, true], [-0.80, 1.48, false], [0.80, 1.48, false]]) axle(k, x, 0.36, z, 0.36, 0.22, front, { rim: mats.rim, spokes: 3, spokeWidth: 0.6 });
  return finishRide(k, tail, {
    height: 2.4, fin: { x: 1.0, y: 1.0, z: 0.2 }, skid: { x: 0.80, z: 1.55 }, flame: { xs: [-0.6, 0.6], y: 0.42, z: 2.66 }, shadow: [1.04, 1.1],
  }, 0xb9c0c6);
}

const BUILDERS = { cap: capCar, suv, sedan, pickup, integra, jimmy, scooter, bus, subway };

/** kind: a VEHICLES id. ghost: a see-through copy, for best runs and replays. */
export function buildCar(kind = 'cap', { ghost = false } = {}) {
  const name = BUILDERS[kind] ? kind : 'cap';
  const car = BUILDERS[name](ghost);
  car.spec.kind = name;
  return car;
}
